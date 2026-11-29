from __future__ import annotations

import io
import uuid
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional, Tuple

import numpy as np
import pandas as pd
from sklearn.ensemble import IsolationForest, RandomForestClassifier
from sklearn.metrics import accuracy_score, f1_score
from sklearn.model_selection import train_test_split
from sklearn.preprocessing import StandardScaler

from .database import DEFAULT_THRESHOLDS, get_raw_settings, utc_now_iso

REQUIRED_COLUMNS = ["timestamp", "temperature", "vibration", "rpm", "current"]
OPTIONAL_COLUMNS = ["robot_id", "load_percentage", "fault_label"]
SENSOR_COLUMNS = ["temperature", "vibration", "rpm", "current"]

PHYSICAL_BOUNDS: Dict[str, Tuple[float, float]] = {
    "temperature": (-50.0, 300.0),
    "vibration": (0.0, 100.0),
    "rpm": (0.0, 15000.0),
    "current": (0.0, 200.0),
    "load_percentage": (0.0, 150.0),
}

COMPONENT_MAP = {
    "temperature": {
        "component_id": "J2-THERMAL",
        "name": "Shoulder & Primary Servo Motor",
        "subsystem": "Thermal Management",
        "joint": "Axis 2 (Shoulder)",
    },
    "vibration": {
        "component_id": "J1-BEARING",
        "name": "Base & Axis-1/2 Bearing Assembly",
        "subsystem": "Mechanical Kinematics",
        "joint": "Axis 1 (Base)",
    },
    "rpm": {
        "component_id": "J3-DRIVE",
        "name": "Elbow Harmonic Drive & Gearbox",
        "subsystem": "Motion Transmission",
        "joint": "Axis 3 (Elbow)",
    },
    "current": {
        "component_id": "J5-POWER",
        "name": "Wrist Actuator & Power Bus",
        "subsystem": "Electrical Drive",
        "joint": "Axis 4/5 (Wrist)",
    },
}


class TelemetryValidationError(Exception):
    def __init__(self, message: str, details: Optional[Dict[str, Any]] = None):
        super().__init__(message)
        self.message = message
        self.details = details or {}


def _safe_float(val: Any, default: float = 0.0) -> float:
    try:
        f = float(val)
        return f if np.isfinite(f) else default
    except (TypeError, ValueError):
        return default


def _classify_threshold(value: float, cfg: Dict[str, Any]) -> Optional[str]:
    if not np.isfinite(value):
        return None
    crit_high = cfg.get("crit_high")
    warn_high = cfg.get("warn_high")
    crit_low = cfg.get("crit_low")
    warn_low = cfg.get("warn_low")

    if crit_high is not None and value >= float(crit_high):
        return "CRITICAL"
    if crit_low is not None and float(crit_low) > 0 and value <= float(crit_low):
        return "CRITICAL"
    if warn_high is not None and value >= float(warn_high):
        return "WARNING"
    if warn_low is not None and float(warn_low) > 0 and value <= float(warn_low):
        return "WARNING"
    return None


