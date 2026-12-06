from __future__ import annotations

import asyncio
import logging
import os
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Any, Dict, List, Optional

from fastapi import FastAPI, File, HTTPException, Query, UploadFile, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, Response
from pydantic import BaseModel

from .ai_diagnosis import generate_diagnosis, test_ai_connection
from .analyzer import TelemetryValidationError, analyze_csv_bytes, analyze_live_buffer
from .database import (
    delete_analysis,
    get_analysis,
    get_overview_summary,
    get_public_settings,
    get_raw_settings,
    get_report,
    init_db,
    list_analyses,
    list_live_incidents,
    list_reports,
    save_analysis,
    update_settings,
    utc_now_iso,
)
from .report_generator import generate_pdf_report
from .sample_data import generate_sample_telemetry_csv
from .simulator import simulator

logger = logging.getLogger("robosentinel")
MAX_CSV_BYTES = 25 * 1024 * 1024


class ConnectionManager:
    def __init__(self) -> None:
        self.active: List[WebSocket] = []

    async def connect(self, ws: WebSocket) -> None:
        await ws.accept()
        self.active.append(ws)

    def disconnect(self, ws: WebSocket) -> None:
        if ws in self.active:
            self.active.remove(ws)

    async def broadcast(self, payload: Dict[str, Any]) -> None:
        stale: List[WebSocket] = []
        for ws in list(self.active):
            try:
                await ws.send_json(payload)
            except Exception:
                stale.append(ws)
        for ws in stale:
            self.disconnect(ws)


ws_manager = ConnectionManager()


async def _simulation_loop() -> None:
    while True:
        await asyncio.sleep(1.0)
        if simulator.running:
            try:
                state = simulator.step()
                await ws_manager.broadcast(state)
            except asyncio.CancelledError:
                raise
            except Exception:
                logger.exception("Simulation tick failed")


@asynccontextmanager
async def lifespan(_app: FastAPI):
    init_db()
    task = asyncio.create_task(_simulation_loop())
    try:
        yield
    finally:
        task.cancel()
        try:
            await task
        except asyncio.CancelledError:
            pass


app = FastAPI(title="RoboSentinel API", version="2.4.0", lifespan=lifespan)

