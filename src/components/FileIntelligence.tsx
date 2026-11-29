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
    ? { label: 'INVALID', cls: 'border-[#FF4545]/60 bg-[#FF4545]/10 text-[#FF4545]' }
    : activeAnalysis?.data_quality.validation_status === 'VALID_WITH_WARNINGS'
      ? { label: 'VALID WITH WARNINGS', cls: 'border-[#FFB020]/60 bg-[#FFB020]/10 text-[#FFB020]' }
      : activeAnalysis
        ? { label: 'VALIDATED', cls: 'border-[#39FF88]/50 bg-[#39FF88]/10 text-[#39FF88]' }
        : { label: 'AWAITING INPUT', cls: 'border-[#283B4E] bg-[#18232D] text-[#8FA4B8]' };

  return (
    <div className="space-y-4">
      {/* Module Header */}
      <div className="hud-panel px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#00D9FF]">
            MODULE CSV-02 // AUTONOMOUS TELEMETRY INGESTION & PREDICTIVE ML
          </div>
          <h1 className="font-display text-xl font-bold tracking-wide text-white">
            FILE INTELLIGENCE & FAILURE DIAGNOSTICS
          </h1>
        </div>

        <div className="flex items-center gap-2.5">
          <a
            href={apiClient.getSampleCsvUrl()}
            download="RB-001-sample-telemetry.csv"
            className="px-3.5 py-2 bg-[#18232D] border border-[#283B4E] hover:border-[#00D9FF] text-[#E6EDF5] font-mono text-xs flex items-center gap-2 transition-colors"
          >
            <Download className="w-3.5 h-3.5 text-[#00D9FF]" />
            <span>DOWNLOAD SAMPLE CSV</span>
          </a>

          {activeAnalysis && (
            <button
              onClick={handleDownloadPdf}
              disabled={generatingPdf}
              className="px-3.5 py-2 bg-[#00D9FF]/15 border border-[#00D9FF] hover:bg-[#00D9FF]/25 text-white font-mono text-xs flex items-center gap-2 transition-colors disabled:opacity-50"
            >
              {generatingPdf ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Download className="w-3.5 h-3.5 text-[#39FF88]" />
              )}
              <span>DOWNLOAD PDF REPORT</span>
            </button>
          )}
        </div>
      </div>

      {/* Drag and Drop CSV Upload Area */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        className={`hud-panel hud-corner p-6 border-2 border-dashed transition-colors ${
          dragging
            ? 'border-[#00D9FF] bg-[#00D9FF]/10'
            : 'border-[#283B4E] bg-[#0E151D] hover:border-[#00D9FF]/60'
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

        <div className="flex flex-col lg:flex-row items-center justify-between gap-6">
          <div className="flex items-start gap-4">
            <div className="w-14 h-14 shrink-0 bg-[#18232D] border border-[#00D9FF]/50 flex items-center justify-center shadow-hud-cyan">
              {uploading ? (
                <Loader2 className="w-7 h-7 text-[#00D9FF] animate-spin" />
              ) : (
                <Upload className="w-7 h-7 text-[#00D9FF]" />
              )}
            </div>
            <div>
              <h2 className="font-display text-2xl font-bold tracking-[0.08em] text-white">
                UPLOAD ROBOT TELEMETRY
              </h2>
              <p className="text-sm text-[#9EB2C6] mt-1">
                Drop your robotic sensor data here for autonomous maintenance analysis.
              </p>
              <div className="mt-3 flex flex-wrap items-center gap-2 font-mono text-[11px] text-[#6B8096]">
                <span className="px-2 py-0.5 bg-[#111820] border border-[#223242] text-[#B8C7D6]">
                  REQUIRED: timestamp, temperature, vibration, rpm, current
                </span>
                <span className="px-2 py-0.5 bg-[#111820] border border-[#223242]">
                  OPTIONAL: robot_id, load_percentage, fault_label
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-col items-stretch sm:items-end gap-2.5 w-full lg:w-auto">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={uploading}
              className="px-5 py-2.5 bg-[#00D9FF] text-[#090D12] hover:bg-[#33E3FF] font-mono text-xs font-bold tracking-wider uppercase flex items-center justify-center gap-2 transition-colors disabled:opacity-50"
            >
              <FileSpreadsheet className="w-4 h-4" />
              <span>{uploading ? 'PROCESSING TELEMETRY...' : 'BROWSE FILES'}</span>
            </button>

            <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
              <span className={`px-2 py-0.5 border ${validationBadge.cls}`}>
                STATUS: {validationBadge.label}
              </span>
              {(selectedFile || activeAnalysis?.filename) && (
                <span className="px-2 py-0.5 bg-[#111820] border border-[#223242] text-[#B8C7D6]">
                  {selectedFile?.name || activeAnalysis?.filename} (
                  {formatBytes(selectedFile?.size ?? activeAnalysis?.file_size_bytes)})
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Upload / Analysis Progress Bar */}
        {(uploading || uploadProgress > 0) && (
          <div className="mt-4 pt-3 border-t border-[#1D2A38]">
            <div className="flex justify-between font-mono text-[11px] text-[#8FA4B8] mb-1">
              <span>
                {uploading
                  ? uploadProgress < 100
                    ? 'UPLOADING SENSOR STREAM...'
                    : 'RUNNING PANDAS VALIDATION, ISOLATION FOREST & AI DIAGNOSIS...'
                  : 'TELEMETRY PIPELINE COMPLETE'}
              </span>
              <span className="text-[#00D9FF]">{uploadProgress}%</span>
            </div>
            <div className="h-1.5 bg-[#090D12] border border-[#223242]">
              <div
                className="h-full bg-[#00D9FF] transition-all duration-200"
                style={{ width: `${uploadProgress}%` }}
              />
            </div>
          </div>
        )}

        {errorMsg && (
          <div className="mt-4 p-3 border border-[#FF4545]/60 bg-[#FF4545]/10 text-[#FCA5A5] font-mono text-xs flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-[#FF4545] shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}
      </div>

      {/* Analysis Output */}
      {activeAnalysis && (
        <>
          {/* Predictive Failure Summary KPIs */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-3">
            <div className="hud-panel p-3.5">
              <div className="font-mono text-[10px] uppercase tracking-wider text-[#6B8096]">
                TOTAL SENSOR READINGS
              </div>
              <div className="font-mono text-2xl font-bold text-white mt-1 tabular-nums">
                {activeAnalysis.total_readings.toLocaleString()}
              </div>
              <div className="font-mono text-[11px] text-[#8FA4B8] mt-1">
                Span {activeAnalysis.data_quality.time_span_seconds}s ({activeAnalysis.data_quality.median_sampling_interval_sec}s cadence)
              </div>
            </div>

            <div className="hud-panel p-3.5">
              <div className="font-mono text-[10px] uppercase tracking-wider text-[#6B8096]">
                ABNORMAL READINGS
              </div>
              <div className="font-mono text-2xl font-bold text-[#FFB020] mt-1 tabular-nums">
                {activeAnalysis.abnormal_readings.toLocaleString()}
              </div>
              <div className="font-mono text-[11px] text-[#8FA4B8] mt-1">
                {((100 * activeAnalysis.abnormal_readings) / Math.max(1, activeAnalysis.total_readings)).toFixed(1)}% of dataset
              </div>
            </div>

            <div className="hud-panel p-3.5">
              <div className="font-mono text-[10px] uppercase tracking-wider text-[#6B8096]">
                ROBOT HEALTH SCORE
              </div>
              <div
                className={`font-mono text-2xl font-bold mt-1 tabular-nums ${
                  activeAnalysis.health_score < 40
                    ? 'text-[#FF4545]'
                    : activeAnalysis.health_score < 65
                      ? 'text-[#FFB020]'
                      : activeAnalysis.health_score < 85
                        ? 'text-[#00D9FF]'
                        : 'text-[#39FF88]'
                }`}
              >
                {activeAnalysis.health_score.toFixed(1)} / 100
              </div>
              <div className="font-mono text-[11px] text-[#8FA4B8] mt-1">
                Status: {activeAnalysis.operating_status}
              </div>
            </div>

            <div className="hud-panel p-3.5">
              <div className="font-mono text-[10px] uppercase tracking-wider text-[#6B8096]">
                RISK CLASSIFICATION
              </div>
              <div className="mt-1.5">
                <span
                  className={`inline-block px-2.5 py-0.5 border font-mono text-sm font-bold ${
                    activeAnalysis.risk_classification === 'CRITICAL'
                      ? 'border-[#FF4545] bg-[#FF4545]/15 text-[#FF4545]'
                      : activeAnalysis.risk_classification === 'HIGH'
                        ? 'border-[#FFB020] bg-[#FFB020]/15 text-[#FFB020]'
                        : activeAnalysis.risk_classification === 'MODERATE'
                          ? 'border-[#00D9FF] bg-[#00D9FF]/15 text-[#00D9FF]'
                          : 'border-[#39FF88] bg-[#39FF88]/15 text-[#39FF88]'
                  }`}
                >
                  {activeAnalysis.risk_classification}
                </span>
              </div>
              <div className="font-mono text-[11px] text-[#8FA4B8] mt-1.5">
                {activeAnalysis.abnormal_intervals.length} abnormal interval(s)
              </div>
            </div>

            <div className="hud-panel p-3.5">
              <div className="font-mono text-[10px] uppercase tracking-wider text-[#6B8096]">
                ISOLATION FOREST ML
              </div>
              <div className="font-mono text-2xl font-bold text-[#00D9FF] mt-1 tabular-nums">
                {activeAnalysis.ml_summary.isolation_forest.anomalies_detected}
              </div>
              <div className="font-mono text-[11px] text-[#8FA4B8] mt-1">
                {activeAnalysis.ml_summary.isolation_forest.anomaly_rate_pct}% multivariate outliers
              </div>
            </div>
          </div>

          {/* Interactive Plotly Charts */}
          {activeAnalysis.telemetry_series && (
            <div className="space-y-2">
              <div className="flex items-center justify-between px-1">
                <span className="font-mono text-xs uppercase tracking-wider text-[#00D9FF]">
                  INTERACTIVE TELEMETRY WAVEFORMS (SHADED BANDS = ABNORMAL INTERVALS)
                </span>
                {activeAnalysis.telemetry_series.downsampled && (
                  <span className="font-mono text-[10px] text-[#8FA4B8]">
                    Plot preserved all anomalies across {activeAnalysis.telemetry_series.original_count} points
                  </span>
                )}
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

          {/* Data Quality Summary & ML Transparency */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-6 hud-panel p-4 space-y-3">
              <div className="flex items-center justify-between border-b border-[#223242] pb-2">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-[#39FF88]" />
                  <span className="font-mono text-xs font-semibold uppercase tracking-wider text-white">
                    Data Quality Audit Summary
                  </span>
                </div>
                <span className={`px-2 py-0.5 border font-mono text-[10px] ${validationBadge.cls}`}>
                  {activeAnalysis.data_quality.validation_status}
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 font-mono text-xs">
                <div className="p-2 bg-[#0D131A] border border-[#1E2C3A]">
                  <div className="text-[10px] text-[#6B8096]">RAW ROWS</div>
                  <div className="text-white font-semibold mt-0.5">{activeAnalysis.data_quality.raw_rows}</div>
                </div>
                <div className="p-2 bg-[#0D131A] border border-[#1E2C3A]">
                  <div className="text-[10px] text-[#6B8096]">DUPLICATES</div>
                  <div className="text-white font-semibold mt-0.5">{activeAnalysis.data_quality.duplicate_rows}</div>
                </div>
                <div className="p-2 bg-[#0D131A] border border-[#1E2C3A]">
                  <div className="text-[10px] text-[#6B8096]">INVALID ROWS</div>
                  <div className="text-[#FFB020] font-semibold mt-0.5">
                    {activeAnalysis.data_quality.invalid_rows_total}
                  </div>
                </div>
                <div className="p-2 bg-[#0D131A] border border-[#1E2C3A]">
                  <div className="text-[10px] text-[#6B8096]">INTERPOLATED</div>
                  <div className="text-white font-semibold mt-0.5">
                    {activeAnalysis.data_quality.interpolated_values_count}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 text-[11px] font-mono">
                <div className="p-2.5 bg-[#0D131A] border border-[#1E2C3A]">
                  <div className="text-[#6B8096] mb-1">MISSING / UNPARSEABLE BY COL</div>
                  {Object.entries(activeAnalysis.data_quality.missing_values_by_column).map(([k, v]) => (
                    <div key={k} className="flex justify-between text-[#B8C7D6]">
                      <span>{k}</span>
                      <span className={v > 0 ? 'text-[#FFB020]' : 'text-[#39FF88]'}>{v}</span>
                    </div>
                  ))}
                </div>
                <div className="p-2.5 bg-[#0D131A] border border-[#1E2C3A]">
                  <div className="text-[#6B8096] mb-1">OUT-OF-RANGE SENSOR READINGS</div>
                  {Object.entries(activeAnalysis.data_quality.invalid_readings_by_sensor).map(([k, v]) => (
                    <div key={k} className="flex justify-between text-[#B8C7D6]">
                      <span>{k}</span>
                      <span className={v > 0 ? 'text-[#FF4545]' : 'text-[#39FF88]'}>{v}</span>
                    </div>
                  ))}
                </div>
              </div>

              {activeAnalysis.data_quality.validation_notes.length > 0 && (
                <div className="space-y-1 text-xs text-[#FDE68A] bg-[#FFB020]/10 border border-[#FFB020]/40 p-2.5">
                  {activeAnalysis.data_quality.validation_notes.map((n, i) => (
                    <div key={i} className="flex items-start gap-2">
                      <FileWarning className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[#FFB020]" />
                      <span>{n}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Affected Components + Random Forest Transparency */}
            <div className="lg:col-span-6 hud-panel p-4 space-y-3">
              <div className="flex items-center justify-between border-b border-[#223242] pb-2">
                <div className="flex items-center gap-2">
                  <Cpu className="w-4 h-4 text-[#00D9FF]" />
                  <span className="font-mono text-xs font-semibold uppercase tracking-wider text-white">
                    Affected Sensor Components & ML Models
                  </span>
                </div>
                <span className="font-mono text-[10px] text-[#6B8096]">UNIT {activeAnalysis.robot_id}</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {activeAnalysis.affected_components.map((comp) => (
                  <div key={comp.component_id} className="p-2.5 bg-[#0D131A] border border-[#223242]">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[10px] text-[#00D9FF]">{comp.component_id}</span>
                      <span
                        className={`font-mono text-[10px] font-bold ${
                          comp.status === 'CRITICAL'
                            ? 'text-[#FF4545]'
                            : comp.status === 'WARNING'
                              ? 'text-[#FFB020]'
                              : 'text-[#39FF88]'
                        }`}
                      >
                        {comp.status}
                      </span>
                    </div>
                    <div className="text-xs font-semibold text-white mt-0.5">{comp.name}</div>
                    <div className="font-mono text-[11px] text-[#8FA4B8] mt-1 flex justify-between">
                      <span>
                        Mean {comp.mean_value} {comp.unit}
                      </span>
                      <span>Trend: {comp.trend_direction}</span>
                    </div>
                    <div className="font-mono text-[10px] text-[#6B8096] mt-0.5">
                      Warn: {comp.warning_count} | Crit: {comp.critical_count}
                    </div>
                  </div>
                ))}
              </div>

              {/* Random Forest Honesty Card */}
              <div className="p-3 bg-[#0D131A] border border-[#223242] text-xs space-y-1">
                <div className="flex items-center justify-between font-mono">
                  <span className="text-[#8FA4B8]">SUPERVISED RANDOM FOREST CLASSIFIER</span>
                  <span
                    className={
                      activeAnalysis.ml_summary.random_forest.executed
                        ? 'text-[#39FF88] font-bold'
                        : 'text-[#FFB020] font-bold'
                    }
                  >
                    {activeAnalysis.ml_summary.random_forest.status}
                  </span>
                </div>
                <div className="text-[#9EB2C6] text-[11px]">
                  {activeAnalysis.ml_summary.random_forest.reason}
                </div>
                {activeAnalysis.ml_summary.random_forest.executed && (
                  <div className="font-mono text-[11px] text-[#39FF88] pt-1">
                    Holdout Accuracy: {(activeAnalysis.ml_summary.random_forest.accuracy! * 100).toFixed(1)}% |
                    Macro F1: {activeAnalysis.ml_summary.random_forest.f1_macro?.toFixed(3)}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Statistical & Trend Table + Abnormal Time Intervals */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
            <div className="xl:col-span-6 hud-panel p-4 overflow-x-auto">
              <div className="font-mono text-xs font-semibold uppercase tracking-wider text-white mb-3">
                Statistical & Trend Metrics
              </div>
              <table className="w-full text-left font-mono text-xs border-collapse">
                <thead>
                  <tr className="border-b border-[#223242] text-[#6B8096] text-[10px]">
                    <th className="py-2 pr-3">SENSOR</th>
                    <th className="py-2 px-2">MEAN</th>
                    <th className="py-2 px-2">MIN</th>
                    <th className="py-2 px-2">MAX</th>
                    <th className="py-2 px-2">P95</th>
                    <th className="py-2 px-2">SLOPE/100</th>
                    <th className="py-2 pl-2">TREND</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1A2633]">
                  {Object.entries(activeAnalysis.sensor_stats).map(([key, st]) => (
                    <tr key={key} className="hover:bg-[#18232D]/50 tabular-nums">
                      <td className="py-2 pr-3 text-white font-medium">
                        {st.label} <span className="text-[#6B8096]">({st.unit})</span>
                      </td>
                      <td className="py-2 px-2 text-[#C6D4E1]">{st.mean.toFixed(2)}</td>
                      <td className="py-2 px-2 text-[#8FA4B8]">{st.min.toFixed(2)}</td>
                      <td className="py-2 px-2 text-white">{st.max.toFixed(2)}</td>
                      <td className="py-2 px-2 text-[#00D9FF]">{st.p95.toFixed(2)}</td>
                      <td className="py-2 px-2 text-[#B8C7D6]">
                        {st.slope_per_100_samples >= 0 ? '+' : ''}
                        {st.slope_per_100_samples.toFixed(2)}
                      </td>
                      <td
                        className={`py-2 pl-2 font-semibold ${
                          st.trend_direction === 'RISING'
                            ? 'text-[#FFB020]'
                            : st.trend_direction === 'FALLING'
                              ? 'text-[#00D9FF]'
                              : 'text-[#39FF88]'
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
              <div className="font-mono text-xs font-semibold uppercase tracking-wider text-white mb-3">
                Abnormal Time Intervals ({activeAnalysis.abnormal_intervals.length})
              </div>
              {activeAnalysis.abnormal_intervals.length === 0 ? (
                <div className="py-8 text-center border border-dashed border-[#223242] font-mono text-xs text-[#39FF88] flex flex-col items-center gap-1.5">
                  <CheckCircle2 className="w-5 h-5" />
                  <span>No abnormal time intervals detected across uploaded telemetry.</span>
                </div>
              ) : (
                <table className="w-full text-left font-mono text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-[#223242] text-[#6B8096] text-[10px]">
                      <th className="py-2 pr-2">SEVERITY</th>
                      <th className="py-2 px-2">WINDOW (UTC)</th>
                      <th className="py-2 px-2">PTS / DUR</th>
                      <th className="py-2 px-2">PEAK T / V / I</th>
                      <th className="py-2 pl-2">TRIGGERS</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#1A2633]">
                    {activeAnalysis.abnormal_intervals.map((iv, idx) => (
                      <tr key={idx} className="hover:bg-[#18232D]/50">
                        <td className="py-2 pr-2">
                          <span
                            className={`px-1.5 py-0.5 border text-[10px] font-bold ${
                              iv.severity === 'CRITICAL'
                                ? 'border-[#FF4545]/60 text-[#FF4545] bg-[#FF4545]/10'
                                : iv.severity === 'WARNING'
                                  ? 'border-[#FFB020]/60 text-[#FFB020] bg-[#FFB020]/10'
                                  : 'border-[#00D9FF]/60 text-[#00D9FF] bg-[#00D9FF]/10'
                            }`}
                          >
                            {iv.severity}
                          </span>
                        </td>
                        <td className="py-2 px-2 text-[#C6D4E1] whitespace-nowrap">
                          {iv.start_time.slice(11, 19)} → {iv.end_time.slice(11, 19)}
                        </td>
                        <td className="py-2 px-2 text-[#8FA4B8] whitespace-nowrap">
                          {iv.reading_count} ({iv.duration_seconds}s)
                        </td>
                        <td className="py-2 px-2 text-white whitespace-nowrap">
                          {iv.peak_temperature}°C / {iv.peak_vibration}mm/s / {iv.peak_current}A
                        </td>
                        <td className="py-2 pl-2 text-[#8FA4B8] text-[11px] max-w-[180px] truncate">
                          {iv.triggers.join(', ')}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>

          {/* AI Maintenance Diagnosis */}
          <DiagnosisPanel diagnosis={activeAnalysis.ai_diagnosis} />
        </>
      )}
    </div>
  );
};
