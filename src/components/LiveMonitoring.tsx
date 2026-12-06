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
import { apiClient, triggerFileDownload, websocketUrl } from '../api/client';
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
    const wsUrl = websocketUrl('/ws/live');

    let fallbackTimer: number | undefined;
    try {
      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;
      ws.onmessage = (ev) => {
        try {
          const parsed = JSON.parse(ev.data) as LiveState;
          onLiveStateUpdate(parsed);
        } catch {
          return;
        }
      };
      ws.onerror = () => {
        if (!fallbackTimer) {
          fallbackTimer = window.setInterval(async () => {
            try {
              const s = await apiClient.getLiveState();
              onLiveStateUpdate(s);
            } catch {
              return;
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
          return;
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
      <div className="hud-panel p-12 text-center text-xs text-[#8B95A5]">
        Connecting to live telemetry stream...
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
      ? 'text-[#EF4444] border-[#EF4444]/40 bg-[#EF4444]/10'
      : liveState.machine_status === 'WARNING' || liveState.machine_status === 'DEGRADED'
        ? 'text-[#F59E0B] border-[#F59E0B]/40 bg-[#F59E0B]/10'
        : liveState.machine_status === 'NOMINAL'
          ? 'text-[#22C55E] border-[#22C55E]/40 bg-[#22C55E]/10'
          : 'text-[#94A0B2] border-[#2C3240] bg-[#191C23]';

  const healthColor =
    liveState.health_score < 40
      ? 'text-[#EF4444]'
      : liveState.health_score < 65
        ? 'text-[#F59E0B]'
        : liveState.health_score < 85
          ? 'text-[#38BDF8]'
          : 'text-[#22C55E]';

  const healthBarColor =
    liveState.health_score < 40
      ? '#EF4444'
      : liveState.health_score < 65
        ? '#F59E0B'
        : liveState.health_score < 85
          ? '#38BDF8'
          : '#22C55E';

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-1">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-lg font-semibold text-white tracking-tight">
              Live Monitoring — {liveState.robot_id}
            </h1>
            <span className={`px-2 py-0.5 rounded border font-mono text-[11px] font-medium ${statusTone}`}>
              {liveState.machine_status}
            </span>
          </div>
          <p className="text-xs text-[#8B95A5] mt-0.5">
            Scenario: <span className="text-[#E4E7EC] font-medium">{liveState.scenario_label}</span>
            {liveState.scenario !== 'nominal' && (
              <span className="font-mono text-[#F59E0B] ml-2">
                ({latest.fault_progress_pct.toFixed(0)}% ramp)
              </span>
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={handleAnalyzeLive}
            disabled={analyzing}
            className="px-3 py-1.5 rounded-md bg-[#191C23] border border-[#2C3240] hover:bg-[#20242E] hover:border-[#3A4150] text-[#E4E7EC] text-xs font-medium flex items-center gap-1.5 transition-colors disabled:opacity-50"
          >
            {analyzing ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin text-[#38BDF8]" />
            ) : (
              <Activity className="w-3.5 h-3.5 text-[#38BDF8]" />
            )}
            <span>Diagnose Buffer</span>
          </button>
          <button
            onClick={handleDownloadPdf}
            disabled={downloadingPdf}
            className="px-3 py-1.5 rounded-md bg-[#38BDF8] hover:bg-[#52C8FA] text-[#0C0D10] text-xs font-semibold flex items-center gap-1.5 transition-colors disabled:opacity-50"
          >
            {downloadingPdf ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Download className="w-3.5 h-3.5" />
            )}
            <span>Export PDF</span>
          </button>
        </div>
      </div>

      <div className="hud-panel p-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => void sendControl('start')}
            disabled={liveState.running || busyAction !== null}
            className="px-3 py-1.5 rounded-md bg-[#22C55E]/15 border border-[#22C55E]/40 hover:bg-[#22C55E]/25 text-[#22C55E] text-xs font-medium flex items-center gap-1.5 transition-colors disabled:opacity-40"
          >
            <Play className="w-3.5 h-3.5" />
            <span>Start</span>
          </button>

          <button
            onClick={() => void sendControl('pause')}
            disabled={!liveState.running || busyAction !== null}
            className="px-3 py-1.5 rounded-md bg-[#F59E0B]/10 border border-[#F59E0B]/40 hover:bg-[#F59E0B]/20 text-[#F59E0B] text-xs font-medium flex items-center gap-1.5 transition-colors disabled:opacity-40"
          >
            <Pause className="w-3.5 h-3.5" />
            <span>Pause</span>
          </button>

          <button
            onClick={() => void sendControl('reset')}
            disabled={busyAction !== null}
            className="px-3 py-1.5 rounded-md bg-[#191C23] border border-[#2C3240] hover:border-[#3A4150] text-[#E4E7EC] text-xs font-medium flex items-center gap-1.5 transition-colors disabled:opacity-40"
          >
            <RotateCcw className="w-3.5 h-3.5 text-[#8B95A5]" />
            <span>Reset</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-medium text-[#647082] mr-1">
            Fault Injection:
          </span>

          <button
            onClick={() => void sendControl('fault', 'bearing_failure')}
            disabled={busyAction !== null}
            className={`px-2.5 py-1.5 rounded-md border text-xs font-medium flex items-center gap-1.5 transition-colors ${
              liveState.scenario === 'bearing_failure'
                ? 'border-[#EF4444]/60 bg-[#EF4444]/15 text-white'
                : 'border-[#242832] bg-[#0E1014] text-[#94A0B2] hover:text-white hover:border-[#3A4150]'
            }`}
          >
            <AlertOctagon className="w-3.5 h-3.5 text-[#F59E0B]" />
            <span>Bearing Failure</span>
          </button>

          <button
            onClick={() => void sendControl('fault', 'overheating')}
            disabled={busyAction !== null}
            className={`px-2.5 py-1.5 rounded-md border text-xs font-medium flex items-center gap-1.5 transition-colors ${
              liveState.scenario === 'overheating'
                ? 'border-[#EF4444]/60 bg-[#EF4444]/15 text-white'
                : 'border-[#242832] bg-[#0E1014] text-[#94A0B2] hover:text-white hover:border-[#3A4150]'
            }`}
          >
            <Flame className="w-3.5 h-3.5 text-[#EF4444]" />
            <span>Motor Overheating</span>
          </button>

          <button
            onClick={() => void sendControl('fault', 'excessive_load')}
            disabled={busyAction !== null}
            className={`px-2.5 py-1.5 rounded-md border text-xs font-medium flex items-center gap-1.5 transition-colors ${
              liveState.scenario === 'excessive_load'
                ? 'border-[#EF4444]/60 bg-[#EF4444]/15 text-white'
                : 'border-[#242832] bg-[#0E1014] text-[#94A0B2] hover:text-white hover:border-[#3A4150]'
            }`}
          >
            <Zap className="w-3.5 h-3.5 text-[#38BDF8]" />
            <span>Excessive Load</span>
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="px-3.5 py-2.5 rounded-md border border-[#EF4444]/40 bg-[#EF4444]/10 text-[#FCA5A5] text-xs">
          {errorMsg}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-3">
        <div className="hud-panel p-3.5">
          <div className="flex items-center justify-between text-[11px] font-medium text-[#8B95A5]">
            <span>Motor Temperature</span>
            <Thermometer className="w-3.5 h-3.5 text-[#647082]" />
          </div>
          <div className="font-mono text-2xl font-semibold text-white mt-1.5 tabular-nums">
            {latest.temperature.toFixed(2)}{' '}
            <span className="text-xs font-normal text-[#647082]">°C</span>
          </div>
          <div className="font-mono text-[10px] text-[#647082] mt-1.5">
            Warn ≥ {liveState.thresholds.temperature?.warn_high}°C · Crit ≥{' '}
            {liveState.thresholds.temperature?.crit_high}°C
          </div>
        </div>

        <div className="hud-panel p-3.5">
          <div className="flex items-center justify-between text-[11px] font-medium text-[#8B95A5]">
            <span>Vibration RMS</span>
            <Activity className="w-3.5 h-3.5 text-[#647082]" />
          </div>
          <div className="font-mono text-2xl font-semibold text-white mt-1.5 tabular-nums">
            {latest.vibration.toFixed(3)}{' '}
            <span className="text-xs font-normal text-[#647082]">mm/s</span>
          </div>
          <div className="font-mono text-[10px] text-[#647082] mt-1.5">
            Warn ≥ {liveState.thresholds.vibration?.warn_high} · Crit ≥{' '}
            {liveState.thresholds.vibration?.crit_high} mm/s
          </div>
        </div>

        <div className="hud-panel p-3.5">
          <div className="flex items-center justify-between text-[11px] font-medium text-[#8B95A5]">
            <span>Drive Speed</span>
            <Gauge className="w-3.5 h-3.5 text-[#647082]" />
          </div>
          <div className="font-mono text-2xl font-semibold text-white mt-1.5 tabular-nums">
            {latest.rpm.toFixed(1)}{' '}
            <span className="text-xs font-normal text-[#647082]">RPM</span>
          </div>
          <div className="font-mono text-[10px] text-[#647082] mt-1.5">
            Band {liveState.thresholds.rpm?.warn_low}–{liveState.thresholds.rpm?.warn_high} RPM
          </div>
        </div>

        <div className="hud-panel p-3.5">
          <div className="flex items-center justify-between text-[11px] font-medium text-[#8B95A5]">
            <span>Motor Current</span>
            <Zap className="w-3.5 h-3.5 text-[#647082]" />
          </div>
          <div className="font-mono text-2xl font-semibold text-white mt-1.5 tabular-nums">
            {latest.current.toFixed(2)}{' '}
            <span className="text-xs font-normal text-[#647082]">A</span>
          </div>
          <div className="font-mono text-[10px] text-[#647082] mt-1.5">
            Load {latest.load_percentage.toFixed(1)}% · Crit ≥ {liveState.thresholds.current?.crit_high} A
          </div>
        </div>

        <div className="hud-panel p-3.5">
          <div className="text-[11px] font-medium text-[#8B95A5]">Live Health Score</div>
          <div className={`font-mono text-2xl font-semibold mt-1.5 tabular-nums ${healthColor}`}>
            {liveState.health_score.toFixed(1)}{' '}
            <span className="text-xs font-normal text-[#647082]">/ 100</span>
          </div>
          <div className="mt-2.5 h-1.5 rounded-full bg-[#0C0D10] overflow-hidden">
            <div
              className="h-full rounded-full transition-all duration-300"
              style={{
                width: `${Math.min(100, Math.max(0, liveState.health_score))}%`,
                backgroundColor: healthBarColor,
              }}
            />
          </div>
        </div>
      </div>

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

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-5 hud-panel p-4">
          <div className="flex items-center justify-between border-b border-[#242832] pb-2.5 mb-3">
            <span className="text-xs font-semibold text-white">
              Active Warnings ({liveState.active_warnings.length})
            </span>
            <span className="font-mono text-[10px] text-[#647082]">Tick #{liveState.tick_count}</span>
          </div>

          {liveState.active_warnings.length === 0 ? (
            <div className="py-6 text-center rounded-md border border-dashed border-[#242832] text-xs text-[#22C55E]">
              All 4 channels within configured operating thresholds
            </div>
          ) : (
            <div className="space-y-2">
              {liveState.active_warnings.map((w, idx) => (
                <div
                  key={idx}
                  className={`p-2.5 rounded-md border text-xs ${
                    w.level === 'CRITICAL'
                      ? 'border-[#EF4444]/40 bg-[#EF4444]/10 text-[#FCA5A5]'
                      : 'border-[#F59E0B]/40 bg-[#F59E0B]/10 text-[#FDE68A]'
                  }`}
                >
                  <div className="flex justify-between font-mono text-[10px] font-semibold">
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
          <div className="flex items-center justify-between border-b border-[#242832] pb-2.5 mb-3">
            <span className="text-xs font-semibold text-white">
              Live Anomaly Timeline ({liveState.anomaly_timeline.length})
            </span>
            <span className="font-mono text-[10px] text-[#647082]">Persisted to SQLite</span>
          </div>

          {liveState.anomaly_timeline.length === 0 ? (
            <div className="py-6 text-center rounded-md border border-dashed border-[#242832] text-xs text-[#647082]">
              No anomaly events yet. Start monitoring and inject a fault scenario to observe degradation.
            </div>
          ) : (
            <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
              {liveState.anomaly_timeline.map((evt) => (
                <div
                  key={evt.id}
                  className="p-2.5 rounded-md bg-[#0E1014] border border-[#242832] flex items-start justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 font-mono text-[10px]">
                      <span
                        className={
                          evt.severity === 'CRITICAL'
                            ? 'text-[#EF4444] font-semibold'
                            : evt.severity === 'WARNING'
                              ? 'text-[#F59E0B] font-semibold'
                              : evt.severity === 'NOMINAL'
                                ? 'text-[#22C55E]'
                                : 'text-[#38BDF8]'
                        }
                      >
                        {evt.severity}
                      </span>
                      <span className="text-[#8B95A5]">{evt.scenario}</span>
                      <span className="text-[#647082]">Health {evt.health_score.toFixed(1)}%</span>
                    </div>
                    <div className="text-xs text-[#E4E7EC] mt-0.5">{evt.message}</div>
                  </div>
                  <span className="font-mono text-[10px] text-[#647082] shrink-0">
                    {evt.timestamp.slice(11, 19)}Z
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {liveAnalysis && <DiagnosisPanel diagnosis={liveAnalysis.ai_diagnosis} />}
    </div>
  );
};