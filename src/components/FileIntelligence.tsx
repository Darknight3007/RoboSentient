import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Cpu,
  Download,
  FileSpreadsheet,
  FileWarning,
  Loader2,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import { apiClient, triggerFileDownload } from '../api/client';
import type { AnalysisRecord } from '../types/telemetry';
import { DiagnosisPanel } from './DiagnosisPanel';
import { PlotlySensorCharts } from './PlotlySensorCharts';

interface FileIntelligenceProps {
  activeAnalysis: AnalysisRecord | null;
  onAnalysisComplete: (record: AnalysisRecord) => void;
  onReportGenerated: () => void;
}

function formatBytes(bytes?: number): string {
  if (!bytes) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export const FileIntelligence: React.FC<FileIntelligenceProps> = ({
  activeAnalysis,
  onAnalysisComplete,
  onReportGenerated,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = useState(false);
  const [selectedFile, setSelectedFile] = useState<{ name: string; size: number } | null>(null);
  const [uploadProgress, setUploadProgress] = useState<number>(0);
  const [uploading, setUploading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [generatingPdf, setGeneratingPdf] = useState(false);

  const handleFile = async (file: File) => {
    setErrorMsg(null);
    setSelectedFile({ name: file.name, size: file.size });
    if (!file.name.toLowerCase().endsWith('.csv')) {
      setErrorMsg('Validation error: Only .csv telemetry files are supported.');
      return;
    }

    setUploading(true);
    setUploadProgress(5);
    try {
      const result = await apiClient.uploadCsvWithProgress(file, (pct) => {
        setUploadProgress(Math.max(10, pct));
      });
      setUploadProgress(100);
      onAnalysisComplete(result);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to analyze CSV file.');
      setUploadProgress(0);
    } finally {
      setUploading(false);
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      void handleFile(file);
    }
  };

  const handleDownloadPdf = async () => {
    if (!activeAnalysis) return;
    setGeneratingPdf(true);
    try {
      const res = await apiClient.generateReport('analysis', activeAnalysis.id);
      triggerFileDownload(res.download_url, res.report.filename);
      onReportGenerated();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to generate PDF report.');
    } finally {
      setGeneratingPdf(false);
    }
  };

  const validationBadge = errorMsg
    ? { label: 'Invalid', cls: 'border-[#EF4444]/40 bg-[#EF4444]/10 text-[#EF4444]' }
    : activeAnalysis?.data_quality.validation_status === 'VALID_WITH_WARNINGS'
      ? { label: 'Valid with Warnings', cls: 'border-[#F59E0B]/40 bg-[#F59E0B]/10 text-[#F59E0B]' }
      : activeAnalysis
        ? { label: 'Validated', cls: 'border-[#22C55E]/40 bg-[#22C55E]/10 text-[#22C55E]' }
        : { label: 'Awaiting Input', cls: 'border-[#2C3240] bg-[#191C23] text-[#8B95A5]' };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-1">
        <div>
          <h1 className="text-lg font-semibold text-white tracking-tight">
            File Intelligence
          </h1>
          <p className="text-xs text-[#8B95A5] mt-0.5">
            Upload CSV telemetry for data validation, anomaly detection, and root-cause diagnostics
          </p>
        </div>

        <div className="flex items-center gap-2">
          <a
            href={apiClient.getSampleCsvUrl()}
            download="RB-001-sample-telemetry.csv"
            className="px-3 py-1.5 rounded-md bg-[#191C23] border border-[#2C3240] hover:bg-[#20242E] hover:border-[#3A4150] text-[#E4E7EC] text-xs font-medium flex items-center gap-1.5 transition-colors"
          >
            <Download className="w-3.5 h-3.5 text-[#38BDF8]" />
            <span>Sample CSV</span>
          </a>

          {activeAnalysis && (
            <button
              onClick={handleDownloadPdf}
              disabled={generatingPdf}
              className="px-3 py-1.5 rounded-md bg-[#38BDF8] hover:bg-[#52C8FA] text-[#0C0D10] text-xs font-semibold flex items-center gap-1.5 transition-colors disabled:opacity-50"
            >
              {generatingPdf ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Download className="w-3.5 h-3.5" />
              )}
              <span>Export PDF</span>
            </button>
          )}
        </div>
      </div>

      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        className={`hud-panel p-5 border-2 border-dashed transition-colors ${
          dragging
            ? 'border-[#38BDF8] bg-[#38BDF8]/5'
            : 'border-[#2C3240] bg-[#111318] hover:border-[#3A4150]'
        }`}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept=".csv,text/csv"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void handleFile(f);
            e.target.value = '';
          }}
        />

        <div className="flex flex-col lg:flex-row items-center justify-between gap-5">
          <div className="flex items-start gap-4">
            <div className="w-11 h-11 shrink-0 rounded-md bg-[#191C23] border border-[#2C3240] flex items-center justify-center">
              {uploading ? (
                <Loader2 className="w-5 h-5 text-[#38BDF8] animate-spin" />
              ) : (
                <Upload className="w-5 h-5 text-[#38BDF8]" />
              )}
            </div>
            <div>
              <h2 className="text-sm font-semibold text-white">
                Upload Robot Telemetry CSV
              </h2>
              <p className="text-xs text-[#8B95A5] mt-0.5">
                Drag and drop a sensor log file here, or browse from your computer.
              </p>
              <div className="mt-2.5 flex flex-wrap items-center gap-2 font-mono text-[11px] text-[#647082]">
                <span className="px-2 py-0.5 rounded bg-[#13151A] border border-[#242832] text-[#94A0B2]">
                  Required: timestamp, temperature, vibration, rpm, current
                </span>
                <span className="px-2 py-0.5 rounded bg-[#13151A] border border-[#242832]">
                  Optional: robot_id, load_percentage, fault_label
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-col items-stretch sm:items-end gap-2 w-full lg:w-auto">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={uploading}
              className="px-4 py-2 rounded-md bg-[#38BDF8] text-[#0C0D10] hover:bg-[#52C8FA] text-xs font-semibold flex items-center justify-center gap-2 transition-colors disabled:opacity-50"
            >
              <FileSpreadsheet className="w-4 h-4" />
              <span>{uploading ? 'Processing Telemetry...' : 'Browse Files'}</span>
            </button>

            <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
              <span className={`px-2 py-0.5 rounded border ${validationBadge.cls}`}>
                {validationBadge.label}
              </span>
              {(selectedFile || activeAnalysis?.filename) && (
                <span className="px-2 py-0.5 rounded bg-[#13151A] border border-[#242832] text-[#94A0B2]">
                  {selectedFile?.name || activeAnalysis?.filename} (
                  {formatBytes(selectedFile?.size ?? activeAnalysis?.file_size_bytes)})
                </span>
              )}
            </div>
          </div>
        </div>

        {(uploading || uploadProgress > 0) && (
          <div className="mt-4 pt-3 border-t border-[#242832]">
            <div className="flex justify-between font-mono text-[11px] text-[#8B95A5] mb-1.5">
              <span>
                {uploading
                  ? uploadProgress < 100
                    ? 'Uploading sensor stream...'
                    : 'Running validation, Isolation Forest & diagnostics...'
                  : 'Telemetry pipeline complete'}
              </span>
              <span className="text-[#38BDF8]">{uploadProgress}%</span>
            </div>
            <div className="h-1.5 rounded-full bg-[#0C0D10] overflow-hidden">
              <div
                className="h-full rounded-full bg-[#38BDF8] transition-all duration-200"
                style={{ width: `${uploadProgress}%` }}
              />
            </div>
          </div>
        )}

        {errorMsg && (
          <div className="mt-4 px-3.5 py-2.5 rounded-md border border-[#EF4444]/40 bg-[#EF4444]/10 text-[#FCA5A5] text-xs flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-[#EF4444] shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}
      </div>

      {activeAnalysis && (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-3">
            <div className="hud-panel p-3.5">
              <div className="text-[11px] font-medium text-[#8B95A5]">Total Readings</div>
              <div className="font-mono text-2xl font-semibold text-white mt-1.5 tabular-nums">
                {activeAnalysis.total_readings.toLocaleString()}
              </div>
              <div className="font-mono text-[11px] text-[#647082] mt-1">
                Span {activeAnalysis.data_quality.time_span_seconds}s ({activeAnalysis.data_quality.median_sampling_interval_sec}s cadence)
              </div>
            </div>

            <div className="hud-panel p-3.5">
              <div className="text-[11px] font-medium text-[#8B95A5]">Abnormal Readings</div>
              <div className="font-mono text-2xl font-semibold text-[#F59E0B] mt-1.5 tabular-nums">
                {activeAnalysis.abnormal_readings.toLocaleString()}
              </div>
              <div className="font-mono text-[11px] text-[#647082] mt-1">
                {((100 * activeAnalysis.abnormal_readings) / Math.max(1, activeAnalysis.total_readings)).toFixed(1)}% of dataset
              </div>
            </div>

            <div className="hud-panel p-3.5">
              <div className="text-[11px] font-medium text-[#8B95A5]">Health Score</div>
              <div
                className={`font-mono text-2xl font-semibold mt-1.5 tabular-nums ${
                  activeAnalysis.health_score < 40
                    ? 'text-[#EF4444]'
                    : activeAnalysis.health_score < 65
                      ? 'text-[#F59E0B]'
                      : activeAnalysis.health_score < 85
                        ? 'text-[#38BDF8]'
                        : 'text-[#22C55E]'
                }`}
              >
                {activeAnalysis.health_score.toFixed(1)}{' '}
                <span className="text-xs font-normal text-[#647082]">/ 100</span>
              </div>
              <div className="font-mono text-[11px] text-[#647082] mt-1">
                Status: {activeAnalysis.operating_status}
              </div>
            </div>

            <div className="hud-panel p-3.5">
              <div className="text-[11px] font-medium text-[#8B95A5]">Risk Classification</div>
              <div className="mt-2">
                <span
                  className={`inline-flex items-center px-2.5 py-0.5 rounded border font-mono text-xs font-semibold ${
                    activeAnalysis.risk_classification === 'CRITICAL'
                      ? 'border-[#EF4444]/40 bg-[#EF4444]/10 text-[#EF4444]'
                      : activeAnalysis.risk_classification === 'HIGH'
                        ? 'border-[#F59E0B]/40 bg-[#F59E0B]/10 text-[#F59E0B]'
                        : activeAnalysis.risk_classification === 'MODERATE'
                          ? 'border-[#38BDF8]/40 bg-[#38BDF8]/10 text-[#38BDF8]'
                          : 'border-[#22C55E]/40 bg-[#22C55E]/10 text-[#22C55E]'
                  }`}
                >
                  {activeAnalysis.risk_classification}
                </span>
              </div>
              <div className="font-mono text-[11px] text-[#647082] mt-2">
                {activeAnalysis.abnormal_intervals.length} abnormal interval(s)
              </div>
            </div>

            <div className="hud-panel p-3.5">
              <div className="text-[11px] font-medium text-[#8B95A5]">Isolation Forest</div>
              <div className="font-mono text-2xl font-semibold text-[#38BDF8] mt-1.5 tabular-nums">
                {activeAnalysis.ml_summary.isolation_forest.anomalies_detected}
              </div>
              <div className="font-mono text-[11px] text-[#647082] mt-1">
                {activeAnalysis.ml_summary.isolation_forest.anomaly_rate_pct}% multivariate outliers
              </div>
            </div>
          </div>

          {activeAnalysis.telemetry_series && (
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2 px-0.5">
                <span className="text-xs font-semibold text-white">
                  Telemetry Waveforms
                </span>
                <span className="font-mono text-[11px] text-[#647082]">
                  {activeAnalysis.telemetry_series.downsampled
                    ? `Shaded bands mark abnormal intervals · Preserved all anomalies across ${activeAnalysis.telemetry_series.original_count} points`
                    : 'Shaded bands mark abnormal intervals'}
                </span>
              </div>
              <PlotlySensorCharts
                timestamps={activeAnalysis.telemetry_series.timestamps}
                temperature={activeAnalysis.telemetry_series.temperature}
                vibration={activeAnalysis.telemetry_series.vibration}
                rpm={activeAnalysis.telemetry_series.rpm}
                current={activeAnalysis.telemetry_series.current}
                severities={activeAnalysis.telemetry_series.severity}
                thresholds={activeAnalysis.ml_summary.thresholds_applied}
                abnormalIntervals={activeAnalysis.abnormal_intervals}
              />
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-6 hud-panel p-4 space-y-3">
              <div className="flex items-center justify-between border-b border-[#242832] pb-2.5">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-[#22C55E]" />
                  <span className="text-xs font-semibold text-white">
                    Data Quality Audit
                  </span>
                </div>
                <span className={`px-2 py-0.5 rounded border font-mono text-[10px] ${validationBadge.cls}`}>
                  {activeAnalysis.data_quality.validation_status}
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 font-mono text-xs">
                <div className="p-2.5 rounded-md bg-[#0E1014] border border-[#242832]">
                  <div className="text-[10px] text-[#647082]">Raw Rows</div>
                  <div className="text-white font-semibold mt-0.5">
                    {activeAnalysis.data_quality.raw_rows}
                  </div>
                </div>
                <div className="p-2.5 rounded-md bg-[#0E1014] border border-[#242832]">
                  <div className="text-[10px] text-[#647082]">Duplicates</div>
                  <div className="text-white font-semibold mt-0.5">
                    {activeAnalysis.data_quality.duplicate_rows}
                  </div>
                </div>
                <div className="p-2.5 rounded-md bg-[#0E1014] border border-[#242832]">
                  <div className="text-[10px] text-[#647082]">Invalid Rows</div>
                  <div className="text-[#F59E0B] font-semibold mt-0.5">
                    {activeAnalysis.data_quality.invalid_rows_total}
                  </div>
                </div>
                <div className="p-2.5 rounded-md bg-[#0E1014] border border-[#242832]">
                  <div className="text-[10px] text-[#647082]">Interpolated</div>
                  <div className="text-white font-semibold mt-0.5">
                    {activeAnalysis.data_quality.interpolated_values_count}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 text-[11px] font-mono">
                <div className="p-2.5 rounded-md bg-[#0E1014] border border-[#242832]">
                  <div className="text-[#647082] mb-1.5">Missing / Unparseable</div>
                  {Object.entries(activeAnalysis.data_quality.missing_values_by_column).map(([k, v]) => (
                    <div key={k} className="flex justify-between text-[#94A0B2] py-0.5">
                      <span>{k}</span>
                      <span className={v > 0 ? 'text-[#F59E0B]' : 'text-[#22C55E]'}>{v}</span>
                    </div>
                  ))}
                </div>
                <div className="p-2.5 rounded-md bg-[#0E1014] border border-[#242832]">
                  <div className="text-[#647082] mb-1.5">Out-of-Range Readings</div>
                  {Object.entries(activeAnalysis.data_quality.invalid_readings_by_sensor).map(([k, v]) => (
                    <div key={k} className="flex justify-between text-[#94A0B2] py-0.5">
                      <span>{k}</span>
                      <span className={v > 0 ? 'text-[#EF4444]' : 'text-[#22C55E]'}>{v}</span>
                    </div>
                  ))}
                </div>
              </div>

              {activeAnalysis.data_quality.validation_notes.length > 0 && (
                <div className="space-y-1.5 text-xs text-[#FDE68A] bg-[#F59E0B]/10 border border-[#F59E0B]/30 rounded-md p-2.5">
                  {activeAnalysis.data_quality.validation_notes.map((n, i) => (
                    <div key={i} className="flex items-start gap-2">
                      <FileWarning className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[#F59E0B]" />
                      <span>{n}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="lg:col-span-6 hud-panel p-4 space-y-3">
              <div className="flex items-center justify-between border-b border-[#242832] pb-2.5">
                <div className="flex items-center gap-2">
                  <Cpu className="w-4 h-4 text-[#38BDF8]" />
                  <span className="text-xs font-semibold text-white">
                    Affected Components & ML Models
                  </span>
                </div>
                <span className="font-mono text-[10px] text-[#647082]">
                  Unit {activeAnalysis.robot_id}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {activeAnalysis.affected_components.map((comp) => (
                  <div
                    key={comp.component_id}
                    className="p-2.5 rounded-md bg-[#0E1014] border border-[#242832]"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[10px] text-[#38BDF8]">
                        {comp.component_id}
                      </span>
                      <span
                        className={`font-mono text-[10px] font-semibold ${
                          comp.status === 'CRITICAL'
                            ? 'text-[#EF4444]'
                            : comp.status === 'WARNING'
                              ? 'text-[#F59E0B]'
                              : 'text-[#22C55E]'
                        }`}
                      >
                        {comp.status}
                      </span>
                    </div>
                    <div className="text-xs font-medium text-white mt-0.5">{comp.name}</div>
                    <div className="font-mono text-[11px] text-[#8B95A5] mt-1 flex justify-between">
                      <span>
                        Mean {comp.mean_value} {comp.unit}
                      </span>
                      <span>{comp.trend_direction}</span>
                    </div>
                    <div className="font-mono text-[10px] text-[#647082] mt-0.5">
                      Warn: {comp.warning_count} · Crit: {comp.critical_count}
                    </div>
                  </div>
                ))}
              </div>

              <div className="p-3 rounded-md bg-[#0E1014] border border-[#242832] text-xs space-y-1">
                <div className="flex items-center justify-between font-mono text-[11px]">
                  <span className="text-[#8B95A5]">Supervised Random Forest</span>
                  <span
                    className={
                      activeAnalysis.ml_summary.random_forest.executed
                        ? 'text-[#22C55E] font-semibold'
                        : 'text-[#F59E0B] font-semibold'
                    }
                  >
                    {activeAnalysis.ml_summary.random_forest.status}
                  </span>
                </div>
                <div className="text-[#94A0B2] text-[11px]">
                  {activeAnalysis.ml_summary.random_forest.reason}
                </div>
                {activeAnalysis.ml_summary.random_forest.executed && (
                  <div className="font-mono text-[11px] text-[#22C55E] pt-1">
                    Holdout Accuracy:{' '}
                    {(activeAnalysis.ml_summary.random_forest.accuracy! * 100).toFixed(1)}% · Macro
                    F1: {activeAnalysis.ml_summary.random_forest.f1_macro?.toFixed(3)}
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
            <div className="xl:col-span-6 hud-panel p-4 overflow-x-auto">
              <div className="text-xs font-semibold text-white mb-3">
                Statistical & Trend Metrics
              </div>
              <table className="w-full text-left font-mono text-xs border-collapse">
                <thead>
                  <tr className="border-b border-[#242832] text-[#647082] text-[10px]">
                    <th className="py-2 pr-3 font-medium">SENSOR</th>
                    <th className="py-2 px-2 font-medium">MEAN</th>
                    <th className="py-2 px-2 font-medium">MIN</th>
                    <th className="py-2 px-2 font-medium">MAX</th>
                    <th className="py-2 px-2 font-medium">P95</th>
                    <th className="py-2 px-2 font-medium">SLOPE/100</th>
                    <th className="py-2 pl-2 font-medium">TREND</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#20242D]">
                  {Object.entries(activeAnalysis.sensor_stats).map(([key, st]) => (
                    <tr key={key} className="hover:bg-[#191C23] tabular-nums">
                      <td className="py-2 pr-3 text-white font-medium">
                        {st.label} <span className="text-[#647082]">({st.unit})</span>
                      </td>
                      <td className="py-2 px-2 text-[#C6D0DC]">{st.mean.toFixed(2)}</td>
                      <td className="py-2 px-2 text-[#8B95A5]">{st.min.toFixed(2)}</td>
                      <td className="py-2 px-2 text-white">{st.max.toFixed(2)}</td>
                      <td className="py-2 px-2 text-[#38BDF8]">{st.p95.toFixed(2)}</td>
                      <td className="py-2 px-2 text-[#94A0B2]">
                        {st.slope_per_100_samples >= 0 ? '+' : ''}
                        {st.slope_per_100_samples.toFixed(2)}
                      </td>
                      <td
                        className={`py-2 pl-2 font-semibold ${
                          st.trend_direction === 'RISING'
                            ? 'text-[#F59E0B]'
                            : st.trend_direction === 'FALLING'
                              ? 'text-[#38BDF8]'
                              : 'text-[#22C55E]'
                        }`}
                      >
                        {st.trend_direction}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="xl:col-span-6 hud-panel p-4 overflow-x-auto">
              <div className="text-xs font-semibold text-white mb-3">
                Abnormal Time Intervals ({activeAnalysis.abnormal_intervals.length})
              </div>
              {activeAnalysis.abnormal_intervals.length === 0 ? (
                <div className="py-8 text-center rounded-md border border-dashed border-[#242832] text-xs text-[#22C55E] flex flex-col items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>No abnormal time intervals detected across uploaded telemetry.</span>
                </div>
              ) : (
                <table className="w-full text-left font-mono text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-[#242832] text-[#647082] text-[10px]">
                      <th className="py-2 pr-2 font-medium">SEVERITY</th>
                      <th className="py-2 px-2 font-medium">WINDOW (UTC)</th>
                      <th className="py-2 px-2 font-medium">PTS / DUR</th>
                      <th className="py-2 px-2 font-medium">PEAK T / V / I</th>
                      <th className="py-2 pl-2 font-medium">TRIGGERS</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#20242D]">
                    {activeAnalysis.abnormal_intervals.map((iv, idx) => (
                      <tr key={idx} className="hover:bg-[#191C23]">
                        <td className="py-2 pr-2">
                          <span
                            className={`px-1.5 py-0.5 rounded border text-[10px] font-semibold ${
                              iv.severity === 'CRITICAL'
                                ? 'border-[#EF4444]/40 text-[#EF4444] bg-[#EF4444]/10'
                                : iv.severity === 'WARNING'
                                  ? 'border-[#F59E0B]/40 text-[#F59E0B] bg-[#F59E0B]/10'
                                  : 'border-[#38BDF8]/40 text-[#38BDF8] bg-[#38BDF8]/10'
                            }`}
                          >
                            {iv.severity}
                          </span>
                        </td>
                        <td className="py-2 px-2 text-[#C6D0DC] whitespace-nowrap">
                          {iv.start_time.slice(11, 19)} → {iv.end_time.slice(11, 19)}
                        </td>
                        <td className="py-2 px-2 text-[#8B95A5] whitespace-nowrap">
                          {iv.reading_count} ({iv.duration_seconds}s)
                        </td>
                        <td className="py-2 px-2 text-white whitespace-nowrap">
                          {iv.peak_temperature}°C / {iv.peak_vibration}mm/s / {iv.peak_current}A
                        </td>
                        <td className="py-2 pl-2 text-[#8B95A5] text-[11px] max-w-[180px] truncate">
                          {iv.triggers.join(', ')}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>

          <DiagnosisPanel diagnosis={activeAnalysis.ai_diagnosis} />
        </>
      )}
    </div>
  );
};