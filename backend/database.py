from __future__ import annotations

import copy
import json
import os
import sqlite3
import threading
from contextlib import contextmanager
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional

DATA_DIR = Path(
    os.getenv("ROBOSENTINEL_DATA_DIR", str(Path(__file__).resolve().parent / "data"))
).expanduser()
REPORTS_DIR = DATA_DIR / "reports"
DB_PATH = DATA_DIR / "robosentinel.db"

DEFAULT_THRESHOLDS: Dict[str, Dict[str, Any]] = {
    "temperature": {
        "label": "Motor Temperature",
        "unit": "°C",
        "warn_high": 75.0,
        "crit_high": 88.0,
        "warn_low": 15.0,
        "crit_low": 5.0,
        "nominal_min": 40.0,
        "nominal_max": 68.0,
    },
    "vibration": {
        "label": "Vibration",
        "unit": "mm/s",
        "warn_high": 4.0,
        "crit_high": 6.5,
        "warn_low": 0.0,
        "crit_low": 0.0,
        "nominal_min": 0.6,
        "nominal_max": 2.8,
    },
    "rpm": {
        "label": "Spindle / Joint RPM",
        "unit": "RPM",
        "warn_high": 1800.0,
        "crit_high": 2050.0,
        "warn_low": 900.0,
        "crit_low": 600.0,
        "nominal_min": 1150.0,
        "nominal_max": 1650.0,
    },
    "current": {
        "label": "Motor Current",
        "unit": "A",
        "warn_high": 20.0,
        "crit_high": 26.0,
        "warn_low": 1.0,
        "crit_low": 0.2,
        "nominal_min": 8.0,
        "nominal_max": 16.5,
    },
}


def utc_now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def ensure_dirs() -> None:
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    REPORTS_DIR.mkdir(parents=True, exist_ok=True)


_DB_INITIALIZED = False
_INIT_LOCK = threading.Lock()


@contextmanager
def get_conn(auto_init: bool = True):
    global _DB_INITIALIZED
    if auto_init and not _DB_INITIALIZED:
        init_db()
    ensure_dirs()
    conn = sqlite3.connect(str(DB_PATH), timeout=15.0, check_same_thread=False)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA journal_mode=WAL")
    conn.execute("PRAGMA busy_timeout=15000")
    try:
        yield conn
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def init_db() -> None:
    global _DB_INITIALIZED
    with _INIT_LOCK:
        if _DB_INITIALIZED:
            return
        ensure_dirs()
        with get_conn(auto_init=False) as conn:
            cur = conn.cursor()
            cur.execute(
                """
                CREATE TABLE IF NOT EXISTS analyses (
                    id TEXT PRIMARY KEY,
                    source_type TEXT NOT NULL,
                    robot_id TEXT NOT NULL,
                    filename TEXT,
                    file_size_bytes INTEGER DEFAULT 0,
                    created_at TEXT NOT NULL,
                    total_readings INTEGER NOT NULL,
                    abnormal_readings INTEGER NOT NULL,
                    health_score REAL NOT NULL,
                    risk_classification TEXT NOT NULL,
                    operating_status TEXT NOT NULL,
                    data_quality_json TEXT NOT NULL,
                    sensor_stats_json TEXT NOT NULL,
                    anomalies_json TEXT NOT NULL,
                    abnormal_intervals_json TEXT NOT NULL,
                    affected_components_json TEXT NOT NULL,
                    ml_summary_json TEXT NOT NULL,
                    ai_diagnosis_json TEXT NOT NULL,
                    telemetry_series_json TEXT NOT NULL
                )
                """
            )
            cur.execute(
                """
                CREATE TABLE IF NOT EXISTS live_incidents (
                    id TEXT PRIMARY KEY,
                    robot_id TEXT NOT NULL,
                    scenario TEXT NOT NULL,
                    severity TEXT NOT NULL,
                    start_time TEXT NOT NULL,
                    end_time TEXT,
                    min_health_score REAL NOT NULL,
                    peak_metrics_json TEXT NOT NULL,
                    summary TEXT NOT NULL,
                    created_at TEXT NOT NULL
                )
                """
            )
            cur.execute(
                """
                CREATE TABLE IF NOT EXISTS reports (
                    id TEXT PRIMARY KEY,
                    analysis_id TEXT,
                    source_type TEXT NOT NULL,
                    robot_id TEXT NOT NULL,
                    title TEXT NOT NULL,
                    health_score REAL NOT NULL,
                    risk_classification TEXT NOT NULL,
                    filename TEXT NOT NULL,
                    file_path TEXT NOT NULL,
                    created_at TEXT NOT NULL
                )
                """
            )
            cur.execute(
                """
                CREATE TABLE IF NOT EXISTS settings (
                    key TEXT PRIMARY KEY,
                    value TEXT NOT NULL,
                    updated_at TEXT NOT NULL
                )
                """
            )

            defaults = {
                "robot_id": "RB-001",
                "ai_provider": "deterministic",
                "ollama_url": os.getenv("OLLAMA_BASE_URL", "http://localhost:11434"),
                "ollama_model": os.getenv("OLLAMA_MODEL", "llama3.1"),
                "gemini_model": os.getenv("GEMINI_MODEL", "gemini-2.0-flash"),
                "gemini_api_key": "",
                "thresholds": json.dumps(DEFAULT_THRESHOLDS),
            }
            now = utc_now_iso()
            for k, v in defaults.items():
                cur.execute(
                    "INSERT OR IGNORE INTO settings (key, value, updated_at) VALUES (?, ?, ?)",
                    (k, v, now),
                )
        _DB_INITIALIZED = True