_default_origins = [
    "https://robo-sentient.vercel.app",
    "http://localhost:5173",
    "http://127.0.0.1:5173",
]
_allowed_origins = [
    origin.strip().rstrip("/")
    for origin in os.getenv("ALLOWED_ORIGINS", ",".join(_default_origins)).split(",")
    if origin.strip()
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=_allowed_origins,
    allow_credentials=False,
    allow_methods=["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allow_headers=["Content-Type", "Authorization"],
)


class LiveControlRequest(BaseModel):
    action: str
    fault_type: Optional[str] = None


class ReportGenerateRequest(BaseModel):
    analysis_id: Optional[str] = None
    source: str = "analysis"


class SettingsUpdateRequest(BaseModel):
    robot_id: Optional[str] = None
    ai_provider: Optional[str] = None
    ollama_url: Optional[str] = None
    ollama_model: Optional[str] = None
    gemini_model: Optional[str] = None
    gemini_api_key: Optional[str] = None
    clear_gemini_key: Optional[bool] = False
    thresholds: Optional[Dict[str, Any]] = None


@app.get("/")
def root() -> Dict[str, str]:
    return {
        "service": "RoboSentinel API",
        "status": "online",
        "docs": "/docs",
        "health": "/api/health",
    }


@app.get("/api/health")
def health_check() -> Dict[str, Any]:
    return {
        "status": "ONLINE",
        "system": "RoboSentinel Predictive Maintenance Console",
        "timestamp": utc_now_iso(),
        "live_running": simulator.running,
    }


@app.get("/api/overview")
def api_overview() -> Dict[str, Any]:
    summary = get_overview_summary()
    live = simulator.get_state()
    summary["live_state"] = {
        "robot_id": live["robot_id"],
        "running": live["running"],
        "machine_status": live["machine_status"],
        "health_score": live["health_score"],
        "scenario_label": live["scenario_label"],
        "latest": live["latest"],
        "active_warnings": live["active_warnings"],
    }
    return summary


@app.get("/api/sample-csv")
def api_sample_csv() -> Response:
    settings = get_raw_settings()
    robot_id = settings.get("robot_id", "RB-001")
    csv_text = generate_sample_telemetry_csv(robot_id=robot_id)
    return Response(
        content=csv_text,
        media_type="text/csv",
        headers={"Content-Disposition": f'attachment; filename="{robot_id}-sample-telemetry.csv"'},
    )


@app.post("/api/analyze/csv")
async def api_analyze_csv(file: UploadFile = File(...)) -> Dict[str, Any]:
    filename = Path(file.filename or "telemetry.csv").name
    if not filename.lower().endswith(".csv"):
        raise HTTPException(
            status_code=400,
            detail="Invalid file extension. Only .csv telemetry files are accepted.",
        )

    raw = await file.read(MAX_CSV_BYTES + 1)
    if len(raw) > MAX_CSV_BYTES:
        raise HTTPException(
            status_code=413,
            detail="Uploaded CSV exceeds maximum allowed size of 25 MB.",
        )

    try:
        analysis = await asyncio.to_thread(analyze_csv_bytes, raw_bytes=raw, filename=filename)
    except TelemetryValidationError as exc:
        raise HTTPException(status_code=422, detail={"message": exc.message, **exc.details}) from exc

    diagnosis = await asyncio.to_thread(generate_diagnosis, analysis)
    analysis["ai_diagnosis"] = diagnosis
    await asyncio.to_thread(save_analysis, analysis)
    return analysis


@app.get("/api/analyses")
def api_list_analyses(
    limit: int = Query(default=50, ge=1, le=500),
    source_type: Optional[str] = None,
) -> Dict[str, Any]:
    return {"items": list_analyses(limit=limit, source_type=source_type)}


@app.get("/api/analyses/{analysis_id}")
def api_get_analysis(analysis_id: str) -> Dict[str, Any]:
    item = get_analysis(analysis_id)
    if not item:
        raise HTTPException(status_code=404, detail="Analysis record not found.")
    return item


@app.delete("/api/analyses/{analysis_id}")
def api_delete_analysis(analysis_id: str) -> Dict[str, Any]:
    ok = delete_analysis(analysis_id)
    if not ok:
        raise HTTPException(status_code=404, detail="Analysis record not found.")
    return {"deleted": True, "id": analysis_id}


@app.get("/api/live/state")
def api_live_state() -> Dict[str, Any]:
    return simulator.get_state()


@app.post("/api/live/control")
async def api_live_control(req: LiveControlRequest) -> Dict[str, Any]:
    if req.action not in ("start", "pause", "reset", "fault"):
        raise HTTPException(status_code=400, detail="Unsupported simulation control action.")
    state = simulator.control(action=req.action, fault_type=req.fault_type)
    await ws_manager.broadcast(state)
    return state


@app.post("/api/live/tick")
async def api_live_tick() -> Dict[str, Any]:
    state = simulator.step()
    await ws_manager.broadcast(state)
    return state


@app.post("/api/live/analyze")
def api_live_analyze() -> Dict[str, Any]:
    state = simulator.get_state()
    points = simulator.get_buffer_points()
    analysis = analyze_live_buffer(
        points=points,
        robot_id=state["robot_id"],
        scenario=state["scenario_label"],
    )
    diagnosis = generate_diagnosis(analysis)
    analysis["ai_diagnosis"] = diagnosis
    save_analysis(analysis)
    return analysis


@app.websocket("/ws/live")
async def ws_live(websocket: WebSocket) -> None:
    await ws_manager.connect(websocket)
    try:
        await websocket.send_json(simulator.get_state())
        while True:
            await websocket.receive_text()
    except WebSocketDisconnect:
        ws_manager.disconnect(websocket)
    except Exception:
        ws_manager.disconnect(websocket)


@app.post("/api/reports/generate")
def api_generate_report(req: ReportGenerateRequest) -> Dict[str, Any]:
    if req.source == "live":
        state = simulator.get_state()
        points = simulator.get_buffer_points()
        analysis = analyze_live_buffer(
            points=points,
            robot_id=state["robot_id"],
            scenario=state["scenario_label"],
        )
        analysis["ai_diagnosis"] = generate_diagnosis(analysis)
        save_analysis(analysis)
    else:
        if not req.analysis_id:
            raise HTTPException(
                status_code=400,
                detail="analysis_id is required when source='analysis'.",
            )
        analysis = get_analysis(req.analysis_id)
        if not analysis:
            raise HTTPException(status_code=404, detail="Analysis record not found.")

    report_meta = generate_pdf_report(analysis)
    return {
        "report": report_meta,
        "download_url": f"/api/reports/{report_meta['id']}/download",
    }


@app.get("/api/reports")
def api_list_reports() -> Dict[str, Any]:
    return {"items": list_reports()}


@app.get("/api/reports/{report_id}/download")
def api_download_report(report_id: str) -> FileResponse:
    report = get_report(report_id)
    if not report:
        raise HTTPException(status_code=404, detail="Report not found.")
    path = Path(report["file_path"])
    if not path.exists():
        raise HTTPException(status_code=404, detail="Report PDF file is missing on disk.")
    return FileResponse(
        path=str(path),
        media_type="application/pdf",
        filename=report["filename"],
    )


@app.get("/api/incidents")
def api_list_incidents() -> Dict[str, Any]:
    return {"items": list_live_incidents()}


@app.get("/api/settings")
def api_get_settings() -> Dict[str, Any]:
    return get_public_settings()


@app.put("/api/settings")
def api_update_settings(req: SettingsUpdateRequest) -> Dict[str, Any]:
    return update_settings(req.model_dump())


@app.post("/api/settings/test-ai")
def api_test_ai() -> Dict[str, Any]:
    return test_ai_connection()