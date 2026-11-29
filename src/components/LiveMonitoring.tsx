import React, { useEffect, useRef, useState } from 'react';
import {
  Activity,
  AlertOctagon,
  Download,
  Flame,
  Gauge,
  Loader2,
  Pause,
  Play,
  RotateCcw,
  Thermometer,
  Zap,
} from 'lucide-react';
import { apiClient, triggerFileDownload } from '../api/client';
import type { AnalysisRecord, LiveState } from '../types/telemetry';
import { DiagnosisPanel } from './DiagnosisPanel';
import { PlotlySensorCharts } from './PlotlySensorCharts';

interface LiveMonitoringProps {
  liveState: LiveState | null;
  onLiveStateUpdate: (state: LiveState) => void;
  onReportGenerated: () => void;
}

export const LiveMonitoring: React.FC<LiveMonitoringProps> = ({
  liveState,
  onLiveStateUpdate,
  onReportGenerated,
}) => {
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [liveAnalysis, setLiveAnalysis] = useState<AnalysisRecord | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const wsRef = useRef<WebSocket | null>(null);

  useEffect(() => {
    // Connect WebSocket for smooth 1Hz telemetry push with fallback polling
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${proto}//${window.location.host}/ws/live`;

    let fallbackTimer: number | undefined;
    try {
      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;
      ws.onmessage = (ev) => {
        try {
          const parsed = JSON.parse(ev.data) as LiveState;
          onLiveStateUpdate(parsed);
        } catch {
          // ignore malformed frame
        }
      };
      ws.onerror = () => {
        if (!fallbackTimer) {
          fallbackTimer = window.setInterval(async () => {
            try {
              const s = await apiClient.getLiveState();
              onLiveStateUpdate(s);
            } catch {
              // ignore
            }
          }, 1200);
        }
      };
    } catch {
      fallbackTimer = window.setInterval(async () => {
        try {
          const s = await apiClient.getLiveState();
          onLiveStateUpdate(s);
        } catch {
          // ignore
        }
      }, 1200);
    }

    return () => {
      if (wsRef.current) {
        wsRef.current.close();
      }
      if (fallbackTimer) {
        window.clearInterval(fallbackTimer);
      }
    };
  }, [onLiveStateUpdate]);

  const sendControl = async (
    action: 'start' | 'pause' | 'reset' | 'fault',
    faultType?: string
  ) => {
    setBusyAction(faultType || action);
    setErrorMsg(null);
    try {
      const next = await apiClient.controlLive(action, faultType);
      onLiveStateUpdate(next);
      if (action === 'reset') {
        setLiveAnalysis(null);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Simulation command failed.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleAnalyzeLive = async () => {
    setAnalyzing(true);
    setErrorMsg(null);
    try {
      const res = await apiClient.analyzeLiveSession();
      setLiveAnalysis(res);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Live session diagnostic failed.');
    } finally {
      setAnalyzing(false);
    }
  };

  const handleDownloadPdf = async () => {
    setDownloadingPdf(true);
    setErrorMsg(null);
    try {
      const res = await apiClient.generateReport('live');
      triggerFileDownload(res.download_url, res.report.filename);
      onReportGenerated();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to export live PDF report.');
    } finally {
      setDownloadingPdf(false);
    }
  };

  if (!liveState) {
    return (
      <div className="hud-panel p-12 text-center font-mono text-xs text-[#8FA4B8]">
        Connecting to RB-001 live telemetry stream...
      </div>
    );
  }

  const latest = liveState.latest;
  const history = liveState.history;
  const timestamps = history.map((h) => h.timestamp);
  const temps = history.map((h) => h.temperature);
  const vibs = history.map((h) => h.vibration);
  const rpms = history.map((h) => h.rpm);
  const currents = history.map((h) => h.current);
  const sevs = history.map((h) => h.severity);

  const statusTone =
    liveState.machine_status === 'CRITICAL'
      ? 'text-[#FF4545] border-[#FF4545] bg-[#FF4545]/15'
      : liveState.machine_status === 'WARNING'
        ? 'text-[#FFB020] border-[#FFB020] bg-[#FFB020]/15'
        : liveState.machine_status === 'NOMINAL'
          ? 'text-[#39FF88] border-[#39FF88] bg-[#39FF88]/15'
          : 'text-[#00D9FF] border-[#00D9FF] bg-[#00D9FF]/15';

  return (
    <div className="space-y-4">
      {/* Control Header */}
      <div className="hud-panel hud-corner px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#00D9FF]">
            MODULE TLM-03 // REAL-TIME ROBOT TELEMETRY & DETERMINISTIC FAULT INJECTION
          </div>
          <div className="flex flex-wrap items-center gap-3 mt-0.5">
            <h1 className="font-display text-xl font-bold tracking-wide text-white">
              LIVE MONITORING — {liveState.robot_id}
            </h1>
            <span className={`px-2.5 py-0.5 border font-mono text-[11px] font-bold ${statusTone}`}>
              {liveState.machine_status}
            </span>
            <span className="font-mono text-xs text-[#8FA4B8]">
              SCENARIO: <span className="text-white">{liveState.scenario_label}</span>
              {liveState.scenario !== 'nominal' && (
                <span className="text-[#FFB020] ml-2">
                  ({latest.fault_progress_pct.toFixed(0)}% ramp)
                </span>
              )}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={handleAnalyzeLive}
            disabled={analyzing}
            className="px-3 py-2 bg-[#18232D] border border-[#00D9FF]/60 hover:bg-[#00D9FF]/15 text-[#00D9FF] font-mono text-xs flex items-center gap-1.5 transition-colors disabled:opacity-50"
          >
            {analyzing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Activity className="w-3.5 h-3.5" />}
            <span>AI DIAGNOSE BUFFER</span>
          </button>
          <button
            onClick={handleDownloadPdf}
            disabled={downloadingPdf}
            className="px-3 py-2 bg-[#00D9FF]/15 border border-[#00D9FF] hover:bg-[#00D9FF]/25 text-white font-mono text-xs flex items-center gap-1.5 transition-colors disabled:opacity-50"
          >
            {downloadingPdf ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Download className="w-3.5 h-3.5 text-[#39FF88]" />
            )}
            <span>EXPORT PDF REPORT</span>
          </button>
        </div>
      </div>

      {/* Simulation & Fault Injection Control Bar */}
      <div className="hud-panel p-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => void sendControl('start')}
            disabled={liveState.running || busyAction !== null}
            className="px-3.5 py-2 bg-[#39FF88]/15 border border-[#39FF88]/70 hover:bg-[#39FF88]/25 text-[#39FF88] font-mono text-xs font-semibold flex items-center gap-1.5 disabled:opacity-40"
          >
            <Play className="w-3.5 h-3.5" />
            <span>START MONITORING</span>
          </button>

          <button
            onClick={() => void sendControl('pause')}
            disabled={!liveState.running || busyAction !== null}
            className="px-3.5 py-2 bg-[#18232D] border border-[#FFB020]/60 hover:bg-[#FFB020]/15 text-[#FFB020] font-mono text-xs font-semibold flex items-center gap-1.5 disabled:opacity-40"
          >
            <Pause className="w-3.5 h-3.5" />
            <span>PAUSE MONITORING</span>
          </button>

          <button
            onClick={() => void sendControl('reset')}
            disabled={busyAction !== null}
            className="px-3.5 py-2 bg-[#18232D] border border-[#283B4E] hover:border-[#00D9FF] text-[#E6EDF5] font-mono text-xs flex items-center gap-1.5 disabled:opacity-40"
          >
            <RotateCcw className="w-3.5 h-3.5 text-[#00D9FF]" />
            <span>RESET SIMULATION</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-[10px] uppercase tracking-wider text-[#6B8096] mr-1">
            FAULT INJECTION:
          </span>

          <button
            onClick={() => void sendControl('fault', 'bearing_failure')}
            disabled={busyAction !== null}
            className={`px-3 py-2 border font-mono text-xs flex items-center gap-1.5 transition-colors ${
              liveState.scenario === 'bearing_failure'
                ? 'border-[#FF4545] bg-[#FF4545]/20 text-white'
                : 'border-[#283B4E] bg-[#111820] text-[#E6EDF5] hover:border-[#FFB020]'
            }`}
          >
            <AlertOctagon className="w-3.5 h-3.5 text-[#FFB020]" />
            <span>SIMULATE BEARING FAILURE</span>
          </button>

          <button
            onClick={() => void sendControl('fault', 'overheating')}
            disabled={busyAction !== null}
            className={`px-3 py-2 border font-mono text-xs flex items-center gap-1.5 transition-colors ${
              liveState.scenario === 'overheating'
                ? 'border-[#FF4545] bg-[#FF4545]/20 text-white'
                : 'border-[#283B4E] bg-[#111820] text-[#E6EDF5] hover:border-[#FF4545]'
            }`}
          >
            <Flame className="w-3.5 h-3.5 text-[#FF4545]" />
            <span>SIMULATE MOTOR OVERHEATING</span>
          </button>

          <button
            onClick={() => void sendControl('fault', 'excessive_load')}
            disabled={busyAction !== null}
            className={`px-3 py-2 border font-mono text-xs flex items-center gap-1.5 transition-colors ${
              liveState.scenario === 'excessive_load'
                ? 'border-[#FF4545] bg-[#FF4545]/20 text-white'
                : 'border-[#283B4E] bg-[#111820] text-[#E6EDF5] hover:border-[#00D9FF]'
            }`}
          >
            <Zap className="w-3.5 h-3.5 text-[#00D9FF]" />
            <span>SIMULATE EXCESSIVE MOTOR LOAD</span>
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="p-3 border border-[#FF4545]/60 bg-[#FF4545]/10 text-[#FCA5A5] font-mono text-xs">
          {errorMsg}
        </div>
      )}

      {/* 4 Live Sensor Readouts + Health Score */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-3">
        <div className="hud-panel p-3.5">
          <div className="flex items-center justify-between font-mono text-[10px] text-[#6B8096]">
            <span>MOTOR TEMPERATURE</span>
            <Thermometer className="w-3.5 h-3.5 text-[#00D9FF]" />
          </div>
          <div className="font-mono text-2xl font-bold text-white mt-1.5 tabular-nums">
            {latest.temperature.toFixed(2)} <span className="text-xs text-[#6B8096]">°C</span>
          </div>
          <div className="font-mono text-[10px] text-[#8FA4B8] mt-1">
            Warn ≥ {liveState.thresholds.temperature?.warn_high}°C | Crit ≥ {liveState.thresholds.temperature?.crit_high}°C
          </div>
        </div>

        <div className="hud-panel p-3.5">
          <div className="flex items-center justify-between font-mono text-[10px] text-[#6B8096]">
            <span>VIBRATION RMS</span>
            <Activity className="w-3.5 h-3.5 text-[#FFB020]" />
          </div>
          <div className="font-mono text-2xl font-bold text-white mt-1.5 tabular-nums">
            {latest.vibration.toFixed(3)} <span className="text-xs text-[#6B8096]">mm/s</span>
          </div>
          <div className="font-mono text-[10px] text-[#8FA4B8] mt-1">
            Warn ≥ {liveState.thresholds.vibration?.warn_high} | Crit ≥ {liveState.thresholds.vibration?.crit_high} mm/s
          </div>
        </div>

        <div className="hud-panel p-3.5">
          <div className="flex items-center justify-between font-mono text-[10px] text-[#6B8096]">
            <span>DRIVE SPEED</span>
            <Gauge className="w-3.5 h-3.5 text-[#39FF88]" />
          </div>
          <div className="font-mono text-2xl font-bold text-white mt-1.5 tabular-nums">
            {latest.rpm.toFixed(1)} <span className="text-xs text-[#6B8096]">RPM</span>
          </div>
          <div className="font-mono text-[10px] text-[#8FA4B8] mt-1">
            Band {liveState.thresholds.rpm?.warn_low}–{liveState.thresholds.rpm?.warn_high} RPM
          </div>
        </div>

        <div className="hud-panel p-3.5">
          <div className="flex items-center justify-between font-mono text-[10px] text-[#6B8096]">
            <span>MOTOR CURRENT</span>
            <Zap className="w-3.5 h-3.5 text-[#A78BFA]" />
          </div>
          <div className="font-mono text-2xl font-bold text-white mt-1.5 tabular-nums">
            {latest.current.toFixed(2)} <span className="text-xs text-[#6B8096]">A</span>
          </div>
          <div className="font-mono text-[10px] text-[#8FA4B8] mt-1">
            Load {latest.load_percentage.toFixed(1)}% | Crit ≥ {liveState.thresholds.current?.crit_high} A
          </div>
        </div>

        <div className="hud-panel hud-corner p-3.5">
          <div className="font-mono text-[10px] text-[#6B8096]">LIVE HEALTH SCORE</div>
          <div
            className={`font-mono text-2xl font-bold mt-1.5 tabular-nums ${
              liveState.health_score < 40
                ? 'text-[#FF4545]'
                : liveState.health_score < 65
                  ? 'text-[#FFB020]'
                  : liveState.health_score < 85
                    ? 'text-[#00D9FF]'
                    : 'text-[#39FF88]'
            }`}
          >
            {liveState.health_score.toFixed(1)} <span className="text-xs text-[#6B8096]">/ 100</span>
          </div>
          <div className="mt-2 h-1.5 bg-[#090D12] border border-[#223242]">
            <div
              className="h-full transition-all duration-300"
              style={{
                width: `${liveState.health_score}%`,
                backgroundColor:
                  liveState.health_score < 40
                    ? '#FF4545'
                    : liveState.health_score < 65
                      ? '#FFB020'
                      : liveState.health_score < 85
                        ? '#00D9FF'
                        : '#39FF88',
              }}
            />
          </div>
        </div>
      </div>

      {/* Real-Time Plotly Charts */}
      <PlotlySensorCharts
        timestamps={timestamps}
        temperature={temps}
        vibration={vibs}
        rpm={rpms}
        current={currents}
        severities={sevs}
        thresholds={liveState.thresholds}
        height={225}
      />

      {/* Active Warnings & Anomaly Timeline */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-5 hud-panel p-4">
          <div className="flex items-center justify-between border-b border-[#223242] pb-2 mb-3">
            <span className="font-mono text-xs font-semibold uppercase tracking-wider text-white">
              Active Warnings ({liveState.active_warnings.length})
            </span>
            <span className="font-mono text-[10px] text-[#6B8096]">TICK #{liveState.tick_count}</span>
          </div>

          {liveState.active_warnings.length === 0 ? (
            <div className="py-6 text-center border border-dashed border-[#223242] font-mono text-xs text-[#39FF88]">
              ALL 4 CHANNELS WITHIN CONFIGURED OPERATING THRESHOLDS
            </div>
          ) : (
            <div className="space-y-2">
              {liveState.active_warnings.map((w, idx) => (
                <div
                  key={idx}
                  className={`p-2.5 border font-mono text-xs ${
                    w.level === 'CRITICAL'
                      ? 'border-[#FF4545]/70 bg-[#FF4545]/10 text-[#FCA5A5]'
                      : 'border-[#FFB020]/60 bg-[#FFB020]/10 text-[#FDE68A]'
                  }`}
                >
                  <div className="flex justify-between text-[10px] font-bold">
                    <span>{w.level}</span>
                    <span className="uppercase">{w.sensor}</span>
                  </div>
                  <div className="mt-0.5 text-white">{w.message}</div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-7 hud-panel p-4">
          <div className="flex items-center justify-between border-b border-[#223242] pb-2 mb-3">
            <span className="font-mono text-xs font-semibold uppercase tracking-wider text-white">
              Live Anomaly Timeline ({liveState.anomaly_timeline.length})
            </span>
            <span className="font-mono text-[10px] text-[#00D9FF]">INCIDENTS PERSISTED TO SQLITE</span>
          </div>

          {liveState.anomaly_timeline.length === 0 ? (
            <div className="py-6 text-center border border-dashed border-[#223242] font-mono text-xs text-[#6B8096]">
              No anomaly events yet. Start monitoring and inject a fault scenario to observe gradual degradation.
            </div>
          ) : (
            <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
              {liveState.anomaly_timeline.map((evt) => (
                <div
                  key={evt.id}
                  className="p-2.5 bg-[#0D131A] border border-[#223242] flex items-start justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 font-mono text-[10px]">
                      <span
                        className={
                          evt.severity === 'CRITICAL'
                            ? 'text-[#FF4545] font-bold'
                            : evt.severity === 'WARNING'
                              ? 'text-[#FFB020] font-bold'
                              : evt.severity === 'NOMINAL'
                                ? 'text-[#39FF88]'
                                : 'text-[#00D9FF]'
                        }
                      >
                        [{evt.severity}]
                      </span>
                      <span className="text-[#8FA4B8]">{evt.scenario}</span>
                      <span className="text-[#6B8096]">Health {evt.health_score.toFixed(1)}%</span>
                    </div>
                    <div className="text-xs text-[#E6EDF5] mt-0.5">{evt.message}</div>
                  </div>
                  <span className="font-mono text-[10px] text-[#6B8096] shrink-0">
                    {evt.timestamp.slice(11, 19)}Z
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Live Buffer AI Diagnosis */}
      {liveAnalysis && <DiagnosisPanel diagnosis={liveAnalysis.ai_diagnosis} />}
    </div>
  );
};