def get_raw_settings() -> Dict[str, Any]:
    with get_conn() as conn:
        rows = conn.execute("SELECT key, value FROM settings").fetchall()
    data = {row["key"]: row["value"] for row in rows}
    thresholds = copy.deepcopy(DEFAULT_THRESHOLDS)
    if "thresholds" in data:
        try:
            thresholds = json.loads(data["thresholds"])
        except json.JSONDecodeError:
            thresholds = copy.deepcopy(DEFAULT_THRESHOLDS)

    env_gemini_key = os.getenv("GEMINI_API_KEY", "").strip()
    stored_gemini_key = data.get("gemini_api_key", "").strip()
    effective_gemini_key = stored_gemini_key or env_gemini_key

    return {
        "robot_id": data.get("robot_id", "RB-001"),
        "ai_provider": data.get("ai_provider", "deterministic"),
        "ollama_url": data.get("ollama_url", "http://localhost:11434"),
        "ollama_model": data.get("ollama_model", "llama3.1"),
        "gemini_model": data.get("gemini_model", "gemini-2.0-flash"),
        "gemini_api_key": effective_gemini_key,
        "gemini_key_source": "settings" if stored_gemini_key else ("env" if env_gemini_key else "none"),
        "thresholds": thresholds,
    }


def get_public_settings() -> Dict[str, Any]:
    raw = get_raw_settings()
    return {
        "robot_id": raw["robot_id"],
        "ai_provider": raw["ai_provider"],
        "ollama_url": raw["ollama_url"],
        "ollama_model": raw["ollama_model"],
        "gemini_model": raw["gemini_model"],
        "gemini_key_configured": bool(raw["gemini_api_key"]),
        "gemini_key_source": raw["gemini_key_source"],
        "thresholds": raw["thresholds"],
    }


def update_settings(payload: Dict[str, Any]) -> Dict[str, Any]:
    now = utc_now_iso()
    allowed_scalar = {"robot_id", "ai_provider", "ollama_url", "ollama_model", "gemini_model"}
    with get_conn() as conn:
        for k in allowed_scalar:
            if k in payload and payload[k] is not None:
                conn.execute(
                    "INSERT INTO settings (key, value, updated_at) VALUES (?, ?, ?) "
                    "ON CONFLICT(key) DO UPDATE SET value=excluded.value, updated_at=excluded.updated_at",
                    (k, str(payload[k]).strip(), now),
                )
        if "gemini_api_key" in payload and payload["gemini_api_key"] is not None:
            key_val = str(payload["gemini_api_key"]).strip()
            if key_val or payload.get("clear_gemini_key"):
                conn.execute(
                    "INSERT INTO settings (key, value, updated_at) VALUES (?, ?, ?) "
                    "ON CONFLICT(key) DO UPDATE SET value=excluded.value, updated_at=excluded.updated_at",
                    ("gemini_api_key", key_val, now),
                )
        if "thresholds" in payload and isinstance(payload["thresholds"], dict):
            row = conn.execute("SELECT value FROM settings WHERE key = 'thresholds'").fetchone()
            try:
                current = json.loads(row["value"]) if row else copy.deepcopy(DEFAULT_THRESHOLDS)
            except json.JSONDecodeError:
                current = copy.deepcopy(DEFAULT_THRESHOLDS)

            for sensor, cfg in payload["thresholds"].items():
                if sensor in current and isinstance(cfg, dict):
                    merged = dict(current[sensor])
                    for field in ("warn_high", "crit_high", "warn_low", "crit_low"):
                        if field in cfg and cfg[field] is not None:
                            merged[field] = float(cfg[field])
                    current[sensor] = merged
            conn.execute(
                "INSERT INTO settings (key, value, updated_at) VALUES (?, ?, ?) "
                "ON CONFLICT(key) DO UPDATE SET value=excluded.value, updated_at=excluded.updated_at",
                ("thresholds", json.dumps(current), now),
            )
    return get_public_settings()


