<<<<<<< HEAD
# ROBO SENTINEL // Industrial Predictive Maintenance OS

**RoboSentinel** is a full-stack AI-powered robotic maintenance intelligence platform built for industrial robot telemetry analysis, anomaly detection, real-time digital twin monitoring, grounded root-cause diagnosis, and engineering PDF reporting.

---

## Architecture

- **Frontend**: React 18, TypeScript, Tailwind CSS, Plotly.js (`plotly.js-dist-min`), Lucide Icons
- **Backend**: Python FastAPI + Uvicorn + WebSockets (`/ws/live`)
- **Data & ML**: Pandas, NumPy, Scikit-learn (`IsolationForest`, conditional `RandomForestClassifier`)
- **Database**: SQLite (`backend/data/robosentinel.db`)
- **PDF Reports**: PyMuPDF (`fitz`) vector telemetry charts + technical engineering layout
- **AI Diagnosis**: Configurable **Deterministic Engineering Engine** (offline default), **Ollama** (local LLM), or **Google Gemini** — strictly grounded on verified statistical & ML telemetry outputs

---

## Running Locally

### 1. Start the Python Backend (Port 8000)
```bash
npm run api
# or: python -m uvicorn backend.main:app --host 127.0.0.1 --port 8000 --reload
```

### 2. Start the Frontend Dev Server (Port 5173)
```bash
npm install
npm run dev
```
Open `http://localhost:5173` in your browser. Vite proxies `/api` and `/ws` directly to `http://127.0.0.1:8000`.

### 3. Production Build Check
```bash
npm run build
```

---

## Core Modules

1. **Overview Dashboard (`SYS-01`)**: Robot health score (0–100), operating status, risk classification, analysed file count, detected anomalies, interactive 6-axis Robotic Arm Digital Twin schematic, recent incidents, and activity timeline.
2. **File Intelligence (`CSV-02`)**: Drag-and-drop CSV upload (`timestamp, temperature, vibration, rpm, current`, optional `robot_id, load_percentage, fault_label`), sample CSV generator, Pandas data quality audit (missing values, duplicates, out-of-range readings), statistical & trend analysis, Isolation Forest anomaly detection, conditional Random Forest classification, interactive Plotly charts with highlighted abnormal intervals, grounded AI diagnosis, and PDF report export.
3. **Live Monitoring (`TLM-03`)**: Continuous 1Hz deterministic robot telemetry stream via WebSocket with Start/Pause/Reset controls and gradual fault injection (`bearing_failure`, `overheating`, `excessive_load`), live Plotly charts, active warnings, anomaly timeline, buffer diagnosis, and PDF export.
4. **Maintenance History (`LOG-04`)**: Persistent SQLite archive of all CSV analyses, live snapshots, and fault incidents with one-click inspection and PDF export.
5. **Reports (`RPT-05`)**: Engineering PDF report archive and download manager.
6. **Settings (`CFG-06`)**: Configure unit ID (`RB-001`), AI diagnosis engine (`deterministic`, `ollama`, `gemini`), and sensor warning/critical thresholds.
=======
# RoboSentient
Robosentient - A Tool for the Populus of future  
>>>>>>> 65b9f2040e8b8ab0ea4554dd052d2c7a2a7d5223
