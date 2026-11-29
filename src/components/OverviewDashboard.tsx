import React from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Clock,
  FileCheck2,
  FileSearch,
  ShieldAlert,
  Wrench,
} from 'lucide-react';
import type { NavTab, OverviewSummary } from '../types/telemetry';
import { RobotDigitalTwin } from './RobotDigitalTwin';

interface OverviewDashboardProps {
  overview: OverviewSummary | null;
  loading: boolean;
  onNavigate: (tab: NavTab) => void;
}

export const OverviewDashboard: React.FC<OverviewDashboardProps> = ({
  overview,
  loading,
  onNavigate,
}) => {
  const live = overview?.live_state;
  const latestAnalysis = overview?.latest_analysis;

  // Use live telemetry when live monitoring is running or has an active warning; otherwise show latest analysis or live baseline
  const useLiveMetrics = Boolean(live?.running || (live?.active_warnings && live.active_warnings.length > 0));
  const healthScore = useLiveMetrics
    ? live?.health_score ?? 98.5
    : latestAnalysis?.health_score ?? live?.health_score ?? 98.5;

  const operatingStatus = useLiveMetrics
    ? live?.machine_status ?? 'STANDBY'
    : latestAnalysis?.operating_status ?? live?.machine_status ?? 'STANDBY';

  const riskClass = useLiveMetrics
    ? healthScore < 40
      ? 'CRITICAL'
      : healthScore < 65
        ? 'HIGH'
        : healthScore < 85
          ? 'MODERATE'
          : 'LOW'
    : latestAnalysis?.risk_classification ?? 'LOW';

  const sensorDisplay = {
    temperature: useLiveMetrics
      ? live?.latest.temperature ?? 54.2
      : latestAnalysis?.sensor_stats?.temperature?.latest ?? live?.latest.temperature ?? 54.2,
    vibration: useLiveMetrics
      ? live?.latest.vibration ?? 1.68
      : latestAnalysis?.sensor_stats?.vibration?.latest ?? live?.latest.vibration ?? 1.68,
    rpm: useLiveMetrics
      ? live?.latest.rpm ?? 1450
      : latestAnalysis?.sensor_stats?.rpm?.latest ?? live?.latest.rpm ?? 1450,
    current: useLiveMetrics
      ? live?.latest.current ?? 12.3
      : latestAnalysis?.sensor_stats?.current?.latest ?? live?.latest.current ?? 12.3,
  };

  const healthColor =
    healthScore < 40
      ? 'text-[#FF4545]'
      : healthScore < 65
        ? 'text-[#FFB020]'
        : healthScore < 85
          ? 'text-[#00D9FF]'
          : 'text-[#39FF88]';

  const riskBadgeClass =
    riskClass === 'CRITICAL'
      ? 'border-[#FF4545]/70 bg-[#FF4545]/15 text-[#FF4545]'
      : riskClass === 'HIGH'
        ? 'border-[#FFB020]/70 bg-[#FFB020]/15 text-[#FFB020]'
        : riskClass === 'MODERATE'
          ? 'border-[#00D9FF]/60 bg-[#00D9FF]/15 text-[#00D9FF]'
          : 'border-[#39FF88]/50 bg-[#39FF88]/15 text-[#39FF88]';

  return (
    <div className="space-y-4">
      {/* Control-Room Top Action Banner */}
      <div className="flex flex-wrap items-center justify-between gap-3 hud-panel px-4 py-3">
        <div>
          <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#00D9FF]">
            COMMAND OVERVIEW // TELEMETRY CONTROL CENTER
          </div>
          <h1 className="font-display text-xl font-bold tracking-wide text-white">
            OPERATIONAL HEALTH & PREDICTIVE DIAGNOSTIC STATUS
          </h1>
        </div>
        <div className="flex items-center gap-2.5">
          <button
            onClick={() => onNavigate('file-intelligence')}
            className="px-3.5 py-2 bg-[#18232D] border border-[#00D9FF]/60 text-[#00D9FF] hover:bg-[#00D9FF]/15 font-mono text-xs flex items-center gap-2 transition-colors"
          >
            <FileSearch className="w-3.5 h-3.5" />
            <span>ANALYSE CSV TELEMETRY</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => onNavigate('live-monitoring')}
            className="px-3.5 py-2 bg-[#00D9FF]/15 border border-[#00D9FF] text-white hover:bg-[#00D9FF]/25 font-mono text-xs flex items-center gap-2 transition-colors"
          >
            <Activity className="w-3.5 h-3.5 text-[#39FF88]" />
            <span>OPEN LIVE SIMULATOR</span>
          </button>
        </div>
      </div>

      {/* Primary KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-3">
        <div className="hud-panel hud-corner p-4">
          <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#6B8096]">
            ROBOT HEALTH SCORE
          </div>
          <div className="flex items-baseline justify-between mt-2">
            <span className={`font-mono text-3xl font-bold tabular-nums ${healthColor}`}>
              {loading && !overview ? '--' : healthScore.toFixed(1)}
            </span>
            <span className="font-mono text-xs text-[#6B8096]">/ 100.0</span>
          </div>
          <div className="mt-2 h-1.5 w-full bg-[#090D12] border border-[#223242]">
            <div
              className="h-full transition-all duration-300"
              style={{
                width: `${Math.min(100, Math.max(0, healthScore))}%`,
                backgroundColor:
                  healthScore < 40
                    ? '#FF4545'
                    : healthScore < 65
                      ? '#FFB020'
                      : healthScore < 85
                        ? '#00D9FF'
                        : '#39FF88',
              }}
            />
          </div>
        </div>

        <div className="hud-panel p-4">
          <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#6B8096]">
            OPERATING STATUS
          </div>
          <div className="mt-2 flex items-center gap-2">
            <span
              className={`w-2.5 h-2.5 rounded-full animate-telemetry-pulse ${
                operatingStatus === 'CRITICAL'
                  ? 'bg-[#FF4545]'
                  : operatingStatus === 'WARNING' || operatingStatus === 'DEGRADED'
                    ? 'bg-[#FFB020]'
                    : operatingStatus === 'NOMINAL'
                      ? 'bg-[#39FF88]'
                      : 'bg-[#00D9FF]'
              }`}
            />
            <span className="font-mono text-xl font-bold text-white">{operatingStatus}</span>
          </div>
          <div className="font-mono text-[11px] text-[#8FA4B8] mt-2 truncate">
            {useLiveMetrics
              ? `Live: ${live?.scenario_label}`
              : latestAnalysis
                ? `Last CSV: ${latestAnalysis.filename}`
                : 'Awaiting telemetry run'}
          </div>
        </div>

        <div className="hud-panel p-4">
          <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#6B8096]">
            RISK CLASSIFICATION
          </div>
          <div className="mt-2">
            <span className={`inline-block px-3 py-1 border font-mono text-sm font-bold ${riskBadgeClass}`}>
              {riskClass} RISK
            </span>
          </div>
          <div className="font-mono text-[11px] text-[#8FA4B8] mt-2">
            Unit {live?.robot_id || 'RB-001'}
          </div>
        </div>

        <div className="hud-panel p-4">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#6B8096]">
              ANALYSED FILES
            </span>
            <FileCheck2 className="w-4 h-4 text-[#00D9FF]" />
          </div>
          <div className="font-mono text-3xl font-bold text-white mt-2 tabular-nums">
            {overview?.total_analyzed_files ?? 0}
          </div>
          <div className="font-mono text-[11px] text-[#8FA4B8] mt-2">
            {overview?.total_reports ?? 0} PDF report(s) archived
          </div>
        </div>

        <div className="hud-panel p-4">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#6B8096]">
              DETECTED ANOMALIES
            </span>
            <ShieldAlert className="w-4 h-4 text-[#FFB020]" />
          </div>
          <div className="font-mono text-3xl font-bold text-[#FFB020] mt-2 tabular-nums">
            {overview?.total_detected_anomalies ?? 0}
          </div>
          <div className="font-mono text-[11px] text-[#8FA4B8] mt-2">
            {overview?.total_live_incidents ?? 0} live incident(s) logged
          </div>
        </div>
      </div>

      {/* Center Digital Twin + Incidents & Activity Timeline */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-8">
          <RobotDigitalTwin
            robotId={live?.robot_id || 'RB-001'}
            healthScore={healthScore}
            operatingStatus={operatingStatus}
            temperature={sensorDisplay.temperature}
            vibration={sensorDisplay.vibration}
            rpm={sensorDisplay.rpm}
            current={sensorDisplay.current}
            components={!useLiveMetrics ? latestAnalysis?.affected_components : undefined}
          />
        </div>

        <div className="lg:col-span-4 flex flex-col gap-4">
          {/* Recent Maintenance Incidents */}
          <div className="hud-panel p-4 flex-1">
            <div className="flex items-center justify-between border-b border-[#223242] pb-2.5 mb-3">
              <div className="flex items-center gap-2">
                <Wrench className="w-4 h-4 text-[#FFB020]" />
                <span className="font-mono text-xs font-semibold uppercase tracking-wider text-white">
                  Recent Incidents
                </span>
              </div>
              <button
                onClick={() => onNavigate('history')}
                className="font-mono text-[10px] text-[#00D9FF] hover:underline"
              >
                VIEW LOG →
              </button>
            </div>

            {overview?.recent_incidents && overview.recent_incidents.length > 0 ? (
              <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
                {overview.recent_incidents.slice(0, 5).map((inc) => (
                  <div
                    key={inc.id}
                    className="p-2.5 bg-[#0D131A] border border-[#223242] hover:border-[#354B60]"
                  >
                    <div className="flex items-center justify-between font-mono text-[10px]">
                      <span
                        className={
                          inc.severity === 'CRITICAL' ? 'text-[#FF4545] font-bold' : 'text-[#FFB020] font-bold'
                        }
                      >
                        ● {inc.severity}
                      </span>
                      <span className="text-[#6B8096]">{inc.created_at.slice(0, 19).replace('T', ' ')}</span>
                    </div>
                    <div className="text-xs font-medium text-white mt-1">{inc.scenario}</div>
                    <div className="font-mono text-[11px] text-[#8FA4B8] mt-0.5">{inc.summary}</div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="py-8 text-center border border-dashed border-[#223242] bg-[#0D131A]/60">
                <AlertTriangle className="w-5 h-5 text-[#4F657A] mx-auto mb-1.5" />
                <div className="font-mono text-xs text-[#6B8096]">No maintenance incidents recorded</div>
                <div className="text-[11px] text-[#4F657A] mt-0.5">
                  Run Live Monitoring fault injection or upload CSV telemetry
                </div>
              </div>
            )}
          </div>

          {/* Compact Recent Activity Timeline */}
          <div className="hud-panel p-4 flex-1">
            <div className="flex items-center gap-2 border-b border-[#223242] pb-2.5 mb-3">
              <Clock className="w-4 h-4 text-[#00D9FF]" />
              <span className="font-mono text-xs font-semibold uppercase tracking-wider text-white">
                Activity Timeline
              </span>
            </div>

            {overview?.recent_timeline && overview.recent_timeline.length > 0 ? (
              <div className="space-y-2.5 max-h-56 overflow-y-auto pr-1">
                {overview.recent_timeline.slice(0, 7).map((evt) => (
                  <div key={`${evt.kind}-${evt.id}`} className="flex gap-2.5 text-xs">
                    <div className="mt-1.5 w-1.5 h-1.5 shrink-0 bg-[#00D9FF]" />
                    <div className="min-w-0 flex-1 border-b border-[#1A2633] pb-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-medium text-[#E6EDF5] truncate">{evt.title}</span>
                        <span className="font-mono text-[10px] text-[#6B8096] shrink-0">
                          {evt.timestamp.slice(11, 19)}Z
                        </span>
                      </div>
                      <div className="font-mono text-[11px] text-[#8FA4B8] truncate mt-0.5">
                        {evt.detail}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="py-6 text-center font-mono text-xs text-[#6B8096]">
                System initialized. Ready for telemetry ingestion.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