def save_analysis(record: Dict[str, Any]) -> None:
    with get_conn() as conn:
        conn.execute(
            """
            INSERT INTO analyses (
                id, source_type, robot_id, filename, file_size_bytes, created_at,
                total_readings, abnormal_readings, health_score, risk_classification,
                operating_status, data_quality_json, sensor_stats_json, anomalies_json,
                abnormal_intervals_json, affected_components_json, ml_summary_json,
                ai_diagnosis_json, telemetry_series_json
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                record["id"],
                record["source_type"],
                record["robot_id"],
                record.get("filename"),
                int(record.get("file_size_bytes", 0)),
                record["created_at"],
                int(record["total_readings"]),
                int(record["abnormal_readings"]),
                float(record["health_score"]),
                record["risk_classification"],
                record["operating_status"],
                json.dumps(record["data_quality"]),
                json.dumps(record["sensor_stats"]),
                json.dumps(record["anomalies"]),
                json.dumps(record["abnormal_intervals"]),
                json.dumps(record["affected_components"]),
                json.dumps(record["ml_summary"]),
                json.dumps(record["ai_diagnosis"]),
                json.dumps(record["telemetry_series"]),
            ),
        )


def _deserialize_analysis_row(row: sqlite3.Row, include_series: bool = True) -> Dict[str, Any]:
    item: Dict[str, Any] = {
        "id": row["id"],
        "source_type": row["source_type"],
        "robot_id": row["robot_id"],
        "filename": row["filename"],
        "file_size_bytes": row["file_size_bytes"],
        "created_at": row["created_at"],
        "total_readings": row["total_readings"],
        "abnormal_readings": row["abnormal_readings"],
        "health_score": row["health_score"],
        "risk_classification": row["risk_classification"],
        "operating_status": row["operating_status"],
        "data_quality": json.loads(row["data_quality_json"]),
        "sensor_stats": json.loads(row["sensor_stats_json"]),
        "anomalies": json.loads(row["anomalies_json"]),
        "abnormal_intervals": json.loads(row["abnormal_intervals_json"]),
        "affected_components": json.loads(row["affected_components_json"]),
        "ml_summary": json.loads(row["ml_summary_json"]),
        "ai_diagnosis": json.loads(row["ai_diagnosis_json"]),
    }
    if include_series:
        item["telemetry_series"] = json.loads(row["telemetry_series_json"])
    return item


def list_analyses(limit: int = 50, source_type: Optional[str] = None) -> List[Dict[str, Any]]:
    with get_conn() as conn:
        if source_type:
            rows = conn.execute(
                "SELECT * FROM analyses WHERE source_type = ? ORDER BY created_at DESC LIMIT ?",
                (source_type, limit),
            ).fetchall()
        else:
            rows = conn.execute(
                "SELECT * FROM analyses ORDER BY created_at DESC LIMIT ?",
                (limit,),
            ).fetchall()
    return [_deserialize_analysis_row(r, include_series=False) for r in rows]


def get_analysis(analysis_id: str) -> Optional[Dict[str, Any]]:
    with get_conn() as conn:
        row = conn.execute("SELECT * FROM analyses WHERE id = ?", (analysis_id,)).fetchone()
    if not row:
        return None
    return _deserialize_analysis_row(row, include_series=True)


def delete_analysis(analysis_id: str) -> bool:
    with get_conn() as conn:
        cur = conn.execute("DELETE FROM analyses WHERE id = ?", (analysis_id,))
        return cur.rowcount > 0


def save_live_incident(incident: Dict[str, Any]) -> None:
    with get_conn() as conn:
        conn.execute(
            """
            INSERT INTO live_incidents (
                id, robot_id, scenario, severity, start_time, end_time,
                min_health_score, peak_metrics_json, summary, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(id) DO UPDATE SET
                severity=excluded.severity,
                end_time=excluded.end_time,
                min_health_score=excluded.min_health_score,
                peak_metrics_json=excluded.peak_metrics_json,
                summary=excluded.summary
            """,
            (
                incident["id"],
                incident["robot_id"],
                incident["scenario"],
                incident["severity"],
                incident["start_time"],
                incident.get("end_time"),
                float(incident["min_health_score"]),
                json.dumps(incident["peak_metrics"]),
                incident["summary"],
                incident["created_at"],
            ),
        )


def list_live_incidents(limit: int = 50) -> List[Dict[str, Any]]:
    with get_conn() as conn:
        rows = conn.execute(
            "SELECT * FROM live_incidents ORDER BY created_at DESC LIMIT ?",
            (limit,),
        ).fetchall()
    return [
        {
            "id": r["id"],
            "robot_id": r["robot_id"],
            "scenario": r["scenario"],
            "severity": r["severity"],
            "start_time": r["start_time"],
            "end_time": r["end_time"],
            "min_health_score": r["min_health_score"],
            "peak_metrics": json.loads(r["peak_metrics_json"]),
            "summary": r["summary"],
            "created_at": r["created_at"],
        }
        for r in rows
    ]


def save_report(report: Dict[str, Any]) -> None:
    with get_conn() as conn:
        conn.execute(
            """
            INSERT INTO reports (
                id, analysis_id, source_type, robot_id, title, health_score,
                risk_classification, filename, file_path, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                report["id"],
                report.get("analysis_id"),
                report["source_type"],
                report["robot_id"],
                report["title"],
                float(report["health_score"]),
                report["risk_classification"],
                report["filename"],
                report["file_path"],
                report["created_at"],
            ),
        )


def list_reports(limit: int = 100) -> List[Dict[str, Any]]:
    with get_conn() as conn:
        rows = conn.execute(
            "SELECT * FROM reports ORDER BY created_at DESC LIMIT ?",
            (limit,),
        ).fetchall()
    return [dict(r) for r in rows]


def get_report(report_id: str) -> Optional[Dict[str, Any]]:
    with get_conn() as conn:
        row = conn.execute("SELECT * FROM reports WHERE id = ?", (report_id,)).fetchone()
    return dict(row) if row else None


def get_overview_summary() -> Dict[str, Any]:
    with get_conn() as conn:
        total_files = conn.execute(
            "SELECT COUNT(*) AS cnt FROM analyses WHERE source_type = 'csv'"
        ).fetchone()["cnt"]
        total_analyses = conn.execute("SELECT COUNT(*) AS cnt FROM analyses").fetchone()["cnt"]
        total_csv_anomalies = conn.execute(
            "SELECT COALESCE(SUM(abnormal_readings), 0) AS s FROM analyses"
        ).fetchone()["s"]
        total_incidents = conn.execute("SELECT COUNT(*) AS cnt FROM live_incidents").fetchone()["cnt"]
        total_reports = conn.execute("SELECT COUNT(*) AS cnt FROM reports").fetchone()["cnt"]
        latest_analysis_row = conn.execute(
            "SELECT * FROM analyses ORDER BY created_at DESC LIMIT 1"
        ).fetchone()

    latest_analysis = (
        _deserialize_analysis_row(latest_analysis_row, include_series=False)
        if latest_analysis_row
        else None
    )
    recent_incidents = list_live_incidents(limit=8)
    recent_analyses = list_analyses(limit=8)
    recent_reports = list_reports(limit=6)

    timeline: List[Dict[str, Any]] = []
    for a in recent_analyses:
        timeline.append(
            {
                "id": a["id"],
                "kind": "analysis",
                "title": f"{'CSV Telemetry' if a['source_type'] == 'csv' else 'Live Snapshot'}: {a.get('filename') or a['robot_id']}",
                "detail": f"Health {a['health_score']:.1f}/100 • {a['abnormal_readings']} anomalies • {a['risk_classification']} risk",
                "severity": a["risk_classification"],
                "timestamp": a["created_at"],
            }
        )
    for inc in recent_incidents:
        timeline.append(
            {
                "id": inc["id"],
                "kind": "incident",
                "title": f"Live Fault Incident: {inc['scenario']}",
                "detail": inc["summary"],
                "severity": inc["severity"],
                "timestamp": inc["created_at"],
            }
        )
    for rpt in recent_reports:
        timeline.append(
            {
                "id": rpt["id"],
                "kind": "report",
                "title": f"PDF Report Generated: {rpt['filename']}",
                "detail": f"{rpt['robot_id']} • Health {rpt['health_score']:.1f}/100 ({rpt['risk_classification']})",
                "severity": rpt["risk_classification"],
                "timestamp": rpt["created_at"],
            }
        )
    timeline.sort(key=lambda x: x["timestamp"], reverse=True)

    return {
        "total_analyzed_files": int(total_files),
        "total_analyses": int(total_analyses),
        "total_detected_anomalies": int(total_csv_anomalies) + int(total_incidents),
        "total_live_incidents": int(total_incidents),
        "total_reports": int(total_reports),
        "latest_analysis": latest_analysis,
        "recent_incidents": recent_incidents,
        "recent_timeline": timeline[:12],
    }