def analyze_csv_bytes(
    raw_bytes: bytes,
    filename: str,
    robot_id_override: Optional[str] = None,
    thresholds_override: Optional[Dict[str, Any]] = None,
) -> Dict[str, Any]:
    if not raw_bytes:
        raise TelemetryValidationError("Uploaded CSV file is empty.")

    # Decode securely without executing content
    try:
        text = raw_bytes.decode("utf-8-sig")
    except UnicodeDecodeError:
        text = raw_bytes.decode("latin-1")

    try:
        df_raw = pd.read_csv(io.StringIO(text), on_bad_lines="skip")
    except Exception as exc:
        raise TelemetryValidationError(f"Failed to parse CSV structure: {exc}") from exc

    if df_raw.empty:
        raise TelemetryValidationError("CSV file contains headers or no readable telemetry rows.")

    # Normalize column names
    original_cols = list(df_raw.columns)
    col_mapping = {c: str(c).strip().lower().replace(" ", "_") for c in original_cols}
    df_raw = df_raw.rename(columns=col_mapping)

    missing_required = [c for c in REQUIRED_COLUMNS if c not in df_raw.columns]
    if missing_required:
        raise TelemetryValidationError(
            f"Missing required telemetry column(s): {', '.join(missing_required)}",
            details={
                "missing_columns": missing_required,
                "found_columns": list(df_raw.columns),
                "required_columns": REQUIRED_COLUMNS,
            },
        )

    settings = get_raw_settings()
    thresholds = thresholds_override or settings.get("thresholds", DEFAULT_THRESHOLDS)

    raw_row_count = int(len(df_raw))
    exact_duplicate_rows = int(df_raw.duplicated().sum())

    # Preserve full copy and audit missing/invalid values before any imputation
    df = df_raw.copy()

    # Parse timestamps
    parsed_ts = pd.to_datetime(df["timestamp"], errors="coerce", utc=True)
    invalid_timestamp_count = int(parsed_ts.isna().sum())
    df["_ts"] = parsed_ts

    # Fallback synthetic timestamps only for rows with unparseable timestamps? Better: flag and keep track
    # If all timestamps fail, raise validation error
    if invalid_timestamp_count == raw_row_count:
        raise TelemetryValidationError(
            "All values in 'timestamp' column failed datetime parsing.",
            details={"invalid_timestamp_count": invalid_timestamp_count},
        )

    # Numeric coercion and physical range checks
    missing_by_col: Dict[str, int] = {"timestamp": invalid_timestamp_count}
    invalid_by_sensor: Dict[str, int] = {}
    numeric_cols = SENSOR_COLUMNS + (["load_percentage"] if "load_percentage" in df.columns else [])

    for col in numeric_cols:
        coerced = pd.to_numeric(df[col], errors="coerce")
        na_count = int(coerced.isna().sum())
        missing_by_col[col] = na_count

        lo, hi = PHYSICAL_BOUNDS[col]
        out_of_bounds_mask = coerced.notna() & ((coerced < lo) | (coerced > hi) | (~np.isfinite(coerced)))
        invalid_count = int(out_of_bounds_mask.sum())
        invalid_by_sensor[col] = invalid_count

        # Store raw coerced value and null-out physically impossible values only in the cleaned numeric working column
        df[f"_{col}_raw"] = coerced
        cleaned = coerced.mask(out_of_bounds_mask, np.nan)
        df[col] = cleaned

    # Identify rows with invalid timestamp or any missing/invalid required sensor
    invalid_req_mask = df["_ts"].isna()
    for col in SENSOR_COLUMNS:
        invalid_req_mask = invalid_req_mask | df[col].isna()
    invalid_rows_count = int(invalid_req_mask.sum())

    # Drop only rows where timestamp itself is unparseable (cannot place on time axis), after counting them
    df_valid_ts = df[df["_ts"].notna()].copy()
    duplicate_timestamps = int(df_valid_ts["_ts"].duplicated().sum())

    # Sort chronologically (track if input was out of order)
    was_unsorted = not bool(df_valid_ts["_ts"].is_monotonic_increasing)
    df_valid_ts = df_valid_ts.sort_values("_ts").reset_index(drop=True)

    # Exact row deduplication (only exact duplicates across timestamp+sensors; never silently discard different readings)
    dedup_subset = ["_ts"] + SENSOR_COLUMNS
    exact_sensor_dupes = int(df_valid_ts.duplicated(subset=dedup_subset).sum())
    if exact_sensor_dupes > 0:
        df_valid_ts = df_valid_ts.drop_duplicates(subset=dedup_subset, keep="first").reset_index(drop=True)

    # Check if enough usable sensor points exist
    usable_rows = int(len(df_valid_ts))
    if usable_rows < 5:
        raise TelemetryValidationError(
            f"Insufficient valid telemetry rows after timestamp validation ({usable_rows} usable rows, minimum 5 required)."
        )

    # Track rows that needed interpolation for ML without hiding missingness
    interpolated_points = int(df_valid_ts[SENSOR_COLUMNS].isna().sum().sum())
    df_ml = df_valid_ts[SENSOR_COLUMNS].interpolate(method="linear", limit_direction="both")
    still_na = int(df_ml.isna().sum().sum())
    if still_na > 0:
        df_ml = df_ml.fillna(df_ml.median()).fillna(0.0)

    # Update df_valid_ts sensor columns only for plotting/ML fallback while flagging imputed rows
    imputed_row_mask = df_valid_ts[SENSOR_COLUMNS].isna().any(axis=1)
    for col in SENSOR_COLUMNS:
        df_valid_ts[col] = df_ml[col]

    # Determine robot_id
    detected_robot_id = robot_id_override or settings.get("robot_id", "RB-001")
    if "robot_id" in df_valid_ts.columns:
        non_empty_ids = df_valid_ts["robot_id"].dropna().astype(str).str.strip()
        non_empty_ids = non_empty_ids[non_empty_ids != ""]
        if not non_empty_ids.empty:
            detected_robot_id = str(non_empty_ids.mode().iloc[0])

    optional_present = [c for c in OPTIONAL_COLUMNS if c in df_raw.columns]

    # Time span & sampling cadence
    ts_series = df_valid_ts["_ts"]
    duration_sec = float((ts_series.iloc[-1] - ts_series.iloc[0]).total_seconds())
    deltas = ts_series.diff().dt.total_seconds().dropna()
    median_dt = float(deltas.median()) if not deltas.empty else 0.0

    validation_status = "VALID"
    validation_notes: List[str] = []
    if exact_duplicate_rows > 0:
        validation_status = "VALID_WITH_WARNINGS"
        validation_notes.append(f"{exact_duplicate_rows} exact duplicate row(s) detected ({exact_sensor_dupes} deduplicated).")
    if invalid_timestamp_count > 0:
        validation_status = "VALID_WITH_WARNINGS"
        validation_notes.append(f"{invalid_timestamp_count} row(s) had unparseable timestamps and were excluded from time-series.")
    if interpolated_points > 0:
        validation_status = "VALID_WITH_WARNINGS"
        validation_notes.append(f"{interpolated_points} missing/out-of-range sensor reading(s) flagged and linearly interpolated for ML continuity.")
    if was_unsorted:
        validation_status = "VALID_WITH_WARNINGS"
        validation_notes.append("Input timestamps were not chronological and were sorted ascending.")

    data_quality = {
        "validation_status": validation_status,
        "validation_notes": validation_notes,
        "raw_rows": raw_row_count,
        "analyzed_rows": usable_rows,
        "valid_complete_rows": int((~invalid_req_mask).sum()),
        "duplicate_rows": exact_duplicate_rows,
        "duplicate_timestamps": duplicate_timestamps,
        "deduplicated_exact_rows": exact_sensor_dupes,
        "missing_values_by_column": missing_by_col,
        "invalid_readings_by_sensor": invalid_by_sensor,
        "invalid_rows_total": invalid_rows_count,
        "interpolated_values_count": interpolated_points,
        "was_unsorted": was_unsorted,
        "optional_columns_present": optional_present,
        "time_span_seconds": round(duration_sec, 2),
        "median_sampling_interval_sec": round(median_dt, 2),
        "start_timestamp": ts_series.iloc[0].isoformat(),
        "end_timestamp": ts_series.iloc[-1].isoformat(),
    }

    return _run_predictive_analysis(
        df=df_valid_ts,
        imputed_row_mask=imputed_row_mask,
        source_type="csv",
        robot_id=detected_robot_id,
        filename=filename,
        file_size_bytes=len(raw_bytes),
        data_quality=data_quality,
        thresholds=thresholds,
    )


