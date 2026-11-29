# 🤖 ROBO SENTINEL (RoboSentient)
### *AI-Powered Industrial Robotic Maintenance Intelligence & Digital Twin Platform*

[![FastAPI](https://img.shields.io/badge/Backend-FastAPI-009688.svg?style=flat-square&logo=fastapi)](https://fastapi.tiangolo.com)
[![React](https://img.shields.io/badge/Frontend-React_18_%2B_Vite-61DAFB.svg?style=flat-square&logo=react)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/Language-TypeScript-3178C6.svg?style=flat-square&logo=typescript)](https://www.typescriptlang.org/)
[![Scikit-Learn](https://img.shields.io/badge/ML-Scikit--Learn-F7931E.svg?style=flat-square&logo=scikit-learn)](https://scikit-learn.org/)
[![Plotly](https://img.shields.io/badge/Charts-Plotly.js-3F4F75.svg?style=flat-square&logo=plotly)](https://plotly.com/javascript/)
[![License](https://img.shields.io/badge/License-MIT-blue.svg?style=flat-square)](LICENSE)

---

## 📌 What is RoboSentinel?

**RoboSentinel** is a full-stack, enterprise-grade predictive maintenance operating system built for industrial robotic manipulators (e.g., 6-axis articulated assembly robots). 

Instead of waiting for catastrophic mechanical failures on the manufacturing floor, RoboSentinel continuously analyzes multi-sensor telemetry to:
1. **Detect early micro-anomalies** in bearings, motor windings, and gearboxes using unsupervised machine learning.
2. **Visualize kinematics in real-time** on an interactive, health-aware **6-Axis Digital Twin**.
3. **Simulate deterministic failure scenarios** (bearing race wear, thermal runaway, and payload over-torque).
4. **Generate grounded AI diagnostic root-cause reports** without hallucination or invented metrics.
5. **Compile multi-page engineering PDF reports** with vector waveforms and statistical audits for shop-floor technicians.

---

## 🔬 Core Capabilities & What It Does

| Capability | Technical Mechanism | Benefit |
| :--- | :--- | :--- |
| **Interactive Digital Twin** | SVG coordinate schematic dynamically linked to J1–J6 kinematic joints and live sensors. | Instant visual isolation of failing joints (`J1 Bearing`, `J2 Servo`, `J3 Gearbox`, `J5 Wrist`). |
| **File Intelligence (CSV)** | Automated Pandas audit pipeline checking headers, duplicate timestamps, missing values, and physical sensor bounds. | Eliminates silent data corruption and validates large industrial datasets up to 25 MB. |
| **Predictive ML Detection** | Scikit-Learn **Isolation Forest** multivariate anomaly detection + conditional **Random Forest** validation. | Uncovers subtle multi-channel drift that simple threshold alarms miss. |
| **Interactive Telemetry Waveforms** | High-performance Plotly.js charts with highlighted abnormal time windows and warning/critical thresholds. | Deep visual inspection into motor temperature, vibration RMS, RPM, and phase current. |
| **Grounded AI Diagnosis** | Tri-mode diagnostic engine: **Offline Deterministic Engineering Rules**, **Local Ollama LLM**, or **Google Gemini**. | Delivers root causes, physical mechanisms, and corrective actions strictly grounded on verified data. |
| **Real-Time Live Simulation** | 1Hz deterministic WebSocket stream (`/ws/live`) with dynamic fault injection (`Bearing Failure`, `Overheating`, `Excessive Load`). | Testable, repeatable, and interactive demonstration environment without needing physical robot hardware. |
| **Engineering PDF Export** | PyMuPDF (`fitz`) engine compiling multi-page vector reports with charts, KPIs, and inspection checklists. | Ready-to-file formal compliance and maintenance work orders. |
| **Persistent SQLite Archive** | Full persistence for uploaded runs, live incident logs, and customized sensor thresholds. | Complete historical traceability of machine health degradation over time. |

---

## 🏗️ Architecture & Tech Stack

```
ROBO SENTINEL
├── Frontend (React 18 + TypeScript + Vite)
│   ├── Dark Industrial Blueprint UI (#090D12, #00D9FF, #39FF88, #FFB020, #FF4545)
│   ├── Plotly.js for interactive telemetry waveforms & abnormal region shading
│   ├── SVG-based 6-Axis Robotic Arm Digital Twin with joint-level telemetry binding
│   └── WebSocket client for live 1Hz telemetry streaming
│
├── Backend (Python 3.10+ & FastAPI)
│   ├── Data Pipeline: Pandas & NumPy data validation & statistical trend analysis
│   ├── Machine Learning: Scikit-Learn IsolationForest & conditional RandomForest
│   ├── AI Engine: Grounded deterministic rule engine, Ollama local LLM, or Google Gemini
│   ├── PDF Generator: PyMuPDF (Fitz) generating formal multi-page engineering reports
│   └── Database: SQLite (analyses, live incidents, generated reports, thresholds)
```

---

## 🚀 How to Run the Project

### Prerequisites
Make sure you have installed on your computer:
- **Node.js** (v18.0 or higher) → [Download Node.js](https://nodejs.org/)
- **Python** (v3.10 or higher) → [Download Python](https://www.python.org/)
- **Git** → [Download Git](https://git-scm.com/)

---

### Step 1: Clone the Repository

```bash
git clone https://github.com/Darknight3007/RoboSentient.git
cd RoboSentient
```

---

### Step 2: Set Up & Start the Python Backend

Open a terminal in the project directory:

```bash
# 1. (Optional but recommended) Create a virtual environment
python -m venv venv

# Windows activate:
venv\Scripts\activate
# macOS/Linux activate:
source venv/bin/activate

# 2. Install Python dependencies
pip install -r requirements.txt

# 3. Start the FastAPI backend server
python -m uvicorn backend.main:app --host 127.0.0.1 --port 8000 --reload
```
*The backend API is now live at `http://127.0.0.1:8000`. You can inspect the interactive Swagger docs at `http://127.0.0.1:8000/docs`.*

---

### Step 3: Set Up & Start the React Frontend

Open a **second terminal** in the project directory:

```bash
# 1. Install frontend packages
npm install

# 2. Start the development server
npm run dev
```

Open your browser and navigate to:
```
http://localhost:5173
```
*(Vite is pre-configured to automatically proxy `/api` and `/ws` requests to `http://127.0.0.1:8000`)*.

---

### Alternative: Single-command Scripts via `package.json`

Once packages are installed, you can use these shortcuts:
- **`npm run api`** — Starts the Python FastAPI server on port 8000
- **`npm run dev`** — Starts the Vite frontend on port 5173
- **`npm run build`** — Compiles TypeScript and builds production bundles

---

## ☁️ Production Deployment (Vercel + Render)

The frontend and API are separate deployments. The Vite development proxy only works locally, so the deployed frontend must be told where the FastAPI service lives.

### Vercel (frontend)

1. Import this repository into Vercel and keep the project root as the repository root.
2. Use `npm run build` as the build command and `dist` as the output directory.
3. Add the environment variable `VITE_API_URL` with the public HTTPS origin of your Render API service, for example `https://your-service-name.onrender.com` (do not add `/api`).
4. Redeploy after saving the environment variable.

### Render (backend)

1. Create a Python web service for this repository.
2. Use `pip install -r requirements.txt` as the build command.
3. Use `uvicorn backend.main:app --host 0.0.0.0 --port $PORT` as the start command.
4. If you use Gemini, add `GEMINI_API_KEY` as a Render secret environment variable.
5. For persistent analysis history and generated PDFs across deploys/restarts, attach a Render persistent disk mounted at `/var/data` and set `ROBOSENTINEL_DATA_DIR=/var/data/robosentinel`. The app stores its SQLite database and generated PDFs in that directory. Without a persistent disk, ephemeral service storage can be lost on redeploy.

The backend currently allows cross-origin requests without browser credentials. If you later add cookie-based authentication, replace the wildcard CORS policy with an explicit allowlist of your Vercel origins.

### Local development

Leave `VITE_API_URL` unset locally. Vite will continue proxying `/api` and `/ws` to `http://127.0.0.1:8000`.

## 🖥️ Application Tour & Module Guide

### 1. Overview Dashboard (`SYS-01`)
- **Robot Health Score (0–100)**: Composite health metric weighted by critical threshold breaches, warning duration, and multi-sensor trends.
- **6-Axis Digital Twin**: Visual representation of the robot arm showing real-time temperature, vibration, RPM, and electrical load on joints `J1`, `J2`, `J3`, and `J5`.
- **System Telemetry Bar**: Shows unit ID (`RB-001`), connection status, live UTC time, and active notifications.
- **Recent Incidents & Activity Feed**: Timeline of past anomaly occurrences and generated reports.

### 2. File Intelligence (`CSV-02`)
- **Drag-and-Drop Ingestion**: Drop any industrial CSV sensor file.
- **Download Sample CSV**: Click the button to get a pre-generated, realistic telemetry file containing both nominal operation and degradation episodes.
- **Data Quality Summary**: Audits raw rows, duplicate timestamps, missing values, and physical sensor range violations.
- **Interactive Plotly Visualizations**: Pan, zoom, and inspect Temperature, Vibration, RPM, and Current with shaded anomaly intervals.
- **AI Diagnosis Brief**: Physical root-cause analysis, observed evidence, confidence assessment, and corrective actions.
- **PDF Report Generation**: Instant one-click download of a multi-page PDF engineering report.

### 3. Live Monitoring (`TLM-03`)
- **Continuous 1Hz Telemetry**: Streams data over WebSocket with Start, Pause, and Reset controls.
- **Fault Injection Scenarios**:
  - `Simulate bearing failure`: Generates progressive harmonic vibration and friction heating.
  - `Simulate motor overheating`: Simulates cooling airflow blockage and thermal stator derating.
  - `Simulate excessive motor load`: Simulates high torque resistance, RPM sag, and current spikes.
- **Real-Time Live Plots**: Updating Plotly charts with configurable warning/critical limit lines.
- **Live Session Diagnostics**: Trigger AI diagnosis and export PDF reports directly from the live buffer.

### 4. Maintenance History (`LOG-04`)
- Persistent SQLite table recording all past CSV analyses, live snapshot records, and fault incidents.
- Filter by source (`CSV` vs `Live`) and re-open any past analysis into the visual inspector with full fidelity.

### 5. PDF Reports Archive (`RPT-05`)
- Central repository of all generated PDF engineering documents.
- Includes timestamp, robot ID, health score, risk classification, and direct download links.

### 6. System Settings (`CFG-06`)
- **Robot Identifier**: Change target unit ID (e.g., `RB-001`, `KUKA-KR60`, `FANUC-M20`).
- **AI Diagnosis Engine Selection**:
  - `Deterministic Engineering Rules`: Offline, high-speed, zero-cost rules engine (default).
  - `Ollama`: Connect to local open-source LLMs (e.g. `llama3.1`, `mistral`).
  - `Google Gemini`: Connect via Gemini API (API keys stored securely on the server side).
- **Custom Sensor Thresholds**: Tune warning/critical boundaries for Temperature, Vibration, RPM, and Current.

---

## 📊 CSV Telemetry Format Specification

When uploading custom robot telemetry files in the **File Intelligence** module, format your CSV as follows:

```csv
timestamp,temperature,vibration,rpm,current,robot_id,load_percentage,fault_label
2026-11-29T08:00:00Z,54.2,1.65,1450.0,12.4,RB-001,58.0,NOMINAL
2026-11-29T08:00:10Z,54.8,1.72,1448.5,12.6,RB-001,59.2,NOMINAL
2026-11-29T08:00:20Z,68.5,4.85,1380.0,16.2,RB-001,72.0,BEARING_WEAR
```

### Column Requirements:
- **Required Columns**:
  - `timestamp`: ISO-8601 string or standard datetime (`YYYY-MM-DD HH:MM:SS`)
  - `temperature`: Motor / stator temperature in °C
  - `vibration`: Vibration RMS in mm/s
  - `rpm`: Drive spindle or joint velocity in RPM
  - `current`: Armature or phase current in Amperes (A)
- **Optional Columns**:
  - `robot_id`: Unit identifier string (defaults to `RB-001`)
  - `load_percentage`: Applied torque / payload capacity percentage (`0–100%`)
  - `fault_label`: Ground-truth fault classification for training supervised Random Forest classifiers.

---

## 🔒 Security & Safe Data Handling

- **No Upload Code Execution**: Uploaded CSV files are strictly parsed as numeric series via Pandas; no uploaded scripts are ever evaluated or executed.
- **25 MB File Limit**: Enforces buffer safety on memory consumption.
- **Protected Secrets**: Gemini API keys and sensitive environment variables are kept on the backend only and are never broadcasted to the frontend or exported in reports.
- **Local / Air-Gapped Operation**: Functions 100% offline without external API dependencies using the built-in deterministic engineering engine.

---

## 📄 License

This project is licensed under the [MIT License](LICENSE).
