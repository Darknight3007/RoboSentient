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
      setErrorMsg(err instanceof Error ? err.message : 'Failed to load SQLite history.');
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
    <div className="space-y-4">
      <div className="hud-panel px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#00D9FF]">
            MODULE LOG-04 // PERSISTENT SQLITE ARCHIVE
          </div>
          <h1 className="font-display text-xl font-bold tracking-wide text-white">
            MAINTENANCE & TELEMETRY ANALYSIS HISTORY
          </h1>
        </div>

        <div className="flex items-center gap-2">
          {(['ALL', 'csv', 'live'] as const).map((src) => (
            <button
              key={src}
              onClick={() => setFilterSource(src)}
              className={`px-3 py-1.5 border font-mono text-xs uppercase ${
                filterSource === src
                  ? 'border-[#00D9FF] bg-[#00D9FF]/15 text-white'
                  : 'border-[#223242] bg-[#111820] text-[#8FA4B8] hover:text-white'
              }`}
            >
              {src === 'ALL' ? 'ALL SOURCES' : src}
            </button>
          ))}
          <button
            onClick={() => void loadData()}
            className="px-3 py-1.5 border border-[#283B4E] bg-[#18232D] text-[#E6EDF5] hover:border-[#00D9FF] font-mono text-xs flex items-center gap-1.5"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>REFRESH</span>
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="p-3 border border-[#FF4545]/60 bg-[#FF4545]/10 text-[#FCA5A5] font-mono text-xs">
          {errorMsg}
        </div>
      )}

      {/* Telemetry Analysis Archive Table */}
      <div className="hud-panel p-4 overflow-x-auto">
        <div className="flex items-center gap-2 mb-3">
          <History className="w-4 h-4 text-[#00D9FF]" />
          <span className="font-mono text-xs font-semibold uppercase tracking-wider text-white">
            Stored Telemetry Analyses ({analyses.length})
          </span>
        </div>

        {analyses.length === 0 ? (
          <div className="py-10 text-center border border-dashed border-[#223242] font-mono text-xs text-[#6B8096]">
            No historical analyses stored yet. Upload a CSV or run an AI diagnosis snapshot from Live Monitoring.
          </div>
        ) : (
          <table className="w-full text-left font-mono text-xs border-collapse">
            <thead>
              <tr className="border-b border-[#223242] text-[#6B8096] text-[10px]">
                <th className="py-2 pr-3">ANALYSIS ID</th>
                <th className="py-2 px-2">SOURCE</th>
                <th className="py-2 px-2">DATASET / UNIT</th>
                <th className="py-2 px-2">READINGS</th>
                <th className="py-2 px-2">ANOMALIES</th>
                <th className="py-2 px-2">HEALTH</th>
                <th className="py-2 px-2">RISK</th>
                <th className="py-2 px-2">TIMESTAMP</th>
                <th className="py-2 pl-2 text-right">ACTIONS</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1A2633]">
              {analyses.map((item) => (
                <tr key={item.id} className="hover:bg-[#18232D]/50">
                  <td className="py-2.5 pr-3 text-[#00D9FF]">{item.id}</td>
                  <td className="py-2.5 px-2 uppercase text-[#B8C7D6]">{item.source_type}</td>
                  <td className="py-2.5 px-2 text-white max-w-[200px] truncate">
                    {item.filename || item.robot_id}
                  </td>
                  <td className="py-2.5 px-2 text-[#C6D4E1] tabular-nums">{item.total_readings}</td>
                  <td className="py-2.5 px-2 text-[#FFB020] tabular-nums">{item.abnormal_readings}</td>
                  <td className="py-2.5 px-2 text-white font-semibold tabular-nums">
                    {item.health_score.toFixed(1)}%
                  </td>
                  <td className="py-2.5 px-2">
                    <span
                      className={`px-2 py-0.5 border text-[10px] font-bold ${
                        item.risk_classification === 'CRITICAL'
                          ? 'border-[#FF4545]/60 text-[#FF4545] bg-[#FF4545]/10'
                          : item.risk_classification === 'HIGH'
                            ? 'border-[#FFB020]/60 text-[#FFB020] bg-[#FFB020]/10'
                            : item.risk_classification === 'MODERATE'
                              ? 'border-[#00D9FF]/60 text-[#00D9FF] bg-[#00D9FF]/10'
                              : 'border-[#39FF88]/50 text-[#39FF88] bg-[#39FF88]/10'
                      }`}
                    >
                      {item.risk_classification}
                    </span>
                  </td>
                  <td className="py-2.5 px-2 text-[#8FA4B8] whitespace-nowrap">
                    {item.created_at.slice(0, 19).replace('T', ' ')}Z
                  </td>
                  <td className="py-2.5 pl-2">
                    <div className="flex items-center justify-end gap-1.5">
                      <button
                        onClick={() => void handleInspect(item.id)}
                        disabled={busyId === item.id}
                        className="px-2 py-1 border border-[#00D9FF]/50 bg-[#00D9FF]/10 hover:bg-[#00D9FF]/20 text-[#00D9FF] text-[10px] flex items-center gap-1"
                        title="Open in File Intelligence Inspector"
                      >
                        {busyId === item.id ? (
                          <Loader2 className="w-3 h-3 animate-spin" />
                        ) : (
                          <Eye className="w-3 h-3" />
                        )}
                        <span>INSPECT</span>
                      </button>
                      <button
                        onClick={() => void handlePdf(item.id)}
                        disabled={busyId === `pdf-${item.id}`}
                        className="px-2 py-1 border border-[#39FF88]/50 bg-[#39FF88]/10 hover:bg-[#39FF88]/20 text-[#39FF88] text-[10px] flex items-center gap-1"
                        title="Generate & Download PDF Report"
                      >
                        <Download className="w-3 h-3" />
                        <span>PDF</span>
                      </button>
                      <button
                        onClick={() => void handleDelete(item.id)}
                        disabled={busyId === `del-${item.id}`}
                        className="p-1 border border-[#283B4E] hover:border-[#FF4545] text-[#8FA4B8] hover:text-[#FF4545]"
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

      {/* Live Monitoring Incidents Table */}
      <div className="hud-panel p-4 overflow-x-auto">
        <div className="flex items-center gap-2 mb-3">
          <Wrench className="w-4 h-4 text-[#FFB020]" />
          <span className="font-mono text-xs font-semibold uppercase tracking-wider text-white">
            Recorded Live Monitoring Fault Incidents ({incidents.length})
          </span>
        </div>

        {incidents.length === 0 ? (
          <div className="py-8 text-center border border-dashed border-[#223242] font-mono text-xs text-[#6B8096]">
            No live monitoring fault incidents logged yet.
          </div>
        ) : (
          <table className="w-full text-left font-mono text-xs border-collapse">
            <thead>
              <tr className="border-b border-[#223242] text-[#6B8096] text-[10px]">
                <th className="py-2 pr-3">INCIDENT ID</th>
                <th className="py-2 px-2">SCENARIO</th>
                <th className="py-2 px-2">SEVERITY</th>
                <th className="py-2 px-2">MIN HEALTH</th>
                <th className="py-2 px-2">PEAK TELEMETRY SUMMARY</th>
                <th className="py-2 pl-2">START TIME</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1A2633]">
              {incidents.map((inc) => (
                <tr key={inc.id} className="hover:bg-[#18232D]/50">
                  <td className="py-2 pr-3 text-[#00D9FF]">{inc.id}</td>
                  <td className="py-2 px-2 text-white">{inc.scenario}</td>
                  <td className="py-2 px-2">
                    <span
                      className={
                        inc.severity === 'CRITICAL' ? 'text-[#FF4545] font-bold' : 'text-[#FFB020] font-bold'
                      }
                    >
                      {inc.severity}
                    </span>
                  </td>
                  <td className="py-2 px-2 text-white tabular-nums">{inc.min_health_score.toFixed(1)}%</td>
                  <td className="py-2 px-2 text-[#B8C7D6]">{inc.summary}</td>
                  <td className="py-2 pl-2 text-[#8FA4B8] whitespace-nowrap">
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