def analyze_live_buffer(
    points: List[Dict[str, Any]],
    robot_id: str,
    scenario: str,
    thresholds_override: Optional[Dict[str, Any]] = None,
) -> Dict[str, Any]:
    if len(points) < 5:
        raise TelemetryValidationError("At least 5 live telemetry readings are required for diagnostic analysis.")
    df = pd.DataFrame(points)
    df["_ts"] = pd.to_datetime(df["timestamp"], errors="coerce", utc=True)
    df = df[df["_ts"].notna()].sort_values("_ts").reset_index(drop=True)
    for col in SENSOR_COLUMNS:
        df[col] = pd.to_numeric(df[col], errors="coerce").ffill().bfill().fillna(0.0)

    settings = get_raw_settings()
    thresholds = thresholds_override or settings.get("thresholds", DEFAULT_THRESHOLDS)
    duration_sec = float((df["_ts"].iloc[-1] - df["_ts"].iloc[0]).total_seconds())
    deltas = df["_ts"].diff().dt.total_seconds().dropna()

    data_quality = {
        "validation_status": "VALID",
        "validation_notes": [f"Live telemetry buffer snapshot ({scenario}) with {len(df)} continuous samples."],
        "raw_rows": len(df),
        "analyzed_rows": len(df),
        "valid_complete_rows": len(df),
        "duplicate_rows": 0,
        "duplicate_timestamps": 0,
        "deduplicated_exact_rows": 0,
        "missing_values_by_column": {c: 0 for c in REQUIRED_COLUMNS},
        "invalid_readings_by_sensor": {c: 0 for c in SENSOR_COLUMNS},
        "invalid_rows_total": 0,
        "interpolated_values_count": 0,
        "was_unsorted": False,
        "optional_columns_present": ["load_percentage"] if "load_percentage" in df.columns else [],
        "time_span_seconds": round(duration_sec, 2),
        "median_sampling_interval_sec": round(float(deltas.median()) if not deltas.empty else 1.0, 2),
        "start_timestamp": df["_ts"].iloc[0].isoformat(),
        "end_timestamp": df["_ts"].iloc[-1].isoformat(),
    }

    imputed_mask = pd.Series([False] * len(df), index=df.index)
    return _run_predictive_analysis(
        df=df,
        imputed_row_mask=imputed_mask,
        source_type="live",
        robot_id=robot_id,
        filename=f"live-session-{scenario.lower().replace(' ', '-')}",
        file_size_bytes=0,
        data_quality=data_quality,
        thresholds=thresholds,
    )


