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
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-1">
        <div>
          <h1 className="text-lg font-semibold text-white tracking-tight">
            Maintenance Reports
          </h1>
          <p className="text-xs text-[#8B95A5] mt-0.5">
            Archive of exported PDF diagnostic and telemetry reports
          </p>
        </div>
        <button
          onClick={() => void loadReports()}
          className="px-3 py-1.5 rounded-md border border-[#2C3240] bg-[#191C23] hover:bg-[#20242E] hover:border-[#3A4150] text-[#E4E7EC] text-xs font-medium flex items-center gap-1.5 transition-colors"
        >
          <RefreshCw className={`w-3.5 h-3.5 text-[#8B95A5] ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      {errorMsg && (
        <div className="px-3.5 py-2.5 rounded-md border border-[#EF4444]/40 bg-[#EF4444]/10 text-[#FCA5A5] text-xs">
          {errorMsg}
        </div>
      )}

      <div className="hud-panel p-4 overflow-x-auto">
        <div className="flex items-center gap-2 mb-3">
          <FileText className="w-4 h-4 text-[#38BDF8]" />
          <span className="text-xs font-semibold text-white">
            Generated PDF Reports ({reports.length})
          </span>
        </div>

        {reports.length === 0 ? (
          <div className="py-12 text-center rounded-md border border-dashed border-[#242832] text-xs text-[#647082]">
            No PDF maintenance reports generated yet. Generate one from File Intelligence or Live Monitoring.
          </div>
        ) : (
          <table className="w-full text-left font-mono text-xs border-collapse">
            <thead>
              <tr className="border-b border-[#242832] text-[#647082] text-[10px]">
                <th className="py-2 pr-3 font-medium">REPORT ID</th>
                <th className="py-2 px-2 font-medium">TITLE</th>
                <th className="py-2 px-2 font-medium">UNIT</th>
                <th className="py-2 px-2 font-medium">SOURCE</th>
                <th className="py-2 px-2 font-medium">HEALTH</th>
                <th className="py-2 px-2 font-medium">RISK</th>
                <th className="py-2 px-2 font-medium">GENERATED UTC</th>
                <th className="py-2 pl-2 text-right font-medium">DOWNLOAD</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#20242D]">
              {reports.map((r) => (
                <tr key={r.id} className="hover:bg-[#191C23]">
                  <td className="py-2.5 pr-3 text-[#38BDF8]">{r.id}</td>
                  <td className="py-2.5 px-2 text-white font-sans font-medium">{r.title}</td>
                  <td className="py-2.5 px-2 text-[#94A0B2]">{r.robot_id}</td>
                  <td className="py-2.5 px-2 uppercase text-[#8B95A5]">{r.source_type}</td>
                  <td className="py-2.5 px-2 text-white font-semibold tabular-nums">
                    {r.health_score.toFixed(1)}%
                  </td>
                  <td className="py-2.5 px-2">
                    <span
                      className={`px-2 py-0.5 rounded border text-[10px] font-semibold ${
                        r.risk_classification === 'CRITICAL'
                          ? 'border-[#EF4444]/40 text-[#EF4444] bg-[#EF4444]/10'
                          : r.risk_classification === 'HIGH'
                            ? 'border-[#F59E0B]/40 text-[#F59E0B] bg-[#F59E0B]/10'
                            : r.risk_classification === 'MODERATE'
                              ? 'border-[#38BDF8]/40 text-[#38BDF8] bg-[#38BDF8]/10'
                              : 'border-[#22C55E]/40 text-[#22C55E] bg-[#22C55E]/10'
                      }`}
                    >
                      {r.risk_classification}
                    </span>
                  </td>
                  <td className="py-2.5 px-2 text-[#8B95A5] whitespace-nowrap">
                    {r.created_at.slice(0, 19).replace('T', ' ')}Z
                  </td>
                  <td className="py-2.5 pl-2 text-right">
                    <button
                      onClick={() =>
                        triggerFileDownload(`/api/reports/${encodeURIComponent(r.id)}/download`, r.filename)
                      }
                      className="px-2.5 py-1 rounded border border-[#38BDF8]/40 bg-[#38BDF8]/10 hover:bg-[#38BDF8]/20 text-[#38BDF8] text-[11px] font-medium inline-flex items-center gap-1.5 transition-colors"
                    >
                      <Download className="w-3.5 h-3.5" />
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