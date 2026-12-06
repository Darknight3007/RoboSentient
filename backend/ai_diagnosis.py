from __future__ import annotations

import json
import urllib.error
import urllib.request
from typing import Any, Dict, List

from .database import get_raw_settings, utc_now_iso


def _build_grounding_payload(analysis: Dict[str, Any]) -> Dict[str, Any]:
    return {
        "robot_id": analysis["robot_id"],
        "source_type": analysis["source_type"],
        "total_readings": analysis["total_readings"],
        "abnormal_readings": analysis["abnormal_readings"],
        "health_score": analysis["health_score"],
        "risk_classification": analysis["risk_classification"],
        "operating_status": analysis["operating_status"],
        "data_quality": {
            "validation_status": analysis["data_quality"]["validation_status"],
            "invalid_rows_total": analysis["data_quality"]["invalid_rows_total"],
            "interpolated_values_count": analysis["data_quality"]["interpolated_values_count"],
            "time_span_seconds": analysis["data_quality"]["time_span_seconds"],
        },
        "sensor_stats": analysis["sensor_stats"],
        "abnormal_intervals": analysis["abnormal_intervals"][:12],
        "affected_components": analysis["affected_components"],
        "ml_summary": {
            "isolation_forest": analysis["ml_summary"]["isolation_forest"],
            "random_forest": {
                "executed": analysis["ml_summary"]["random_forest"]["executed"],
                "status": analysis["ml_summary"]["random_forest"]["status"],
                "accuracy": analysis["ml_summary"]["random_forest"]["accuracy"],
            },
        },
    }


