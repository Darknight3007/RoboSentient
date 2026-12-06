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

  const useLiveMetrics = Boolean(
    live?.running || (live?.active_warnings && live.active_warnings.length > 0)
  );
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
      ? 'text-[#EF4444]'
      : healthScore < 65
        ? 'text-[#F59E0B]'
        : healthScore < 85
          ? 'text-[#38BDF8]'
          : 'text-[#22C55E]';

  const healthBarColor =
    healthScore < 40
      ? '#EF4444'
      : healthScore < 65
        ? '#F59E0B'
        : healthScore < 85
          ? '#38BDF8'
          : '#22C55E';

  const riskBadgeClass =
    riskClass === 'CRITICAL'
      ? 'border-[#EF4444]/40 bg-[#EF4444]/10 text-[#EF4444]'
      : riskClass === 'HIGH'
        ? 'border-[#F59E0B]/40 bg-[#F59E0B]/10 text-[#F59E0B]'
        : riskClass === 'MODERATE'
          ? 'border-[#38BDF8]/40 bg-[#38BDF8]/10 text-[#38BDF8]'
          : 'border-[#22C55E]/40 bg-[#22C55E]/10 text-[#22C55E]';

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-1">
        <div>
          <h1 className="text-lg font-semibold text-white tracking-tight">
            System Overview
          </h1>
          <p className="text-xs text-[#8B95A5] mt-0.5">
            Real-time unit health, sensor telemetry, and predictive maintenance summary
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => onNavigate('file-intelligence')}
            className="px-3 py-1.5 rounded-md bg-[#191C23] border border-[#2C3240] text-[#E4E7EC] hover:bg-[#20242E] hover:border-[#3A4150] text-xs font-medium flex items-center gap-2 transition-colors"
          >
            <FileSearch className="w-3.5 h-3.5 text-[#38BDF8]" />
            <span>Analyze CSV</span>
            <ArrowRight className="w-3.5 h-3.5 text-[#647082]" />
          </button>
          <button
            onClick={() => onNavigate('live-monitoring')}
            className="px-3 py-1.5 rounded-md bg-[#38BDF8] text-[#0C0D10] hover:bg-[#52C8FA] text-xs font-semibold flex items-center gap-2 transition-colors"
          >
            <Activity className="w-3.5 h-3.5" />
            <span>Live Simulator</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-3">
        <div className="hud-panel p-4">
          <div className="text-[11px] font-medium text-[#8B95A5]">Health Score</div>
          <div className="flex items-baseline justify-between mt-2">
            <span className={`font-mono text-2xl font-semibold tabular-nums ${healthColor}`}>
              {loading && !overview ? '--' : healthScore.toFixed(1)}
            </span>
            <span className="font-mono text-[11px] text-[#647082]">/ 100</span>
          </div>
          <div className="mt-3 h-1.5 w-full rounded-full bg-[#0C0D10] overflow-hidden">
            <div
              className="h-full rounded-full transition-all duration-300"
              style={{
                width: `${Math.min(100, Math.max(0, healthScore))}%`,
                backgroundColor: healthBarColor,
              }}
            />
          </div>
        </div>

        <div className="hud-panel p-4">
          <div className="text-[11px] font-medium text-[#8B95A5]">Operating Status</div>
          <div className="mt-2 flex items-center gap-2">
            <span
              className={`w-2 h-2 rounded-full animate-telemetry-pulse ${
                operatingStatus === 'CRITICAL'
                  ? 'bg-[#EF4444]'
                  : operatingStatus === 'WARNING' || operatingStatus === 'DEGRADED'
                    ? 'bg-[#F59E0B]'
                    : operatingStatus === 'NOMINAL'
                      ? 'bg-[#22C55E]'
                      : 'bg-[#38BDF8]'
              }`}
            />
            <span className="font-mono text-lg font-semibold text-white">{operatingStatus}</span>
          </div>
          <div className="text-[11px] text-[#647082] mt-2.5 truncate">
            {useLiveMetrics
              ? `Live: ${live?.scenario_label}`
              : latestAnalysis
                ? `Last CSV: ${latestAnalysis.filename}`
                : 'Awaiting telemetry run'}
          </div>
        </div>

        <div className="hud-panel p-4">
          <div className="text-[11px] font-medium text-[#8B95A5]">Risk Classification</div>
          <div className="mt-2">
            <span
              className={`inline-flex items-center px-2.5 py-0.5 rounded border font-mono text-xs font-semibold ${riskBadgeClass}`}
            >
              {riskClass}
            </span>
          </div>
          <div className="font-mono text-[11px] text-[#647082] mt-2.5">
            Unit {live?.robot_id || 'RB-001'}
          </div>
        </div>

        <div className="hud-panel p-4">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium text-[#8B95A5]">Analyzed Files</span>
            <FileCheck2 className="w-4 h-4 text-[#647082]" />
          </div>
          <div className="font-mono text-2xl font-semibold text-white mt-2 tabular-nums">
            {overview?.total_analyzed_files ?? 0}
          </div>
          <div className="text-[11px] text-[#647082] mt-2">
            {overview?.total_reports ?? 0} PDF report(s) archived
          </div>
        </div>

        <div className="hud-panel p-4">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium text-[#8B95A5]">Detected Anomalies</span>
            <ShieldAlert className="w-4 h-4 text-[#F59E0B]" />
          </div>
          <div className="font-mono text-2xl font-semibold text-[#F59E0B] mt-2 tabular-nums">
            {overview?.total_detected_anomalies ?? 0}
          </div>
          <div className="text-[11px] text-[#647082] mt-2">
            {overview?.total_live_incidents ?? 0} live incident(s) logged
          </div>
        </div>
      </div>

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
          <div className="hud-panel p-4 flex-1">
            <div className="flex items-center justify-between border-b border-[#242832] pb-2.5 mb-3">
              <div className="flex items-center gap-2">
                <Wrench className="w-4 h-4 text-[#8B95A5]" />
                <span className="text-xs font-semibold text-white">Recent Incidents</span>
              </div>
              <button
                onClick={() => onNavigate('history')}
                className="text-[11px] font-medium text-[#38BDF8] hover:underline"
              >
                View log →
              </button>
            </div>

            {overview?.recent_incidents && overview.recent_incidents.length > 0 ? (
              <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
                {overview.recent_incidents.slice(0, 5).map((inc) => (
                  <div
                    key={inc.id}
                    className="p-2.5 rounded-md bg-[#0E1014] border border-[#242832] hover:border-[#343A48] transition-colors"
                  >
                    <div className="flex items-center justify-between font-mono text-[10px]">
                      <span
                        className={
                          inc.severity === 'CRITICAL'
                            ? 'text-[#EF4444] font-semibold'
                            : 'text-[#F59E0B] font-semibold'
                        }
                      >
                        {inc.severity}
                      </span>
                      <span className="text-[#647082]">
                        {inc.created_at.slice(0, 19).replace('T', ' ')}
                      </span>
                    </div>
                    <div className="text-xs font-medium text-white mt-1">{inc.scenario}</div>
                    <div className="text-[11px] text-[#8B95A5] mt-0.5 line-clamp-2">
                      {inc.summary}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="py-8 text-center rounded-md border border-dashed border-[#242832] bg-[#0E1014]/60">
                <AlertTriangle className="w-4 h-4 text-[#647082] mx-auto mb-1.5" />
                <div className="text-xs font-medium text-[#8B95A5]">No incidents recorded</div>
                <div className="text-[11px] text-[#647082] mt-0.5">
                  Run Live Monitoring or upload CSV telemetry
                </div>
              </div>
            )}
          </div>

          <div className="hud-panel p-4 flex-1">
            <div className="flex items-center gap-2 border-b border-[#242832] pb-2.5 mb-3">
              <Clock className="w-4 h-4 text-[#8B95A5]" />
              <span className="text-xs font-semibold text-white">Activity Timeline</span>
            </div>

            {overview?.recent_timeline && overview.recent_timeline.length > 0 ? (
              <div className="space-y-2.5 max-h-56 overflow-y-auto pr-1">
                {overview.recent_timeline.slice(0, 7).map((evt) => (
                  <div key={`${evt.kind}-${evt.id}`} className="flex gap-2.5 text-xs">
                    <div className="mt-1.5 w-1.5 h-1.5 rounded-full shrink-0 bg-[#38BDF8]" />
                    <div className="min-w-0 flex-1 border-b border-[#20242D] pb-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-medium text-[#E4E7EC] truncate">{evt.title}</span>
                        <span className="font-mono text-[10px] text-[#647082] shrink-0">
                          {evt.timestamp.slice(11, 19)}Z
                        </span>
                      </div>
                      <div className="text-[11px] text-[#8B95A5] truncate mt-0.5">
                        {evt.detail}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="py-6 text-center text-xs text-[#647082]">
                System initialized. Ready for telemetry ingestion.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};