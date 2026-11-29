export type NavTab =
  | 'overview'
  | 'file-intelligence'
  | 'live-monitoring'
  | 'history'
  | 'reports'
  | 'settings';

export type RiskLevel = 'LOW' | 'MODERATE' | 'HIGH' | 'CRITICAL';
export type OperatingStatus = 'NOMINAL' | 'DEGRADED' | 'WARNING' | 'CRITICAL' | 'STANDBY' | 'OFFLINE';

export interface ThresholdConfig {
  label: string;
  unit: string;
  warn_high: number;
  crit_high: number;
  warn_low: number;
  crit_low: number;
  nominal_min?: number;
  nominal_max?: number;
}

export type SensorThresholds = Record<'temperature' | 'vibration' | 'rpm' | 'current', ThresholdConfig>;

export interface SensorStat {
  label: string;
  unit: string;
  mean: number;
  std: number;
  min: number;
  max: number;
  median: number;
  p95: number;
  p99: number;
  iqr: number;
  latest: number;
  delta_start_end: number;
  drift_early_to_late: number;
  slope_per_100_samples: number;
  slope_per_minute: number;
  trend_direction: 'RISING' | 'FALLING' | 'STABLE';
  warning_breaches: number;
  critical_breaches: number;
  duration_minutes: number;
}

export interface DataQualitySummary {
  validation_status: 'VALID' | 'VALID_WITH_WARNINGS' | 'INVALID';
  validation_notes: string[];
  raw_rows: number;
  analyzed_rows: number;
  valid_complete_rows: number;
  duplicate_rows: number;
  duplicate_timestamps: number;
  deduplicated_exact_rows: number;
  missing_values_by_column: Record<string, number>;
  invalid_readings_by_sensor: Record<string, number>;
  invalid_rows_total: number;
  interpolated_values_count: number;
  was_unsorted: boolean;
  optional_columns_present: string[];
  time_span_seconds: number;
  median_sampling_interval_sec: number;
  start_timestamp: string;
  end_timestamp: string;
}

export interface AbnormalInterval {
  start_index: number;
  end_index: number;
  start_time: string;
  end_time: string;
  duration_seconds: number;
  reading_count: number;
  severity: string;
  triggers: string[];
  peak_temperature: number;
  peak_vibration: number;
  min_rpm: number;
  max_rpm: number;
  peak_current: number;
}

export interface AffectedComponent {
  sensor: 'temperature' | 'vibration' | 'rpm' | 'current';
  component_id: string;
  name: string;
  subsystem: string;
  joint: string;
  status: 'NOMINAL' | 'WARNING' | 'CRITICAL';
  warning_count: number;
  critical_count: number;
  peak_value: number;
  min_value: number;
  mean_value: number;
  unit: string;
  trend_direction: string;
}

export interface RootCause {
  title: string;
  likelihood: string;
  mechanism: string;
  evidence: string;
}

export interface CorrectiveAction {
  priority: string;
  action: string;
  target_component: string;
  rationale: string;
}

export interface AIDiagnosis {
  provider: string;
  model: string;
  ai_model_available: boolean;
  status: string;
  fallback_reason: string | null;
  generated_at: string;
  executive_summary: string;
  root_causes: RootCause[];
  observed_evidence: string[];
  corrective_actions: CorrectiveAction[];
  confidence_assessment: {
    calibrated: boolean;
    level: string;
    explanation: string;
  };
  uncertainty_notes: string[];
}

export interface TelemetrySeries {
  timestamps: string[];
  temperature: number[];
  vibration: number[];
  rpm: number[];
  current: number[];
  load_percentage?: number[] | null;
  severity: string[];
  iso_score: number[];
  is_imputed?: boolean[];
  downsampled?: boolean;
  original_count?: number;
}

export interface MLSummary {
  isolation_forest: {
    executed: boolean;
    anomalies_detected: number;
    anomaly_rate_pct: number;
    max_anomaly_score: number;
    features_used: string[];
  };
  random_forest: {
    executed: boolean;
    status: string;
    reason: string;
    accuracy: number | null;
    f1_macro: number | null;
    classes: string[];
    feature_importances: Record<string, number>;
  };
  thresholds_applied: SensorThresholds;
}

export interface AnalysisRecord {
  id: string;
  source_type: 'csv' | 'live';
  robot_id: string;
  filename?: string;
  file_size_bytes?: number;
  created_at: string;
  total_readings: number;
  abnormal_readings: number;
  health_score: number;
  risk_classification: RiskLevel;
  operating_status: OperatingStatus;
  data_quality: DataQualitySummary;
  sensor_stats: Record<string, SensorStat>;
  anomalies: Array<Record<string, unknown>>;
  abnormal_intervals: AbnormalInterval[];
  affected_components: AffectedComponent[];
  ml_summary: MLSummary;
  ai_diagnosis: AIDiagnosis;
  telemetry_series?: TelemetrySeries;
}

export interface LiveWarning {
  sensor: string;
  level: 'WARNING' | 'CRITICAL';
  message: string;
}

export interface LivePoint {
  tick: number;
  timestamp: string;
  temperature: number;
  vibration: number;
  rpm: number;
  current: number;
  load_percentage: number;
  scenario: string;
  fault_progress_pct: number;
  health_score: number;
  severity: 'NOMINAL' | 'WARNING' | 'CRITICAL';
  warnings: LiveWarning[];
}

export interface LiveTimelineEvent {
  id: string;
  timestamp: string;
  severity: string;
  scenario: string;
  health_score: number;
  message: string;
}

export interface LiveState {
  robot_id: string;
  running: boolean;
  scenario: 'nominal' | 'bearing_failure' | 'overheating' | 'excessive_load';
  scenario_label: string;
  machine_status: OperatingStatus;
  health_score: number;
  latest: LivePoint;
  active_warnings: LiveWarning[];
  anomaly_timeline: LiveTimelineEvent[];
  history: LivePoint[];
  thresholds: SensorThresholds;
  tick_count: number;
}

export interface LiveIncident {
  id: string;
  robot_id: string;
  scenario: string;
  severity: string;
  start_time: string;
  end_time: string;
  min_health_score: number;
  peak_metrics: {
    temperature: number;
    vibration: number;
    rpm_min: number;
    current: number;
  };
  summary: string;
  created_at: string;
}

export interface ReportMeta {
  id: string;
  analysis_id?: string;
  source_type: string;
  robot_id: string;
  title: string;
  health_score: number;
  risk_classification: RiskLevel;
  filename: string;
  file_path: string;
  created_at: string;
}

export interface TimelineItem {
  id: string;
  kind: 'analysis' | 'incident' | 'report';
  title: string;
  detail: string;
  severity: string;
  timestamp: string;
}

export interface OverviewSummary {
  total_analyzed_files: number;
  total_analyses: number;
  total_detected_anomalies: number;
  total_live_incidents: number;
  total_reports: number;
  latest_analysis: AnalysisRecord | null;
  recent_incidents: LiveIncident[];
  recent_timeline: TimelineItem[];
  live_state: {
    robot_id: string;
    running: boolean;
    machine_status: OperatingStatus;
    health_score: number;
    scenario_label: string;
    latest: LivePoint;
    active_warnings: LiveWarning[];
  };
}

export interface PublicSettings {
  robot_id: string;
  ai_provider: 'deterministic' | 'ollama' | 'gemini';
  ollama_url: string;
  ollama_model: string;
  gemini_model: string;
  gemini_key_configured: boolean;
  gemini_key_source: string;
  thresholds: SensorThresholds;
}