def generate_deterministic_diagnosis(
    analysis: Dict[str, Any],
    ai_status: str = "DETERMINISTIC_ACTIVE",
    fallback_reason: str = "Configured to use local deterministic engineering engine (no external AI API required).",
) -> Dict[str, Any]:
    stats = analysis["sensor_stats"]
    intervals = analysis["abnormal_intervals"]
    components = {c["sensor"]: c for c in analysis["affected_components"]}
    iso = analysis["ml_summary"]["isolation_forest"]
    rf = analysis["ml_summary"]["random_forest"]
    dq = analysis["data_quality"]

    temp = stats["temperature"]
    vib = stats["vibration"]
    rpm = stats["rpm"]
    curr = stats["current"]

    root_causes: List[Dict[str, str]] = []
    evidence: List[str] = []
    actions: List[Dict[str, str]] = []
    uncertainty: List[str] = []

    evidence.append(
        f"Analyzed {analysis['total_readings']} telemetry samples over {dq['time_span_seconds']:.1f}s; "
        f"{analysis['abnormal_readings']} samples ({(100.0 * analysis['abnormal_readings'] / max(1, analysis['total_readings'])):.1f}%) flagged across {len(intervals)} abnormal interval(s)."
    )
    evidence.append(
        f"Temperature: mean {temp['mean']:.2f}°C, peak {temp['max']:.2f}°C, trend {temp['trend_direction']} ({temp['slope_per_100_samples']:+.3f}°C/100 samples); "
        f"{temp['warning_breaches']} warning / {temp['critical_breaches']} critical threshold breaches."
    )
    evidence.append(
        f"Vibration: mean {vib['mean']:.3f} mm/s, peak {vib['max']:.3f} mm/s, P95 {vib['p95']:.3f} mm/s, trend {vib['trend_direction']}; "
        f"{vib['warning_breaches']} warning / {vib['critical_breaches']} critical threshold breaches."
    )
    evidence.append(
        f"RPM: mean {rpm['mean']:.1f} RPM, min {rpm['min']:.1f} / max {rpm['max']:.1f} RPM; "
        f"{rpm['warning_breaches']} warning / {rpm['critical_breaches']} critical threshold breaches."
    )
    evidence.append(
        f"Motor Current: mean {curr['mean']:.2f} A, peak {curr['max']:.2f} A, trend {curr['trend_direction']}; "
        f"{curr['warning_breaches']} warning / {curr['critical_breaches']} critical threshold breaches."
    )
    if iso.get("executed"):
        evidence.append(
            f"Isolation Forest detected {iso['anomalies_detected']} multivariate outliers ({iso['anomaly_rate_pct']:.2f}%, max score {iso['max_anomaly_score']:.3f})."
        )

    vib_bad = vib["critical_breaches"] > 0 or vib["warning_breaches"] > 0
    temp_bad = temp["critical_breaches"] > 0 or temp["warning_breaches"] > 0
    curr_bad = curr["critical_breaches"] > 0 or curr["warning_breaches"] > 0
    rpm_bad = rpm["critical_breaches"] > 0 or rpm["warning_breaches"] > 0

    if vib_bad and (temp_bad or curr_bad):
        root_causes.append(
            {
                "title": "Axis-1/2 Bearing Wear or Mechanical Misalignment",
                "likelihood": "HIGH",
                "mechanism": "Elevated RMS vibration combined with secondary thermal/current drag indicates rolling-element bearing degradation, lubrication starvation, or shaft coupling misalignment.",
                "evidence": f"Peak vibration reached {vib['max']:.3f} mm/s ({vib['critical_breaches']} critical, {vib['warning_breaches']} warning readings) alongside temperature peak {temp['max']:.2f}°C and current peak {curr['max']:.2f} A.",
            }
        )
        actions.append(
            {
                "priority": "IMMEDIATE",
                "action": "Inspect Axis-1/2 bearing housing, grease condition, and shaft alignment; perform vibration spectrum check.",
                "target_component": components["vibration"]["name"],
                "rationale": f"Vibration exceeded safety threshold peaking at {vib['max']:.3f} mm/s.",
            }
        )
    elif vib_bad:
        root_causes.append(
            {
                "title": "Structural Resonance, Loose Fastener, or Early Bearing Spalling",
                "likelihood": "HIGH",
                "mechanism": "Isolated high vibration without severe current draw typically points to early-stage bearing raceway defect, loose mounting bolts, or end-effector imbalance.",
                "evidence": f"Vibration peaked at {vib['max']:.3f} mm/s (mean {vib['mean']:.3f} mm/s) while motor current stayed within {curr['max']:.2f} A.",
            }
        )
        actions.append(
            {
                "priority": "HIGH",
                "action": "Torque-check pedestal mounting bolts and inspect primary joint bearings for radial play.",
                "target_component": components["vibration"]["name"],
                "rationale": f"Detected {vib['warning_breaches'] + vib['critical_breaches']} vibration threshold violations.",
            }
        )

    if curr_bad and (rpm_bad or temp_bad):
        root_causes.append(
            {
                "title": "Excessive Mechanical Load / Gearbox Binding with Thermal Stress",
                "likelihood": "HIGH",
                "mechanism": f"High armature/phase current paired with RPM sag ({rpm['min']} RPM) and motor heating indicates mechanical overload, harmonic drive binding, or excessive payload torque.",
                "evidence": f"Current peaked at {curr['max']:.2f} A ({curr['critical_breaches']} critical, {curr['warning_breaches']} warning) while RPM dropped to {rpm['min']:.1f} RPM and temperature reached {temp['max']:.2f}°C.",
            }
        )
        actions.append(
            {
                "priority": "IMMEDIATE",
                "action": "Reduce payload/cycle acceleration, inspect elbow harmonic drive backlash, and verify brake release.",
                "target_component": components["current"]["name"],
                "rationale": f"Motor current reached {curr['max']:.2f} A with RPM sag to {rpm['min']:.1f} RPM.",
            }
        )

    if temp_bad and not curr_bad:
        root_causes.append(
            {
                "title": "Servo Cooling Degradation or Ambient Thermal Saturation",
                "likelihood": "MEDIUM-HIGH",
                "mechanism": "Sustained motor temperature rise without proportional over-current suggests blocked cooling fins, failed fan airflow, or degraded thermal interface.",
                "evidence": f"Motor temperature reached {temp['max']:.2f}°C (trend {temp['trend_direction']}) while peak current remained {curr['max']:.2f} A.",
            }
        )
        actions.append(
            {
                "priority": "HIGH",
                "action": "Clean servo cooling ducts, verify fan RPM/airflow, and inspect thermal sensor calibration.",
                "target_component": components["temperature"]["name"],
                "rationale": f"Temperature breached threshold {temp['warning_breaches'] + temp['critical_breaches']} times (max {temp['max']:.2f}°C).",
            }
        )
    elif temp_bad and curr_bad:
        actions.append(
            {
                "priority": "HIGH",
                "action": "Allow controlled thermal cooldown cycle and verify stator winding insulation resistance.",
                "target_component": components["temperature"]["name"],
                "rationale": f"Combined electrical + thermal stress pushed temperature to {temp['max']:.2f}°C.",
            }
        )

    if not root_causes and analysis["abnormal_readings"] > 0:
        root_causes.append(
            {
                "title": "Multivariate Operating Envelope Drift (Pre-Threshold Anomaly)",
                "likelihood": "MODERATE",
                "mechanism": "Sensors remained near nominal single-channel limits, but joint correlation deviated from the baseline operating manifold detected by Isolation Forest.",
                "evidence": f"Isolation Forest flagged {iso.get('anomalies_detected', 0)} anomalous sample(s) (max score {iso.get('max_anomaly_score', 0):.3f}).",
            }
        )
        actions.append(
            {
                "priority": "SCHEDULED",
                "action": "Schedule preventive inspection during next maintenance window and continue telemetry capture.",
                "target_component": "Multi-Axis Telemetry Baseline",
                "rationale": "Early multivariate anomaly pattern detected before hard limit breach.",
            }
        )

    if not root_causes:
        root_causes.append(
            {
                "title": "No Fault Mechanism Detected — Nominal Operating Envelope",
                "likelihood": "LOW_RISK",
                "mechanism": "All four monitored telemetry channels remained within configured engineering boundaries with stable multivariate behavior.",
                "evidence": f"Health score {analysis['health_score']:.1f}/100 with 0 threshold breaches across {analysis['total_readings']} samples.",
            }
        )
        actions.append(
            {
                "priority": "ROUTINE",
                "action": "Maintain standard preventive lubrication and calibration schedule.",
                "target_component": f"All Subsystems ({analysis['robot_id']})",
                "rationale": "Telemetry confirms stable nominal performance.",
            }
        )

    if rf.get("executed") and rf.get("accuracy") is not None:
        calibrated = True
        conf_level = f"CALIBRATED ({rf['accuracy'] * 100:.1f}% holdout accuracy)"
        conf_expl = (
            f"Random Forest classifier was validated on labeled telemetry with {rf['accuracy'] * 100:.1f}% accuracy "
            f"(macro F1: {rf['f1_macro']:.3f}) and cross-checked against Isolation Forest and physical limits."
        )
    else:
        calibrated = False
        if analysis["abnormal_readings"] == 0:
            conf_level = "HIGH (Rule + Unsupervised Consensus, Uncalibrated)"
        elif len([x for x in (vib_bad, temp_bad, curr_bad, rpm_bad) if x]) >= 2:
            conf_level = "MODERATE-HIGH (Multi-Sensor Convergence, Uncalibrated)"
        else:
            conf_level = "MODERATE (Single-Channel / Unsupervised, Uncalibrated)"
        conf_expl = (
            "Confidence is NOT statistically calibrated as a calibrated probability because no validated labeled failure "
            "dataset / Random Forest classifier was available for this telemetry run. Assessment relies on deterministic "
            "threshold boundaries and unsupervised Isolation Forest scoring."
        )

    if not rf.get("executed"):
        uncertainty.append(
            rf.get("reason", "No ground-truth fault_label column available for supervised calibration.")
        )
    if dq.get("interpolated_values_count", 0) > 0:
        uncertainty.append(
            f"{dq['interpolated_values_count']} missing/out-of-range value(s) were interpolated, which may slightly smooth sharp transient spikes."
        )
    if analysis["total_readings"] < 50:
        uncertainty.append(
            f"Small sample size ({analysis['total_readings']} readings) limits long-horizon trend certainty and unsupervised baseline stability."
        )
    uncertainty.append(
        "Time-domain RMS vibration and scalar motor current cannot isolate exact bearing inner-race vs outer-race defects without high-frequency FFT spectrum data."
    )

    if analysis["risk_classification"] == "CRITICAL":
        exec_sum = (
            f"CRITICAL maintenance alert for {analysis['robot_id']}: health score degraded to {analysis['health_score']:.1f}/100 "
            f"with {analysis['abnormal_readings']} abnormal readings across {len(intervals)} interval(s). Immediate inspection required to prevent hardware damage."
        )
    elif analysis["risk_classification"] == "HIGH":
        exec_sum = (
            f"HIGH risk warning for {analysis['robot_id']}: health score {analysis['health_score']:.1f}/100 with {analysis['abnormal_readings']} abnormal readings. "
            f"Active degradation patterns require prompt corrective maintenance."
        )
    elif analysis["risk_classification"] == "MODERATE":
        exec_sum = (
            f"MODERATE degradation detected on {analysis['robot_id']} (health score {analysis['health_score']:.1f}/100). "
            f"Early warning indicators warrant scheduled inspection."
        )
    else:
        exec_sum = (
            f"{analysis['robot_id']} operating within NOMINAL parameters (health score {analysis['health_score']:.1f}/100, {analysis['risk_classification']} risk). "
            f"No immediate corrective intervention required."
        )

    return {
        "provider": "deterministic",
        "model": "RoboSentinel-Engineering-Rules-v2",
        "ai_model_available": ai_status != "AI_UNAVAILABLE_FALLBACK",
        "status": ai_status,
        "fallback_reason": fallback_reason,
        "generated_at": utc_now_iso(),
        "executive_summary": exec_sum,
        "root_causes": root_causes,
        "observed_evidence": evidence,
        "corrective_actions": actions,
        "confidence_assessment": {
            "calibrated": calibrated,
            "level": conf_level,
            "explanation": conf_expl,
        },
        "uncertainty_notes": uncertainty,
    }


