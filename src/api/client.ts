import type {
  AnalysisRecord,
  LiveIncident,
  LiveState,
  OverviewSummary,
  PublicSettings,
  ReportMeta,
} from '../types/telemetry';

/** Set VITE_API_URL to the deployed FastAPI origin in production. Leave it empty for Vite's local /api proxy. */
const API_BASE_URL = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');

function apiUrl(path: string): string {
  if (path.startsWith('http://') || path.startsWith('https://')) return path;
  return `${API_BASE_URL}${path.startsWith('/') ? path : `/${path}`}`;
}

export function websocketUrl(path: string): string {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  if (!API_BASE_URL) {
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    return `${protocol}//${window.location.host}${normalizedPath}`;
  }
  const url = new URL(API_BASE_URL);
  url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:';
  url.pathname = normalizedPath;
  url.search = '';
  return url.toString();
}

async function requestJson<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(apiUrl(path), options);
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

  getSampleCsvUrl: () => apiUrl('/api/sample-csv'),

  uploadCsvWithProgress: (
    file: File,
    onProgress: (pct: number) => void
  ): Promise<AnalysisRecord> =>
    new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open('POST', apiUrl('/api/analyze/csv'));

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

  generateReport: async (source: 'analysis' | 'live', analysis_id?: string) => {
    const result = await requestJson<{ report: ReportMeta; download_url: string }>('/api/reports/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ source, analysis_id }),
    });
    return { ...result, download_url: apiUrl(result.download_url) };
  },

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
  link.href = apiUrl(url);
  if (filename) {
    link.download = filename;
  }
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
