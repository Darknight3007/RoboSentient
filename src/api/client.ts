import type {
  AnalysisRecord,
  LiveIncident,
  LiveState,
  OverviewSummary,
  PublicSettings,
  ReportMeta,
} from '../types/telemetry';

async function requestJson<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, options);
  if (!res.ok) {
    let errMsg = `HTTP ${res.status}`;
    try {
      const payload = await res.json();
      if (typeof payload?.detail === 'string') {
        errMsg = payload.detail;
      } else if (payload?.detail?.message) {
        errMsg = payload.detail.message;
      }
    } catch {
      // ignore non-json body
    }
    throw new Error(errMsg);
  }
  return res.json() as Promise<T>;
}

export const apiClient = {
  getHealth: () =>
    requestJson<{ status: string; system: string; timestamp: string; live_running: boolean }>(
      '/api/health'
    ),

  getOverview: () => requestJson<OverviewSummary>('/api/overview'),

  getSampleCsvUrl: () => '/api/sample-csv',

  uploadCsvWithProgress: (
    file: File,
    onProgress: (pct: number) => void
  ): Promise<AnalysisRecord> =>
    new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open('POST', '/api/analyze/csv');

      xhr.upload.onprogress = (ev) => {
        if (ev.lengthComputable) {
          onProgress(Math.round((ev.loaded / ev.total) * 100));
        }
      };

      xhr.onload = () => {
        if (xhr.status >= 200 && xhr.status < 300) {
          try {
            resolve(JSON.parse(xhr.responseText) as AnalysisRecord);
          } catch {
            reject(new Error('Invalid JSON response from server.'));
          }
        } else {
          try {
            const err = JSON.parse(xhr.responseText);
            const msg =
              typeof err?.detail === 'string'
                ? err.detail
                : err?.detail?.message || `Upload failed (${xhr.status})`;
            reject(new Error(msg));
          } catch {
            reject(new Error(`Upload failed with HTTP ${xhr.status}`));
          }
        }
      };

      xhr.onerror = () => reject(new Error('Network error during CSV upload. Check backend connection.'));

      const form = new FormData();
      form.append('file', file);
      xhr.send(form);
    }),

  listAnalyses: (sourceType?: string) =>
    requestJson<{ items: AnalysisRecord[] }>(
      `/api/analyses${sourceType ? `?source_type=${encodeURIComponent(sourceType)}` : ''}`
    ),

  getAnalysis: (id: string) => requestJson<AnalysisRecord>(`/api/analyses/${encodeURIComponent(id)}`),

  deleteAnalysis: (id: string) =>
    requestJson<{ deleted: boolean; id: string }>(`/api/analyses/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  getLiveState: () => requestJson<LiveState>('/api/live/state'),

  controlLive: (action: 'start' | 'pause' | 'reset' | 'fault', fault_type?: string) =>
    requestJson<LiveState>('/api/live/control', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action, fault_type }),
    }),

  analyzeLiveSession: () =>
    requestJson<AnalysisRecord>('/api/live/analyze', {
      method: 'POST',
    }),

  generateReport: (source: 'analysis' | 'live', analysis_id?: string) =>
    requestJson<{ report: ReportMeta; download_url: string }>('/api/reports/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ source, analysis_id }),
    }),

  listReports: () => requestJson<{ items: ReportMeta[] }>('/api/reports'),

  listIncidents: () => requestJson<{ items: LiveIncident[] }>('/api/incidents'),

  getSettings: () => requestJson<PublicSettings>('/api/settings'),

  updateSettings: (payload: Record<string, unknown>) =>
    requestJson<PublicSettings>('/api/settings', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),

  testAiConnection: () =>
    requestJson<{ ok: boolean; provider: string; message: string; models?: string[] }>(
      '/api/settings/test-ai',
      { method: 'POST' }
    ),
};

export function triggerFileDownload(url: string, filename?: string): void {
  const link = document.createElement('a');
  link.href = url;
  if (filename) {
    link.download = filename;
  }
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
