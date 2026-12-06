import { useCallback, useEffect, useState } from 'react';
import { apiClient } from './api/client';
import { FileIntelligence } from './components/FileIntelligence';
import { Header } from './components/Header';
import { LiveMonitoring } from './components/LiveMonitoring';
import { MaintenanceHistory } from './components/MaintenanceHistory';
import { OverviewDashboard } from './components/OverviewDashboard';
import { ReportsView } from './components/ReportsView';
import { SettingsView } from './components/SettingsView';
import { Sidebar } from './components/Sidebar';
import type {
  AnalysisRecord,
  LiveState,
  NavTab,
  OperatingStatus,
  OverviewSummary,
  PublicSettings,
} from './types/telemetry';

export function App() {
  const [activeTab, setActiveTab] = useState<NavTab>('overview');
  const [backendOnline, setBackendOnline] = useState(false);
  const [overview, setOverview] = useState<OverviewSummary | null>(null);
  const [overviewLoading, setOverviewLoading] = useState(true);
  const [liveState, setLiveState] = useState<LiveState | null>(null);
  const [activeAnalysis, setActiveAnalysis] = useState<AnalysisRecord | null>(null);
  const [settings, setSettings] = useState<PublicSettings | null>(null);
  const [reportsRefreshToken, setReportsRefreshToken] = useState(0);

  const refreshOverviewAndSettings = useCallback(async () => {
    try {
      const [ov, st, lv] = await Promise.all([
        apiClient.getOverview(),
        apiClient.getSettings(),
        apiClient.getLiveState(),
      ]);
      setOverview(ov);
      setSettings(st);
      setLiveState(lv);
      setBackendOnline(true);
    } catch {
      setBackendOnline(false);
    } finally {
      setOverviewLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshOverviewAndSettings();
  }, [refreshOverviewAndSettings]);

  useEffect(() => {
    if (activeTab === 'overview') {
      void apiClient
        .getOverview()
        .then((ov) => {
          setOverview(ov);
          setBackendOnline(true);
        })
        .catch(() => setBackendOnline(false));
    }
  }, [activeTab]);

  const handleAnalysisComplete = (record: AnalysisRecord) => {
    setActiveAnalysis(record);
    void refreshOverviewAndSettings();
  };

  const handleInspectFromHistory = (record: AnalysisRecord) => {
    setActiveAnalysis(record);
    setActiveTab('file-intelligence');
  };

  const handleReportGenerated = () => {
    setReportsRefreshToken((n) => n + 1);
    void refreshOverviewAndSettings();
  };

  const handleLiveStateUpdate = useCallback((state: LiveState) => {
    setLiveState(state);
    setBackendOnline(true);
  }, []);

  const robotId = settings?.robot_id || liveState?.robot_id || 'RB-001';
  const operatingStatus: OperatingStatus = !backendOnline
    ? 'OFFLINE'
    : liveState?.running || (liveState?.active_warnings?.length ?? 0) > 0
      ? liveState?.machine_status || 'NOMINAL'
      : overview?.latest_analysis?.operating_status || liveState?.machine_status || 'STANDBY';

  return (
    <div className="min-h-screen bg-[#0C0D10] text-[#E4E7EC] flex flex-col md:flex-row">
      <Sidebar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        backendOnline={backendOnline}
        liveRunning={Boolean(liveState?.running)}
        aiProvider={settings?.ai_provider || 'deterministic'}
      />

      <div className="flex-1 flex flex-col min-w-0">
        <Header
          robotId={robotId}
          connected={backendOnline}
          operatingStatus={operatingStatus}
          liveWarnings={liveState?.active_warnings || []}
          recentTimeline={overview?.recent_timeline || []}
          onNavigateAlerts={() => setActiveTab('live-monitoring')}
        />

        <main className="flex-1 p-4 md:p-6 overflow-y-auto">
          {!backendOnline && !overviewLoading && (
            <div className="mb-4 px-3.5 py-2.5 rounded-md border border-[#EF4444]/40 bg-[#EF4444]/10 text-[#FCA5A5] font-mono text-xs">
              Backend API unreachable. Start the FastAPI server with{' '}
              <span className="text-white">npm run api</span> or{' '}
              <span className="text-white">python -m uvicorn backend.main:app --port 8000</span>.
            </div>
          )}

          {activeTab === 'overview' && (
            <OverviewDashboard
              overview={overview}
              loading={overviewLoading}
              onNavigate={setActiveTab}
            />
          )}

          {activeTab === 'file-intelligence' && (
            <FileIntelligence
              activeAnalysis={activeAnalysis}
              onAnalysisComplete={handleAnalysisComplete}
              onReportGenerated={handleReportGenerated}
            />
          )}

          {activeTab === 'live-monitoring' && (
            <LiveMonitoring
              liveState={liveState}
              onLiveStateUpdate={handleLiveStateUpdate}
              onReportGenerated={handleReportGenerated}
            />
          )}

          {activeTab === 'history' && (
            <MaintenanceHistory
              onInspectAnalysis={handleInspectFromHistory}
              onReportGenerated={handleReportGenerated}
            />
          )}

          {activeTab === 'reports' && <ReportsView refreshToken={reportsRefreshToken} />}

          {activeTab === 'settings' && (
            <SettingsView
              onSettingsSaved={(updated) => {
                setSettings(updated);
                void refreshOverviewAndSettings();
              }}
            />
          )}
        </main>
      </div>
    </div>
  );
}

export default App;