def _run_predictive_analysis(
    df: pd.DataFrame,
    imputed_row_mask: pd.Series,
    source_type: str,
    robot_id: str,
    filename: str,
    file_size_bytes: int,
    data_quality: Dict[str, Any],
    thresholds: Dict[str, Any],
) -> Dict[str, Any]:
    n = len(df)
    ts_iso = [t.isoformat() for t in df["_ts"]]
    t_seconds = (df["_ts"] - df["_ts"].iloc[0]).dt.total_seconds().to_numpy(dtype=float)

    # 1. Statistical & Trend Analysis
    sensor_stats: Dict[str, Dict[str, Any]] = {}
    analyze_cols = list(SENSOR_COLUMNS)
    if "load_percentage" in df.columns and df["load_percentage"].notna().sum() >= 5:
        analyze_cols.append("load_percentage")

    for col in analyze_cols:
        arr = df[col].to_numpy(dtype=float)
        mean_v = float(np.mean(arr))
        std_v = float(np.std(arr))
        min_v = float(np.min(arr))
        max_v = float(np.max(arr))
        med_v = float(np.median(arr))
        p95_v = float(np.percentile(arr, 95))
        p99_v = float(np.percentile(arr, 99))
        q25, q75 = np.percentile(arr, [25, 75])
        iqr_v = float(q75 - q25)

        # Linear trend over sample index & time
        x = np.arange(n, dtype=float)
        slope_per_sample = float(np.polyfit(x, arr, 1)[0]) if n >= 3 and np.std(x) > 0 else 0.0
        slope_per_100 = slope_per_sample * 100.0
        total_duration_min = max((t_seconds[-1] - t_seconds[0]) / 60.0, 1e-6)
        slope_per_min = float(np.polyfit(t_seconds / 60.0, arr, 1)[0]) if t_seconds[-1] > t_seconds[0] and n >= 3 else 0.0

        head_n = max(1, n // 5)
        drift = float(np.mean(arr[-head_n:]) - np.mean(arr[:head_n]))

        # Classify trend relative to noise scale
        rel_change = abs(drift) / max(abs(mean_v), std_v, 1.0)
        if rel_change < 0.03 and abs(slope_per_100) < max(0.05 * max(std_v, 0.1), 0.01):
            trend_dir = "STABLE"
        elif drift > 0 or slope_per_sample > 0:
            trend_dir = "RISING"
        else:
            trend_dir = "FALLING"

        cfg = thresholds.get(col, {})
        warn_count = 0
        crit_count = 0
        if col in SENSOR_COLUMNS:
            for v in arr:
                lvl = _classify_threshold(float(v), cfg)
                if lvl == "WARNING":
                    warn_count += 1
                elif lvl == "CRITICAL":
                    crit_count += 1

        sensor_stats[col] = {
            "label": cfg.get("label", col.replace("_", " ").title()),
            "unit": cfg.get("unit", "%" if col == "load_percentage" else ""),
            "mean": round(mean_v, 3),
            "std": round(std_v, 3),
            "min": round(min_v, 3),
            "max": round(max_v, 3),
            "median": round(med_v, 3),
            "p95": round(p95_v, 3),
            "p99": round(p99_v, 3),
            "iqr": round(iqr_v, 3),
            "latest": round(float(arr[-1]), 3),
            "delta_start_end": round(float(arr[-1] - arr[0]), 3),
            "drift_early_to_late": round(drift, 3),
            "slope_per_100_samples": round(slope_per_100, 4),
            "slope_per_minute": round(slope_per_min, 4),
            "trend_direction": trend_dir,
            "warning_breaches": warn_count,
            "critical_breaches": crit_count,
            "duration_minutes": round(total_duration_min, 2),
        }

    # 2. Isolation Forest Anomaly Detection
    feat_df = df[SENSOR_COLUMNS].copy()
    for col in SENSOR_COLUMNS:
        feat_df[f"{col}_diff"] = feat_df[col].diff().fillna(0.0)
        if n >= 10:
            feat_df[f"{col}_roll_std"] = feat_df[col].rolling(window=min(5, n), min_periods=1).std().fillna(0.0)

    iso_flags = np.zeros(n, dtype=bool)
    iso_scores = np.zeros(n, dtype=float)
    iso_executed = False
    if n >= 12:
        scaler = StandardScaler()
        X_scaled = scaler.fit_transform(feat_df.to_numpy(dtype=float))
        iso = IsolationForest(
            n_estimators=150,
            contamination="auto",
            random_state=42,
        )
        preds = iso.fit_predict(X_scaled)
        raw_scores = -iso.decision_function(X_scaled)  # higher = more anomalous
        iso_flags = preds == -1
        iso_scores = np.round(raw_scores, 4)
        iso_executed = True

    # 3. Conditional Random Forest Classification (ONLY if validated labeled dataset exists)
    rf_summary: Dict[str, Any] = {
        "executed": False,
        "status": "SKIPPED",
        "reason": "No 'fault_label' ground-truth column present in telemetry.",
        "accuracy": None,
        "f1_macro": None,
        "classes": [],
        "feature_importances": {},
    }
    if "fault_label" in df.columns:
        labels = df["fault_label"].dropna().astype(str).str.strip()
        labels = labels[labels != ""]
        if len(labels) >= 30 and labels.nunique() >= 2:
            counts = labels.value_counts()
            if int(counts.min()) >= 5:
                labeled_idx = labels.index
                X_rf = df.loc[labeled_idx, SENSOR_COLUMNS].to_numpy(dtype=float)
                y_rf = labels.to_numpy()
                try:
                    X_tr, X_te, y_tr, y_te = train_test_split(
                        X_rf, y_rf, test_size=0.3, random_state=42, stratify=y_rf
                    )
                    rf = RandomForestClassifier(n_estimators=120, random_state=42)
                    rf.fit(X_tr, y_tr)
                    y_pred = rf.predict(X_te)
                    acc = float(accuracy_score(y_te, y_pred))
                    f1 = float(f1_score(y_te, y_pred, average="macro"))
                    importances = {
                        col: round(float(imp), 4)
                        for col, imp in zip(SENSOR_COLUMNS, rf.feature_importances_)
                    }
                    rf_summary = {
                        "executed": True,
                        "status": "VALIDATED",
                        "reason": f"Trained & holdout-validated on {len(labels)} labeled samples ({labels.nunique()} classes).",
                        "accuracy": round(acc, 4),
                        "f1_macro": round(f1, 4),
                        "classes": [str(c) for c in rf.classes_],
                        "feature_importances": importances,
                    }
                except Exception as exc:
                    rf_summary["reason"] = f"Random Forest validation skipped: {exc}"
            else:
                rf_summary["reason"] = (
                    f"Skipped: minority fault_label class has only {int(counts.min())} samples (requires >= 5 per class for valid stratified validation)."
                )
        else:
            rf_summary["reason"] = (
                f"Skipped: insufficient labeled fault_label data ({len(labels)} labeled rows, {labels.nunique()} unique classes; requires >= 30 rows and >= 2 classes)."
            )

    # 4. Per-row Anomaly Fusion & Abnormal Intervals
    point_anomalies: List[Dict[str, Any]] = []
    is_abnormal = np.zeros(n, dtype=bool)
    row_severities: List[str] = ["NOMINAL"] * n
    row_triggers: List[List[str]] = [[] for _ in range(n)]

    for i in range(n):
        triggers: List[str] = []
        max_sev = "NOMINAL"

        for col in SENSOR_COLUMNS:
            val = float(df[col].iloc[i])
            sev = _classify_threshold(val, thresholds.get(col, {}))
            if sev == "CRITICAL":
                max_sev = "CRITICAL"
                triggers.append(f"{col}:CRITICAL({val:.2f})")
            elif sev == "WARNING":
                if max_sev != "CRITICAL":
                    max_sev = "WARNING"
                triggers.append(f"{col}:WARNING({val:.2f})")

        if iso_flags[i] and iso_scores[i] > 0.0:
            triggers.append(f"isolation_forest(score={iso_scores[i]:.3f})")
            if max_sev == "NOMINAL":
                max_sev = "ANOMALY"

        if triggers:
            is_abnormal[i] = True
            row_severities[i] = max_sev
            row_triggers[i] = triggers
            point_anomalies.append(
                {
                    "index": i,
                    "timestamp": ts_iso[i],
                    "severity": max_sev,
                    "triggers": triggers,
                    "iso_score": float(iso_scores[i]),
                    "temperature": round(float(df["temperature"].iloc[i]), 2),
                    "vibration": round(float(df["vibration"].iloc[i]), 3),
                    "rpm": round(float(df["rpm"].iloc[i]), 1),
                    "current": round(float(df["current"].iloc[i]), 2),
                }
            )

    # Merge contiguous abnormal indices (bridge single-sample normal gaps) into abnormal intervals
    abnormal_intervals: List[Dict[str, Any]] = []
    abn_indices = np.where(is_abnormal)[0]
    if len(abn_indices) > 0:
        groups: List[List[int]] = [[int(abn_indices[0])]]
        for idx in abn_indices[1:]:
            if int(idx) - groups[-1][-1] <= 2:
                groups[-1].append(int(idx))
            else:
                groups.append([int(idx)])

        for g in groups:
            s_i, e_i = g[0], g[-1]
            sub = df.iloc[s_i : e_i + 1]
            sev_order = {"NOMINAL": 0, "ANOMALY": 1, "WARNING": 2, "CRITICAL": 3}
            max_sev = max((row_severities[k] for k in range(s_i, e_i + 1)), key=lambda s: sev_order.get(s, 0))
            trig_set = sorted({t.split("(")[0] for k in range(s_i, e_i + 1) for t in row_triggers[k]})
            dur = float((df["_ts"].iloc[e_i] - df["_ts"].iloc[s_i]).total_seconds())
            abnormal_intervals.append(
                {
                    "start_index": s_i,
                    "end_index": e_i,
                    "start_time": ts_iso[s_i],
                    "end_time": ts_iso[e_i],
                    "duration_seconds": round(dur, 1),
                    "reading_count": int(e_i - s_i + 1),
                    "severity": max_sev,
                    "triggers": trig_set,
                    "peak_temperature": round(float(sub["temperature"].max()), 2),
                    "peak_vibration": round(float(sub["vibration"].max()), 3),
                    "min_rpm": round(float(sub["rpm"].min()), 1),
                    "max_rpm": round(float(sub["rpm"].max()), 1),
                    "peak_current": round(float(sub["current"].max()), 2),
                }
            )

    # 5. Affected Components
    affected_components: List[Dict[str, Any]] = []
    for col in SENSOR_COLUMNS:
        st = sensor_stats[col]
        comp = COMPONENT_MAP[col]
        crit_cnt = st["critical_breaches"]
        warn_cnt = st["warning_breaches"]
        if crit_cnt > 0:
            comp_status = "CRITICAL"
        elif warn_cnt > 0:
            comp_status = "WARNING"
        else:
            comp_status = "NOMINAL"
        affected_components.append(
            {
                "sensor": col,
                "component_id": comp["component_id"],
                "name": comp["name"],
                "subsystem": comp["subsystem"],
                "joint": comp["joint"],
                "status": comp_status,
                "warning_count": warn_cnt,
                "critical_count": crit_cnt,
                "peak_value": st["max"] if col != "rpm" else st["max"],
                "min_value": st["min"],
                "mean_value": st["mean"],
                "unit": st["unit"],
                "trend_direction": st["trend_direction"],
            }
        )

    # 6. Health Score (0-100) & Risk Classification
    abnormal_count = int(is_abnormal.sum())
    crit_points = sum(1 for s in row_severities if s == "CRITICAL")
    warn_points = sum(1 for s in row_severities if s == "WARNING")
    iso_only_points = sum(1 for s in row_severities if s == "ANOMALY")

    crit_rate = crit_points / n
    warn_rate = warn_points / n
    iso_rate = iso_only_points / n

    # Peak severity penalty so even a short intense spike is reflected
    peak_penalty = 0.0
    for col in SENSOR_COLUMNS:
        cfg = thresholds.get(col, {})
        st = sensor_stats[col]
        if st["critical_breaches"] > 0:
            peak_penalty += 8.0
        elif st["warning_breaches"] > 0:
            peak_penalty += 3.5
        if st["trend_direction"] == "RISING" and col in ("temperature", "vibration", "current"):
            if st["critical_breaches"] > 0 or st["warning_breaches"] > 0:
                peak_penalty += 2.5

    raw_health = (
        100.0
        - min(42.0, crit_rate * 110.0)
        - min(24.0, warn_rate * 55.0)
        - min(14.0, iso_rate * 35.0)
        - min(26.0, peak_penalty)
    )
    health_score = round(float(np.clip(raw_health, 0.0, 100.0)), 1)

    if health_score >= 85.0 and crit_points == 0:
        risk_classification = "LOW"
        operating_status = "NOMINAL"
    elif health_score >= 65.0 and crit_points == 0:
        risk_classification = "MODERATE"
        operating_status = "DEGRADED"
    elif health_score >= 40.0:
        risk_classification = "HIGH"
        operating_status = "WARNING"
    else:
        risk_classification = "CRITICAL"
        operating_status = "CRITICAL"

    ml_summary = {
        "isolation_forest": {
            "executed": iso_executed,
            "anomalies_detected": int(iso_flags.sum()),
            "anomaly_rate_pct": round(100.0 * float(iso_flags.sum()) / n, 2),
            "max_anomaly_score": round(float(np.max(iso_scores)) if n > 0 else 0.0, 4),
            "features_used": list(feat_df.columns),
        },
        "random_forest": rf_summary,
        "thresholds_applied": thresholds,
    }

    # Prepare telemetry series for interactive Plotly charts (preserve all points up to 1800, or smart downsample keeping all anomalies)
    if n <= 1800:
        plot_indices = list(range(n))
    else:
        step = max(1, n // 1400)
        sampled = set(range(0, n, step))
        sampled.update(int(i) for i in abn_indices)
        sampled.add(0)
        sampled.add(n - 1)
        plot_indices = sorted(sampled)

    telemetry_series = {
        "timestamps": [ts_iso[i] for i in plot_indices],
        "temperature": [round(float(df["temperature"].iloc[i]), 2) for i in plot_indices],
        "vibration": [round(float(df["vibration"].iloc[i]), 3) for i in plot_indices],
        "rpm": [round(float(df["rpm"].iloc[i]), 1) for i in plot_indices],
        "current": [round(float(df["current"].iloc[i]), 2) for i in plot_indices],
        "load_percentage": (
            [round(float(df["load_percentage"].iloc[i]), 1) for i in plot_indices]
            if "load_percentage" in df.columns
            else None
        ),
        "severity": [row_severities[i] for i in plot_indices],
        "iso_score": [float(iso_scores[i]) for i in plot_indices],
        "is_imputed": [bool(imputed_row_mask.iloc[i]) for i in plot_indices],
        "downsampled": n > 1800,
        "original_count": n,
    }

    analysis_id = f"ANL-{datetime.now(timezone.utc).strftime('%Y%m%d%H%M%S')}-{uuid.uuid4().hex[:6].upper()}"

    return {
        "id": analysis_id,
        "source_type": source_type,
        "robot_id": robot_id,
        "filename": filename,
        "file_size_bytes": file_size_bytes,
        "created_at": utc_now_iso(),
        "total_readings": n,
        "abnormal_readings": abnormal_count,
        "health_score": health_score,
        "risk_classification": risk_classification,
        "operating_status": operating_status,
        "data_quality": data_quality,
        "sensor_stats": sensor_stats,
        "anomalies": point_anomalies[:300],  # cap stored raw list for payload agility while keeping all intervals
        "abnormal_intervals": abnormal_intervals,
        "affected_components": affected_components,
        "ml_summary": ml_summary,
        "telemetry_series": telemetry_series,
    }