def _parse_llm_json(raw_text: str) -> Dict[str, Any]:
    cleaned = raw_text.strip()
    if cleaned.startswith("```"):
        lines = cleaned.splitlines()
        if lines and lines[0].startswith("```"):
            lines = lines[1:]
        if lines and lines[-1].strip() == "```":
            lines = lines[:-1]
        cleaned = "\n".join(lines).strip()
    try:
        parsed = json.loads(cleaned)
    except json.JSONDecodeError:
        start = cleaned.find("{")
        end = cleaned.rfind("}")
        if start == -1 or end == -1 or end <= start:
            raise
        parsed = json.loads(cleaned[start : end + 1])
    if not isinstance(parsed, dict):
        raise ValueError("LLM response did not return a JSON object.")
    return parsed


def _call_ollama(url: str, model: str, prompt: str) -> Dict[str, Any]:
    endpoint = url.rstrip("/") + "/api/chat"
    body = json.dumps(
        {
            "model": model,
            "stream": False,
            "format": "json",
            "messages": [
                {
                    "role": "system",
                    "content": (
                        "You are an industrial robotics predictive maintenance engineer. "
                        "Strictly analyze ONLY the provided statistical telemetry JSON. "
                        "NEVER invent sensor measurements, timestamps, or classifications not in the input. "
                        "Return valid JSON only."
                    ),
                },
                {"role": "user", "content": prompt},
            ],
        }
    ).encode("utf-8")
    req = urllib.request.Request(
        endpoint,
        data=body,
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=15) as resp:
        data = json.loads(resp.read().decode("utf-8"))
    content = data.get("message", {}).get("content", "")
    return _parse_llm_json(content)


