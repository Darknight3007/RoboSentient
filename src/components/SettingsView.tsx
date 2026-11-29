import React, { useEffect, useState } from 'react';
import { CheckCircle2, Cpu, KeyRound, Save, Sliders, Wifi } from 'lucide-react';
import { apiClient } from '../api/client';
import type { PublicSettings, SensorThresholds } from '../types/telemetry';

interface SettingsViewProps {
  onSettingsSaved: (settings: PublicSettings) => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({ onSettingsSaved }) => {
  const [settings, setSettings] = useState<PublicSettings | null>(null);
  const [geminiKeyInput, setGeminiKeyInput] = useState('');
  const [saving, setSaving] = useState(false);
  const [testingAi, setTestingAi] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    void (async () => {
      try {
        const s = await apiClient.getSettings();
        setSettings(s);
      } catch (err) {
        setStatusMsg({
          ok: false,
          text: err instanceof Error ? err.message : 'Failed to load settings.',
        });
      }
    })();
  }, []);

  const handleSave = async (clearKey = false) => {
    if (!settings) return;
    setSaving(true);
    setStatusMsg(null);
    try {
      const updated = await apiClient.updateSettings({
        robot_id: settings.robot_id,
        ai_provider: settings.ai_provider,
        ollama_url: settings.ollama_url,
        ollama_model: settings.ollama_model,
        gemini_model: settings.gemini_model,
        gemini_api_key: clearKey ? '' : geminiKeyInput || undefined,
        clear_gemini_key: clearKey,
        thresholds: settings.thresholds,
      });
      setSettings(updated);
      setGeminiKeyInput('');
      onSettingsSaved(updated);
      setStatusMsg({ ok: true, text: 'Configuration saved to SQLite database.' });
    } catch (err) {
      setStatusMsg({
        ok: false,
        text: err instanceof Error ? err.message : 'Failed to update settings.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleTestAi = async () => {
    if (!settings) return;
    setTestingAi(true);
    setStatusMsg(null);
    try {
      await handleSave(false);
      const res = await apiClient.testAiConnection();
      setStatusMsg({ ok: res.ok, text: res.message });
    } catch (err) {
      setStatusMsg({
        ok: false,
        text: err instanceof Error ? err.message : 'AI connection test failed.',
      });
    } finally {
      setTestingAi(false);
    }
  };

  const updateThreshold = (
    sensor: keyof SensorThresholds,
    field: 'warn_high' | 'crit_high' | 'warn_low' | 'crit_low',
    value: number
  ) => {
    if (!settings) return;
    setSettings({
      ...settings,
      thresholds: {
        ...settings.thresholds,
        [sensor]: {
          ...settings.thresholds[sensor],
          [field]: value,
        },
      },
    });
  };

  if (!settings) {
    return (
      <div className="hud-panel p-10 text-center font-mono text-xs text-[#8FA4B8]">
        Loading system configuration...
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="hud-panel px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#00D9FF]">
            MODULE CFG-06 // TELEMETRY LIMITS & AI ENGINE CONFIG
          </div>
          <h1 className="font-display text-xl font-bold tracking-wide text-white">
            SYSTEM SETTINGS
          </h1>
        </div>
        <button
          onClick={() => void handleSave(false)}
          disabled={saving}
          className="px-4 py-2 bg-[#00D9FF] text-[#090D12] hover:bg-[#33E3FF] font-mono text-xs font-bold flex items-center gap-2 disabled:opacity-50"
        >
          <Save className="w-3.5 h-3.5" />
          <span>{saving ? 'SAVING...' : 'SAVE CONFIGURATION'}</span>
        </button>
      </div>

      {statusMsg && (
        <div
          className={`p-3 border font-mono text-xs flex items-center gap-2 ${
            statusMsg.ok
              ? 'border-[#39FF88]/50 bg-[#39FF88]/10 text-[#39FF88]'
              : 'border-[#FF4545]/60 bg-[#FF4545]/10 text-[#FCA5A5]'
          }`}
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{statusMsg.text}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Robot & AI Provider Config */}
        <div className="lg:col-span-6 hud-panel p-4 space-y-4">
          <div className="flex items-center gap-2 border-b border-[#223242] pb-2">
            <Cpu className="w-4 h-4 text-[#00D9FF]" />
            <span className="font-mono text-xs font-semibold uppercase tracking-wider text-white">
              Unit Identification & AI Diagnosis Provider
            </span>
          </div>

          <div className="space-y-3">
            <div>
              <label className="block font-mono text-[11px] text-[#8FA4B8] mb-1">
                ACTIVE ROBOT IDENTIFIER
              </label>
              <input
                type="text"
                value={settings.robot_id}
                onChange={(e) => setSettings({ ...settings, robot_id: e.target.value })}
                className="w-full px-3 py-2 bg-[#090D12] border border-[#283B4E] focus:border-[#00D9FF] outline-none font-mono text-xs text-white"
              />
            </div>

            <div>
              <label className="block font-mono text-[11px] text-[#8FA4B8] mb-1">
                DIAGNOSIS ENGINE MODE
              </label>
              <select
                value={settings.ai_provider}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    ai_provider: e.target.value as PublicSettings['ai_provider'],
                  })
                }
                className="w-full px-3 py-2 bg-[#090D12] border border-[#283B4E] focus:border-[#00D9FF] outline-none font-mono text-xs text-white"
              >
                <option value="deterministic">Deterministic Engineering Rules (Offline / Zero API)</option>
                <option value="ollama">Ollama Local LLM (Grounded on Python Telemetry)</option>
                <option value="gemini">Google Gemini API (Grounded on Python Telemetry)</option>
              </select>
            </div>

            {settings.ai_provider === 'ollama' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 bg-[#0D131A] border border-[#223242]">
                <div>
                  <label className="block font-mono text-[10px] text-[#6B8096] mb-1">
                    OLLAMA BASE URL
                  </label>
                  <input
                    type="text"
                    value={settings.ollama_url}
                    onChange={(e) => setSettings({ ...settings, ollama_url: e.target.value })}
                    className="w-full px-2.5 py-1.5 bg-[#090D12] border border-[#283B4E] font-mono text-xs text-white"
                  />
                </div>
                <div>
                  <label className="block font-mono text-[10px] text-[#6B8096] mb-1">
                    OLLAMA MODEL
                  </label>
                  <input
                    type="text"
                    value={settings.ollama_model}
                    onChange={(e) => setSettings({ ...settings, ollama_model: e.target.value })}
                    className="w-full px-2.5 py-1.5 bg-[#090D12] border border-[#283B4E] font-mono text-xs text-white"
                  />
                </div>
              </div>
            )}

            {settings.ai_provider === 'gemini' && (
              <div className="space-y-3 p-3 bg-[#0D131A] border border-[#223242]">
                <div>
                  <label className="block font-mono text-[10px] text-[#6B8096] mb-1">
                    GEMINI MODEL NAME
                  </label>
                  <input
                    type="text"
                    value={settings.gemini_model}
                    onChange={(e) => setSettings({ ...settings, gemini_model: e.target.value })}
                    className="w-full px-2.5 py-1.5 bg-[#090D12] border border-[#283B4E] font-mono text-xs text-white"
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="font-mono text-[10px] text-[#6B8096] flex items-center gap-1">
                      <KeyRound className="w-3 h-3" />
                      <span>GEMINI API KEY (STORED SERVER-SIDE ONLY)</span>
                    </label>
                    <span
                      className={`font-mono text-[10px] ${
                        settings.gemini_key_configured ? 'text-[#39FF88]' : 'text-[#FFB020]'
                      }`}
                    >
                      {settings.gemini_key_configured
                        ? `CONFIGURED (${settings.gemini_key_source.toUpperCase()})`
                        : 'NOT SET'}
                    </span>
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="password"
                      placeholder={
                        settings.gemini_key_configured
                          ? '•••••••••••••••• (leave blank to keep existing)'
                          : 'Enter Gemini API key'
                      }
                      value={geminiKeyInput}
                      onChange={(e) => setGeminiKeyInput(e.target.value)}
                      className="flex-1 px-2.5 py-1.5 bg-[#090D12] border border-[#283B4E] font-mono text-xs text-white"
                    />
                    {settings.gemini_key_configured && (
                      <button
                        type="button"
                        onClick={() => void handleSave(true)}
                        className="px-2.5 py-1.5 border border-[#FF4545]/50 text-[#FF4545] font-mono text-[10px] hover:bg-[#FF4545]/10"
                      >
                        CLEAR
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={() => void handleTestAi()}
              disabled={testingAi}
              className="px-3.5 py-2 border border-[#00D9FF]/60 bg-[#18232D] hover:bg-[#00D9FF]/15 text-[#00D9FF] font-mono text-xs flex items-center gap-2"
            >
              <Wifi className="w-3.5 h-3.5" />
              <span>{testingAi ? 'TESTING PROVIDER...' : 'TEST AI ENGINE CONNECTION'}</span>
            </button>
          </div>
        </div>

        {/* Sensor Operating Thresholds */}
        <div className="lg:col-span-6 hud-panel p-4 space-y-4">
          <div className="flex items-center gap-2 border-b border-[#223242] pb-2">
            <Sliders className="w-4 h-4 text-[#FFB020]" />
            <span className="font-mono text-xs font-semibold uppercase tracking-wider text-white">
              Sensor Fault & Warning Thresholds
            </span>
          </div>

          <div className="space-y-3">
            {(['temperature', 'vibration', 'rpm', 'current'] as Array<keyof SensorThresholds>).map(
              (sensorKey) => {
                const cfg = settings.thresholds[sensorKey];
                return (
                  <div key={sensorKey} className="p-3 bg-[#0D131A] border border-[#223242] space-y-2">
                    <div className="flex justify-between font-mono text-xs">
                      <span className="text-white font-semibold">{cfg.label}</span>
                      <span className="text-[#00D9FF]">{cfg.unit}</span>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 font-mono text-[10px]">
                      <div>
                        <label className="text-[#6B8096] block mb-0.5">WARN HIGH</label>
                        <input
                          type="number"
                          step="0.5"
                          value={cfg.warn_high}
                          onChange={(e) =>
                            updateThreshold(sensorKey, 'warn_high', Number(e.target.value))
                          }
                          className="w-full px-2 py-1 bg-[#090D12] border border-[#283B4E] text-[#FFB020]"
                        />
                      </div>
                      <div>
                        <label className="text-[#6B8096] block mb-0.5">CRIT HIGH</label>
                        <input
                          type="number"
                          step="0.5"
                          value={cfg.crit_high}
                          onChange={(e) =>
                            updateThreshold(sensorKey, 'crit_high', Number(e.target.value))
                          }
                          className="w-full px-2 py-1 bg-[#090D12] border border-[#283B4E] text-[#FF4545]"
                        />
                      </div>
                      <div>
                        <label className="text-[#6B8096] block mb-0.5">WARN LOW</label>
                        <input
                          type="number"
                          step="0.5"
                          value={cfg.warn_low}
                          onChange={(e) =>
                            updateThreshold(sensorKey, 'warn_low', Number(e.target.value))
                          }
                          className="w-full px-2 py-1 bg-[#090D12] border border-[#283B4E] text-[#B8C7D6]"
                        />
                      </div>
                      <div>
                        <label className="text-[#6B8096] block mb-0.5">CRIT LOW</label>
                        <input
                          type="number"
                          step="0.5"
                          value={cfg.crit_low}
                          onChange={(e) =>
                            updateThreshold(sensorKey, 'crit_low', Number(e.target.value))
                          }
                          className="w-full px-2 py-1 bg-[#090D12] border border-[#283B4E] text-[#B8C7D6]"
                        />
                      </div>
                    </div>
                  </div>
                );
              }
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
