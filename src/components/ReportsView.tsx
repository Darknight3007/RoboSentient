import React, { useEffect, useState } from 'react';
import { Download, FileText, RefreshCw } from 'lucide-react';
import { apiClient, triggerFileDownload } from '../api/client';
import type { ReportMeta } from '../types/telemetry';

interface ReportsViewProps {
  refreshToken: number;
}

export const ReportsView: React.FC<ReportsViewProps> = ({ refreshToken }) => {
  const [reports, setReports] = useState<ReportMeta[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadReports = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await apiClient.listReports();
      setReports(res.items);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to load generated reports.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadReports();
  }, [refreshToken]);

  return (
    <div className="space-y-4">
      <div className="hud-panel px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#00D9FF]">
            MODULE RPT-05 // ENGINEERING PDF REPORT ARCHIVE
          </div>
          <h1 className="font-display text-xl font-bold tracking-wide text-white">
            MAINTENANCE REPORTS
          </h1>
        </div>
        <button
          onClick={() => void loadReports()}
          className="px-3 py-1.5 border border-[#283B4E] bg-[#18232D] hover:border-[#00D9FF] text-[#E6EDF5] font-mono text-xs flex items-center gap-1.5"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>REFRESH ARCHIVE</span>
        </button>
      </div>

      {errorMsg && (
        <div className="p-3 border border-[#FF4545]/60 bg-[#FF4545]/10 text-[#FCA5A5] font-mono text-xs">
          {errorMsg}
        </div>
      )}

      <div className="hud-panel p-4 overflow-x-auto">
        <div className="flex items-center gap-2 mb-3">
          <FileText className="w-4 h-4 text-[#00D9FF]" />
          <span className="font-mono text-xs font-semibold uppercase tracking-wider text-white">
            Generated Engineering PDF Reports ({reports.length})
          </span>
        </div>

        {reports.length === 0 ? (
          <div className="py-12 text-center border border-dashed border-[#223242] font-mono text-xs text-[#6B8096]">
            No PDF maintenance reports generated yet. Generate one from File Intelligence or Live Monitoring.
          </div>
        ) : (
          <table className="w-full text-left font-mono text-xs border-collapse">
            <thead>
              <tr className="border-b border-[#223242] text-[#6B8096] text-[10px]">
                <th className="py-2 pr-3">REPORT ID</th>
                <th className="py-2 px-2">TITLE</th>
                <th className="py-2 px-2">UNIT</th>
                <th className="py-2 px-2">SOURCE</th>
                <th className="py-2 px-2">HEALTH</th>
                <th className="py-2 px-2">RISK</th>
                <th className="py-2 px-2">GENERATED UTC</th>
                <th className="py-2 pl-2 text-right">DOWNLOAD</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1A2633]">
              {reports.map((r) => (
                <tr key={r.id} className="hover:bg-[#18232D]/50">
                  <td className="py-2.5 pr-3 text-[#00D9FF]">{r.id}</td>
                  <td className="py-2.5 px-2 text-white">{r.title}</td>
                  <td className="py-2.5 px-2 text-[#B8C7D6]">{r.robot_id}</td>
                  <td className="py-2.5 px-2 uppercase text-[#8FA4B8]">{r.source_type}</td>
                  <td className="py-2.5 px-2 text-white font-semibold tabular-nums">
                    {r.health_score.toFixed(1)}%
                  </td>
                  <td className="py-2.5 px-2">
                    <span
                      className={`px-2 py-0.5 border text-[10px] font-bold ${
                        r.risk_classification === 'CRITICAL'
                          ? 'border-[#FF4545]/60 text-[#FF4545] bg-[#FF4545]/10'
                          : r.risk_classification === 'HIGH'
                            ? 'border-[#FFB020]/60 text-[#FFB020] bg-[#FFB020]/10'
                            : r.risk_classification === 'MODERATE'
                              ? 'border-[#00D9FF]/60 text-[#00D9FF] bg-[#00D9FF]/10'
                              : 'border-[#39FF88]/50 text-[#39FF88] bg-[#39FF88]/10'
                      }`}
                    >
                      {r.risk_classification}
                    </span>
                  </td>
                  <td className="py-2.5 px-2 text-[#8FA4B8] whitespace-nowrap">
                    {r.created_at.slice(0, 19).replace('T', ' ')}Z
                  </td>
                  <td className="py-2.5 pl-2 text-right">
                    <button
                      onClick={() =>
                        triggerFileDownload(`/api/reports/${encodeURIComponent(r.id)}/download`, r.filename)
                      }
                      className="px-3 py-1 border border-[#00D9FF] bg-[#00D9FF]/15 hover:bg-[#00D9FF]/25 text-white text-[11px] inline-flex items-center gap-1.5"
                    >
                      <Download className="w-3.5 h-3.5 text-[#39FF88]" />
                      <span>PDF</span>
                    </button>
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