def _call_gemini(api_key: str, model_name: str, prompt: str) -> Dict[str, Any]:
    import google.generativeai as genai # type: ignore

    genai.configure(api_key=api_key)
    model = genai.GenerativeModel(
        model_name=model_name,
        generation_config={"response_mime_type": "application/json", "temperature": 0.2},
    )
    resp = model.generate_content(prompt)
    return _parse_llm_json(resp.text or "{}")


def generate_diagnosis(analysis: Dict[str, Any]) -> Dict[str, Any]:
    settings = get_raw_settings()
    provider = settings.get("ai_provider", "deterministic").lower()

    if provider == "deterministic":
        return generate_deterministic_diagnosis(
            analysis,
            ai_status="DETERMINISTIC_ACTIVE",
            fallback_reason="Deterministic Engineering Engine selected in Settings (no external API required).",
        )

    grounded = _build_grounding_payload(analysis)
    prompt = (
        "Analyze the following verified robotic telemetry summary and return a JSON object with exact keys:\n"
        "- executive_summary (string)\n"
        "- root_causes (array of {title, likelihood, mechanism, evidence})\n"
        "- observed_evidence (array of concise strings citing exact numbers from input)\n"
        "- corrective_actions (array of {priority, action, target_component, rationale})\n"
        "- confidence_assessment ({calibrated: boolean, level: string, explanation: string})\n"
        "- uncertainty_notes (array of strings)\n\n"
        "STRICT RULES:\n"
        "1. Use ONLY measurements present in the JSON below.\n"
        "2. Do NOT fabricate numbers, fault labels, or calibrated probabilities unless random_forest.executed is true.\n"
        "3. Keep language precise, technical, and engineering-oriented.\n\n"
        f"TELEMETRY_SUMMARY_JSON:\n{json.dumps(grounded)}"
    )

    try:
        if provider == "ollama":
            parsed = _call_ollama(settings["ollama_url"], settings["ollama_model"], prompt)
            model_used = settings["ollama_model"]
        elif provider == "gemini":
            api_key = settings.get("gemini_api_key", "")
            if not api_key:
                raise RuntimeError(
                    "Gemini API key is not configured in Settings or GEMINI_API_KEY env var."
                )
            parsed = _call_gemini(api_key, settings["gemini_model"], prompt)
            model_used = settings["gemini_model"]
        else:
            return generate_deterministic_diagnosis(analysis)

        det = generate_deterministic_diagnosis(analysis)

        root_causes = parsed.get("root_causes")
        if not isinstance(root_causes, list) or not all(isinstance(x, dict) for x in root_causes):
            root_causes = det["root_causes"]

        observed_evidence = parsed.get("observed_evidence")
        if not isinstance(observed_evidence, list) or not observed_evidence:
            observed_evidence = det["observed_evidence"]

        corrective_actions = parsed.get("corrective_actions")
        if not isinstance(corrective_actions, list) or not all(
            isinstance(x, dict) for x in corrective_actions
        ):
            corrective_actions = det["corrective_actions"]

        conf = parsed.get("confidence_assessment")
        if not isinstance(conf, dict) or not all(
            k in conf for k in ("calibrated", "level", "explanation")
        ):
            conf = det["confidence_assessment"]

        uncertainty_notes = parsed.get("uncertainty_notes")
        if not isinstance(uncertainty_notes, list) or not uncertainty_notes:
            uncertainty_notes = det["uncertainty_notes"]

        return {
            "provider": provider,
            "model": model_used,
            "ai_model_available": True,
            "status": "AI_ACTIVE",
            "fallback_reason": None,
            "generated_at": utc_now_iso(),
            "executive_summary": str(parsed.get("executive_summary") or det["executive_summary"]),
            "root_causes": root_causes,
            "observed_evidence": [str(e) for e in observed_evidence],
            "corrective_actions": corrective_actions,
            "confidence_assessment": conf,
            "uncertainty_notes": [str(u) for u in uncertainty_notes],
        }
    except Exception as exc:
        return generate_deterministic_diagnosis(
            analysis,
            ai_status="AI_UNAVAILABLE_FALLBACK",
            fallback_reason=f"Configured AI provider '{provider}' unavailable ({exc}). Using verified deterministic engineering diagnosis.",
        )


def test_ai_connection() -> Dict[str, Any]:
    settings = get_raw_settings()
    provider = settings.get("ai_provider", "deterministic").lower()
    if provider == "deterministic":
        return {"ok": True, "provider": "deterministic", "message": "Deterministic offline engine active."}
    if provider == "ollama":
        url = settings["ollama_url"].rstrip("/") + "/api/tags"
        try:
            with urllib.request.urlopen(url, timeout=5) as resp:
                data = json.loads(resp.read().decode("utf-8"))
            models = [m.get("name") for m in data.get("models", [])]
            return {
                "ok": True,
                "provider": "ollama",
                "message": f"Connected to Ollama ({len(models)} model(s) available).",
                "models": models,
            }
        except Exception as exc:
            return {
                "ok": False,
                "provider": "ollama",
                "message": f"Ollama unreachable at {settings['ollama_url']}: {exc}",
            }
    if provider == "gemini":
        if not settings.get("gemini_api_key"):
            return {"ok": False, "provider": "gemini", "message": "No Gemini API key configured."}
        return {
            "ok": True,
            "provider": "gemini",
            "message": f"Gemini API key configured for model {settings['gemini_model']}.",
        }
    return {"ok": False, "provider": provider, "message": "Unknown AI provider."}