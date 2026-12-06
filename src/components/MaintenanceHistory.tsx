import React, { useEffect, useState } from 'react';
import { Download, Eye, History, Loader2, RefreshCw, Trash2, Wrench } from 'lucide-react';
import { apiClient, triggerFileDownload } from '../api/client';
import type { AnalysisRecord, LiveIncident } from '../types/telemetry';

interface MaintenanceHistoryProps {
  onInspectAnalysis: (record: AnalysisRecord) => void;
  onReportGenerated: () => void;
}

export const MaintenanceHistory: React.FC<MaintenanceHistoryProps> = ({
  onInspectAnalysis,
  onReportGenerated,
}) => {
  const [analyses, setAnalyses] = useState<AnalysisRecord[]>([]);
  const [incidents, setIncidents] = useState<LiveIncident[]>([]);
  const [filterSource, setFilterSource] = useState<'ALL' | 'csv' | 'live'>('ALL');
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadData = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const [aRes, iRes] = await Promise.all([
        apiClient.listAnalyses(filterSource === 'ALL' ? undefined : filterSource),
        apiClient.listIncidents(),
      ]);
      setAnalyses(aRes.items);
      setIncidents(iRes.items);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to load history.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, [filterSource]);

  const handleInspect = async (id: string) => {
    setBusyId(id);
    try {
      const full = await apiClient.getAnalysis(id);
      onInspectAnalysis(full);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to load analysis record.');
    } finally {
      setBusyId(null);
    }
  };

  const handlePdf = async (id: string) => {
    setBusyId(`pdf-${id}`);
    try {
      const res = await apiClient.generateReport('analysis', id);
      triggerFileDownload(res.download_url, res.report.filename);
      onReportGenerated();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'PDF generation failed.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (id: string) => {
    setBusyId(`del-${id}`);
    try {
      await apiClient.deleteAnalysis(id);
      setAnalyses((prev) => prev.filter((a) => a.id !== id));
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to delete record.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-1">
        <div>
          <h1 className="text-lg font-semibold text-white tracking-tight">
            Maintenance History
          </h1>
          <p className="text-xs text-[#8B95A5] mt-0.5">
            Persistent SQLite archive of telemetry analyses and live fault incidents
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center rounded-md bg-[#13151A] border border-[#242832] p-0.5">
            {(['ALL', 'csv', 'live'] as const).map((src) => (
              <button
                key={src}
                onClick={() => setFilterSource(src)}
                className={`px-2.5 py-1 rounded text-xs font-medium transition-colors ${
                  filterSource === src
                    ? 'bg-[#20242E] text-white'
                    : 'text-[#8B95A5] hover:text-white'
                }`}
              >
                {src === 'ALL' ? 'All' : src.toUpperCase()}
              </button>
            ))}
          </div>
          <button
            onClick={() => void loadData()}
            className="px-3 py-1.5 rounded-md border border-[#2C3240] bg-[#191C23] text-[#E4E7EC] hover:bg-[#20242E] hover:border-[#3A4150] text-xs font-medium flex items-center gap-1.5 transition-colors"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-[#8B95A5] ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="px-3.5 py-2.5 rounded-md border border-[#EF4444]/40 bg-[#EF4444]/10 text-[#FCA5A5] text-xs">
          {errorMsg}
        </div>
      )}

      <div className="hud-panel p-4 overflow-x-auto">
        <div className="flex items-center gap-2 mb-3">
          <History className="w-4 h-4 text-[#38BDF8]" />
          <span className="text-xs font-semibold text-white">
            Stored Telemetry Analyses ({analyses.length})
          </span>
        </div>

        {analyses.length === 0 ? (
          <div className="py-10 text-center rounded-md border border-dashed border-[#242832] text-xs text-[#647082]">
            No historical analyses stored yet. Upload a CSV or run a diagnostic snapshot from Live Monitoring.
          </div>
        ) : (
          <table className="w-full text-left font-mono text-xs border-collapse">
            <thead>
              <tr className="border-b border-[#242832] text-[#647082] text-[10px]">
                <th className="py-2 pr-3 font-medium">ANALYSIS ID</th>
                <th className="py-2 px-2 font-medium">SOURCE</th>
                <th className="py-2 px-2 font-medium">DATASET / UNIT</th>
                <th className="py-2 px-2 font-medium">READINGS</th>
                <th className="py-2 px-2 font-medium">ANOMALIES</th>
                <th className="py-2 px-2 font-medium">HEALTH</th>
                <th className="py-2 px-2 font-medium">RISK</th>
                <th className="py-2 px-2 font-medium">TIMESTAMP</th>
                <th className="py-2 pl-2 text-right font-medium">ACTIONS</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#20242D]">
              {analyses.map((item) => (
                <tr key={item.id} className="hover:bg-[#191C23]">
                  <td className="py-2.5 pr-3 text-[#38BDF8]">{item.id}</td>
                  <td className="py-2.5 px-2 uppercase text-[#94A0B2]">{item.source_type}</td>
                  <td className="py-2.5 px-2 text-white font-sans font-medium max-w-[200px] truncate">
                    {item.filename || item.robot_id}
                  </td>
                  <td className="py-2.5 px-2 text-[#C6D0DC] tabular-nums">{item.total_readings}</td>
                  <td className="py-2.5 px-2 text-[#F59E0B] tabular-nums">{item.abnormal_readings}</td>
                  <td className="py-2.5 px-2 text-white font-semibold tabular-nums">
                    {item.health_score.toFixed(1)}%
                  </td>
                  <td className="py-2.5 px-2">
                    <span
                      className={`px-2 py-0.5 rounded border text-[10px] font-semibold ${
                        item.risk_classification === 'CRITICAL'
                          ? 'border-[#EF4444]/40 text-[#EF4444] bg-[#EF4444]/10'
                          : item.risk_classification === 'HIGH'
                            ? 'border-[#F59E0B]/40 text-[#F59E0B] bg-[#F59E0B]/10'
                            : item.risk_classification === 'MODERATE'
                              ? 'border-[#38BDF8]/40 text-[#38BDF8] bg-[#38BDF8]/10'
                              : 'border-[#22C55E]/40 text-[#22C55E] bg-[#22C55E]/10'
                      }`}
                    >
                      {item.risk_classification}
                    </span>
                  </td>
                  <td className="py-2.5 px-2 text-[#8B95A5] whitespace-nowrap">
                    {item.created_at.slice(0, 19).replace('T', ' ')}Z
                  </td>
                  <td className="py-2.5 pl-2">
                    <div className="flex items-center justify-end gap-1.5">
                      <button
                        onClick={() => void handleInspect(item.id)}
                        disabled={busyId === item.id}
                        className="px-2 py-1 rounded border border-[#38BDF8]/40 bg-[#38BDF8]/10 hover:bg-[#38BDF8]/20 text-[#38BDF8] text-[10px] font-medium flex items-center gap-1 transition-colors"
                        title="Open in File Intelligence Inspector"
                      >
                        {busyId === item.id ? (
                          <Loader2 className="w-3 h-3 animate-spin" />
                        ) : (
                          <Eye className="w-3 h-3" />
                        )}
                        <span>Inspect</span>
                      </button>
                      <button
                        onClick={() => void handlePdf(item.id)}
                        disabled={busyId === `pdf-${item.id}`}
                        className="px-2 py-1 rounded border border-[#22C55E]/40 bg-[#22C55E]/10 hover:bg-[#22C55E]/20 text-[#22C55E] text-[10px] font-medium flex items-center gap-1 transition-colors"
                        title="Generate & Download PDF Report"
                      >
                        <Download className="w-3 h-3" />
                        <span>PDF</span>
                      </button>
                      <button
                        onClick={() => void handleDelete(item.id)}
                        disabled={busyId === `del-${item.id}`}
                        className="p-1 rounded border border-[#2C3240] hover:border-[#EF4444]/60 text-[#8B95A5] hover:text-[#EF4444] transition-colors"
                        title="Delete Analysis Record"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <div className="hud-panel p-4 overflow-x-auto">
        <div className="flex items-center gap-2 mb-3">
          <Wrench className="w-4 h-4 text-[#F59E0B]" />
          <span className="text-xs font-semibold text-white">
            Recorded Live Monitoring Incidents ({incidents.length})
          </span>
        </div>

        {incidents.length === 0 ? (
          <div className="py-8 text-center rounded-md border border-dashed border-[#242832] text-xs text-[#647082]">
            No live monitoring fault incidents logged yet.
          </div>
        ) : (
          <table className="w-full text-left font-mono text-xs border-collapse">
            <thead>
              <tr className="border-b border-[#242832] text-[#647082] text-[10px]">
                <th className="py-2 pr-3 font-medium">INCIDENT ID</th>
                <th className="py-2 px-2 font-medium">SCENARIO</th>
                <th className="py-2 px-2 font-medium">SEVERITY</th>
                <th className="py-2 px-2 font-medium">MIN HEALTH</th>
                <th className="py-2 px-2 font-medium">PEAK TELEMETRY SUMMARY</th>
                <th className="py-2 pl-2 font-medium">START TIME</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#20242D]">
              {incidents.map((inc) => (
                <tr key={inc.id} className="hover:bg-[#191C23]">
                  <td className="py-2.5 pr-3 text-[#38BDF8]">{inc.id}</td>
                  <td className="py-2.5 px-2 text-white font-sans font-medium">{inc.scenario}</td>
                  <td className="py-2.5 px-2">
                    <span
                      className={
                        inc.severity === 'CRITICAL'
                          ? 'text-[#EF4444] font-semibold'
                          : 'text-[#F59E0B] font-semibold'
                      }
                    >
                      {inc.severity}
                    </span>
                  </td>
                  <td className="py-2.5 px-2 text-white tabular-nums">
                    {inc.min_health_score.toFixed(1)}%
                  </td>
                  <td className="py-2.5 px-2 text-[#94A0B2] font-sans">{inc.summary}</td>
                  <td className="py-2.5 pl-2 text-[#8B95A5] whitespace-nowrap">
                    {inc.start_time.slice(0, 19).replace('T', ' ')}Z
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
};
