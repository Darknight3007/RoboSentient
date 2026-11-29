from __future__ import annotations

import math
import threading
import uuid
from collections import deque
from datetime import datetime, timedelta, timezone
from typing import Any, Deque, Dict, List, Optional

from .database import DEFAULT_THRESHOLDS, get_raw_settings, save_live_incident, utc_now_iso

SCENARIO_LABELS = {
    "nominal": "Nominal Operation",
    "bearing_failure": "Bearing Failure Simulation",
    "overheating": "Motor Overheating Simulation",
    "excessive_load": "Excessive Motor Load Simulation",
}


class RobotSimulator:
    """
    Deterministic industrial robot telemetry simulator with gradual fault progression.
    Produces repeatable 1Hz telemetry for RB-001 across 4 primary sensors.
    """

    def __init__(self, max_points: int = 180) -> None:
        self._lock = threading.Lock()
        self.max_points = max_points
        self.running: bool = False
        self.tick_count: int = 0
        self.scenario: str = "nominal"
        self.fault_ticks: int = 0
        self.sim_clock: datetime = datetime.now(timezone.utc)
        self.history: Deque[Dict[str, Any]] = deque(maxlen=max_points)
        self.anomaly_timeline: Deque[Dict[str, Any]] = deque(maxlen=80)
        self.active_incident_id: Optional[str] = None
        self.active_incident_start: Optional[str] = None
        self.min_incident_health: float = 100.0
        self.peak_incident_metrics: Dict[str, float] = {
            "temperature": 0.0,
            "vibration": 0.0,
            "rpm_min": 9999.0,
            "current": 0.0,
        }
        self._last_status: str = "STANDBY"
        self._seed_initial_baseline()

    def _seed_initial_baseline(self) -> None:
        """Seed 30 nominal points so charts have an immediate clean baseline before Start."""
        self.history.clear()
        self.anomaly_timeline.clear()
        self.tick_count = 0
        self.fault_ticks = 0
        self.scenario = "nominal"
        self.active_incident_id = None
        self.active_incident_start = None
        self.min_incident_health = 100.0
        self.peak_incident_metrics = {
            "temperature": 0.0,
            "vibration": 0.0,
            "rpm_min": 9999.0,
            "current": 0.0,
        }
        self._last_status = "STANDBY"
        base_time = datetime.now(timezone.utc) - timedelta(seconds=30)
        for i in range(30):
            ts = base_time + timedelta(seconds=i)
            pt = self._compute_point(tick=i, scenario="nominal", fault_ticks=0, ts=ts)
            self.history.append(pt)
        self.tick_count = 30
        self.sim_clock = datetime.now(timezone.utc)

    def _compute_point(self, tick: int, scenario: str, fault_ticks: int, ts: datetime) -> Dict[str, Any]:
        # Deterministic smooth baseline oscillations (zero random variance -> repeatable demos)
        wave_a = math.sin(tick * 0.23)
        wave_b = math.cos(tick * 0.41)
        wave_c = math.sin(tick * 0.77)

        temp = 54.2 + 0.8 * wave_a + 0.35 * wave_b
        vib = 1.68 + 0.14 * wave_b + 0.08 * wave_c
        rpm = 1450.0 + 14.0 * wave_a - 6.0 * wave_c
        current = 12.3 + 0.35 * wave_a + 0.18 * wave_b
        load_pct = 58.0 + 2.1 * wave_a

        # Gradual deterministic fault ramps over ~35 ticks
        ramp = min(1.0, fault_ticks / 35.0)
        smooth = ramp * ramp * (3.0 - 2.0 * ramp)  # smoothstep S-curve

        if scenario == "bearing_failure":
            # Stage 1: Vibration harmonic growth + high-freq chatter, Stage 2: friction heating & current drag
            harmonic = (0.85 + 0.45 * abs(math.sin(tick * 1.45))) * smooth
            vib += 6.1 * harmonic
            temp += 14.5 * max(0.0, (ramp - 0.15) / 0.85) + 0.5 * wave_c
            current += 4.2 * smooth + 0.6 * abs(math.sin(tick * 1.1)) * smooth
            rpm -= 125.0 * smooth
            load_pct += 11.0 * smooth
        elif scenario == "overheating":
            # Gradual servo thermal runaway with thermal derating on RPM and slight current rise
            temp += 39.5 * smooth + 0.7 * wave_a
            current += 3.8 * max(0.0, (ramp - 0.3) / 0.7)
            vib += 0.9 * max(0.0, (ramp - 0.35) / 0.65)
            rpm -= 160.0 * max(0.0, (ramp - 0.45) / 0.55)
            load_pct += 8.0 * smooth
        elif scenario == "excessive_load":
            # Heavy mechanical load surge: current spikes, RPM sags, temperature & vibration climb steadily
            load_pct += 39.0 * smooth
            current += 16.5 * smooth + 0.8 * abs(math.sin(tick * 0.9)) * smooth
            rpm -= 680.0 * smooth + 18.0 * wave_c * smooth
            temp += 26.0 * max(0.0, (ramp - 0.1) / 0.9)
            vib += 2.6 * smooth

        temp = round(max(10.0, temp), 2)
        vib = round(max(0.1, vib), 3)
        rpm = round(max(100.0, rpm), 1)
        current = round(max(0.5, current), 2)
        load_pct = round(min(100.0, max(5.0, load_pct)), 1)

        settings = get_raw_settings()
        thresholds = settings.get("thresholds", DEFAULT_THRESHOLDS)
        warnings, severity, health = self._evaluate_point(temp, vib, rpm, current, thresholds)

        return {
            "tick": tick,
            "timestamp": ts.isoformat(),
            "temperature": temp,
            "vibration": vib,
            "rpm": rpm,
            "current": current,
            "load_percentage": load_pct,
            "scenario": scenario,
            "fault_progress_pct": round(ramp * 100.0, 1) if scenario != "nominal" else 0.0,
            "health_score": health,
            "severity": severity,
            "warnings": warnings,
        }

    def _evaluate_point(
        self,
        temp: float,
        vib: float,
        rpm: float,
        current: float,
        thresholds: Dict[str, Any],
    ) -> tuple[List[Dict[str, str]], str, float]:
        warnings: List[Dict[str, str]] = []
        penalty = 0.0
        sev_rank = 0  # 0=NOMINAL, 1=WARNING, 2=CRITICAL

        vals = {
            "temperature": (temp, "Motor Temperature", "°C"),
            "vibration": (vib, "Vibration", "mm/s"),
            "rpm": (rpm, "Spindle RPM", "RPM"),
            "current": (current, "Motor Current", "A"),
        }

        for key, (val, label, unit) in vals.items():
            cfg = thresholds.get(key, {})
            crit_h = cfg.get("crit_high")
            warn_h = cfg.get("warn_high")
            crit_l = cfg.get("crit_low")
            warn_l = cfg.get("warn_low")

            if crit_h is not None and val >= float(crit_h):
                sev_rank = max(sev_rank, 2)
                penalty += 22.0 + min(12.0, (val - float(crit_h)) * 0.8)
                warnings.append(
                    {
                        "sensor": key,
                        "level": "CRITICAL",
                        "message": f"{label} critical ({val}{unit} >= {crit_h}{unit})",
                    }
                )
            elif crit_l is not None and float(crit_l) > 0 and val <= float(crit_l):
                sev_rank = max(sev_rank, 2)
                penalty += 22.0
                warnings.append(
                    {
                        "sensor": key,
                        "level": "CRITICAL",
                        "message": f"{label} critically low ({val}{unit} <= {crit_l}{unit})",
                    }
                )
            elif warn_h is not None and val >= float(warn_h):
                sev_rank = max(sev_rank, 1)
                penalty += 11.0 + min(6.0, (val - float(warn_h)) * 0.5)
                warnings.append(
                    {
                        "sensor": key,
                        "level": "WARNING",
                        "message": f"{label} elevated ({val}{unit} >= {warn_h}{unit})",
                    }
                )
            elif warn_l is not None and float(warn_l) > 0 and val <= float(warn_l):
                sev_rank = max(sev_rank, 1)
                penalty += 11.0
                warnings.append(
                    {
                        "sensor": key,
                        "level": "WARNING",
                        "message": f"{label} under-speed ({val}{unit} <= {warn_l}{unit})",
                    }
                )

        health = round(max(0.0, min(100.0, 98.5 - penalty)), 1)
        severity = "CRITICAL" if sev_rank == 2 else ("WARNING" if sev_rank == 1 else "NOMINAL")
        return warnings, severity, health

    def step(self) -> Dict[str, Any]:
        with self._lock:
            self.tick_count += 1
            if self.scenario != "nominal":
                self.fault_ticks += 1
            self.sim_clock = datetime.now(timezone.utc)
            pt = self._compute_point(
                tick=self.tick_count,
                scenario=self.scenario,
                fault_ticks=self.fault_ticks,
                ts=self.sim_clock,
            )
            self.history.append(pt)
            self._record_events_locked(pt)
            return self._snapshot_locked()

    def _record_events_locked(self, pt: Dict[str, Any]) -> None:
        settings = get_raw_settings()
        robot_id = settings.get("robot_id", "RB-001")
        sev = pt["severity"]

        if sev != "NOMINAL":
            if sev != self._last_status or len(self.anomaly_timeline) == 0:
                self.anomaly_timeline.appendleft(
                    {
                        "id": f"EVT-{self.tick_count}",
                        "timestamp": pt["timestamp"],
                        "severity": sev,
                        "scenario": SCENARIO_LABELS.get(self.scenario, self.scenario),
                        "health_score": pt["health_score"],
                        "message": "; ".join(w["message"] for w in pt["warnings"]),
                    }
                )
            elif self.tick_count % 6 == 0:
                self.anomaly_timeline.appendleft(
                    {
                        "id": f"EVT-{self.tick_count}",
                        "timestamp": pt["timestamp"],
                        "severity": sev,
                        "scenario": SCENARIO_LABELS.get(self.scenario, self.scenario),
                        "health_score": pt["health_score"],
                        "message": "; ".join(w["message"] for w in pt["warnings"]),
                    }
                )

            if self.active_incident_id is None:
                self.active_incident_id = f"INC-{datetime.now(timezone.utc).strftime('%Y%m%d%H%M%S')}-{uuid.uuid4().hex[:4].upper()}"
                self.active_incident_start = pt["timestamp"]
                self.min_incident_health = pt["health_score"]
                self.peak_incident_metrics = {
                    "temperature": pt["temperature"],
                    "vibration": pt["vibration"],
                    "rpm_min": pt["rpm"],
                    "current": pt["current"],
                }
            else:
                self.min_incident_health = min(self.min_incident_health, pt["health_score"])
                self.peak_incident_metrics["temperature"] = max(self.peak_incident_metrics["temperature"], pt["temperature"])
                self.peak_incident_metrics["vibration"] = max(self.peak_incident_metrics["vibration"], pt["vibration"])
                self.peak_incident_metrics["rpm_min"] = min(self.peak_incident_metrics["rpm_min"], pt["rpm"])
                self.peak_incident_metrics["current"] = max(self.peak_incident_metrics["current"], pt["current"])

            save_live_incident(
                {
                    "id": self.active_incident_id,
                    "robot_id": robot_id,
                    "scenario": SCENARIO_LABELS.get(self.scenario, self.scenario),
                    "severity": sev,
                    "start_time": self.active_incident_start or pt["timestamp"],
                    "end_time": pt["timestamp"],
                    "min_health_score": self.min_incident_health,
                    "peak_metrics": self.peak_incident_metrics,
                    "summary": (
                        f"Peak Temp {self.peak_incident_metrics['temperature']:.1f}°C, "
                        f"Vib {self.peak_incident_metrics['vibration']:.2f} mm/s, "
                        f"Current {self.peak_incident_metrics['current']:.1f} A, "
                        f"Min RPM {self.peak_incident_metrics['rpm_min']:.0f}"
                    ),
                    "created_at": self.active_incident_start or utc_now_iso(),
                }
            )
        else:
            if self._last_status in ("WARNING", "CRITICAL"):
                self.anomaly_timeline.appendleft(
                    {
                        "id": f"EVT-{self.tick_count}",
                        "timestamp": pt["timestamp"],
                        "severity": "NOMINAL",
                        "scenario": SCENARIO_LABELS.get(self.scenario, self.scenario),
                        "health_score": pt["health_score"],
                        "message": "Telemetry returned to nominal operating envelope.",
                    }
                )
                self.active_incident_id = None

        self._last_status = sev

    def control(self, action: str, fault_type: Optional[str] = None) -> Dict[str, Any]:
        with self._lock:
            if action == "start":
                self.running = True
                if self._last_status == "STANDBY":
                    self._last_status = "NOMINAL"
            elif action == "pause":
                self.running = False
            elif action == "reset":
                self.running = False
                self._seed_initial_baseline()
            elif action == "fault":
                chosen = fault_type or "bearing_failure"
                if chosen in SCENARIO_LABELS:
                    self.scenario = chosen
                    self.fault_ticks = 1
                    self.active_incident_id = None
                    self.running = True
                    self.anomaly_timeline.appendleft(
                        {
                            "id": f"EVT-INJ-{self.tick_count}",
                            "timestamp": utc_now_iso(),
                            "severity": "INFO",
                            "scenario": SCENARIO_LABELS[chosen],
                            "health_score": self.history[-1]["health_score"] if self.history else 98.0,
                            "message": f"Injected deterministic scenario: {SCENARIO_LABELS[chosen]}",
                        }
                    )
            return self._snapshot_locked()

    def get_state(self) -> Dict[str, Any]:
        with self._lock:
            return self._snapshot_locked()

    def get_buffer_points(self) -> List[Dict[str, Any]]:
        with self._lock:
            return list(self.history)

    def _snapshot_locked(self) -> Dict[str, Any]:
        settings = get_raw_settings()
        robot_id = settings.get("robot_id", "RB-001")
        thresholds = settings.get("thresholds", DEFAULT_THRESHOLDS)
        latest = self.history[-1]
        machine_status = latest["severity"] if self.running or latest["severity"] != "NOMINAL" else "STANDBY"

        return {
            "robot_id": robot_id,
            "running": self.running,
            "scenario": self.scenario,
            "scenario_label": SCENARIO_LABELS.get(self.scenario, self.scenario),
            "machine_status": machine_status,
            "health_score": latest["health_score"],
            "latest": latest,
            "active_warnings": latest["warnings"],
            "anomaly_timeline": list(self.anomaly_timeline),
            "history": list(self.history),
            "thresholds": thresholds,
            "tick_count": self.tick_count,
        }


simulator = RobotSimulator()
