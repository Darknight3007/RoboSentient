import React, { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, Cpu, KeyRound, Save, Sliders, Wifi } from 'lucide-react';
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
      <div className="hud-panel p-10 text-center text-xs text-[#8B95A5]">
        Loading system configuration...
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-1">
        <div>
          <h1 className="text-lg font-semibold text-white tracking-tight">
            System Settings
          </h1>
          <p className="text-xs text-[#8B95A5] mt-0.5">
            Configure unit identification, diagnostic AI engine, and sensor operating limits
          </p>
        </div>
        <button
          onClick={() => void handleSave(false)}
          disabled={saving}
          className="px-3.5 py-1.5 rounded-md bg-[#38BDF8] text-[#0C0D10] hover:bg-[#52C8FA] text-xs font-semibold flex items-center gap-1.5 transition-colors disabled:opacity-50"
        >
          <Save className="w-3.5 h-3.5" />
          <span>{saving ? 'Saving...' : 'Save Configuration'}</span>
        </button>
      </div>

      {statusMsg && (
        <div
          className={`px-3.5 py-2.5 rounded-md border text-xs flex items-center gap-2 ${
            statusMsg.ok
              ? 'border-[#22C55E]/40 bg-[#22C55E]/10 text-[#22C55E]'
              : 'border-[#EF4444]/40 bg-[#EF4444]/10 text-[#FCA5A5]'
          }`}
        >
          {statusMsg.ok ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertTriangle className="w-4 h-4 shrink-0 text-[#EF4444]" />
          )}
          <span>{statusMsg.text}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-6 hud-panel p-4 space-y-4">
          <div className="flex items-center gap-2 border-b border-[#242832] pb-2.5">
            <Cpu className="w-4 h-4 text-[#38BDF8]" />
            <span className="text-xs font-semibold text-white">
              Unit Identification & AI Provider
            </span>
          </div>

          <div className="space-y-3.5">
            <div>
              <label className="block text-[11px] font-medium text-[#8B95A5] mb-1.5">
                Active Robot Identifier
              </label>
              <input
                type="text"
                value={settings.robot_id}
                onChange={(e) => setSettings({ ...settings, robot_id: e.target.value })}
                className="w-full px-3 py-2 rounded-md bg-[#0C0D10] border border-[#2C3240] focus:border-[#38BDF8] outline-none font-mono text-xs text-white transition-colors"
              />
            </div>

            <div>
              <label className="block text-[11px] font-medium text-[#8B95A5] mb-1.5">
                Diagnosis Engine Mode
              </label>
              <select
                value={settings.ai_provider}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    ai_provider: e.target.value as PublicSettings['ai_provider'],
                  })
                }
                className="w-full px-3 py-2 rounded-md bg-[#0C0D10] border border-[#2C3240] focus:border-[#38BDF8] outline-none text-xs text-white transition-colors"
              >
                <option value="deterministic">
                  Deterministic Engineering Rules (Offline / Zero API)
                </option>
                <option value="ollama">Ollama Local LLM (Grounded on Python Telemetry)</option>
                <option value="gemini">Google Gemini API (Grounded on Python Telemetry)</option>
              </select>
            </div>

            {settings.ai_provider === 'ollama' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 rounded-md bg-[#0E1014] border border-[#242832]">
                <div>
                  <label className="block text-[11px] font-medium text-[#647082] mb-1">
                    Ollama Base URL
                  </label>
                  <input
                    type="text"
                    value={settings.ollama_url}
                    onChange={(e) => setSettings({ ...settings, ollama_url: e.target.value })}
                    className="w-full px-2.5 py-1.5 rounded bg-[#0C0D10] border border-[#2C3240] focus:border-[#38BDF8] outline-none font-mono text-xs text-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-[#647082] mb-1">
                    Ollama Model
                  </label>
                  <input
                    type="text"
                    value={settings.ollama_model}
                    onChange={(e) => setSettings({ ...settings, ollama_model: e.target.value })}
                    className="w-full px-2.5 py-1.5 rounded bg-[#0C0D10] border border-[#2C3240] focus:border-[#38BDF8] outline-none font-mono text-xs text-white"
                  />
                </div>
              </div>
            )}

            {settings.ai_provider === 'gemini' && (
              <div className="space-y-3 p-3 rounded-md bg-[#0E1014] border border-[#242832]">
                <div>
                  <label className="block text-[11px] font-medium text-[#647082] mb-1">
                    Gemini Model Name
                  </label>
                  <input
                    type="text"
                    value={settings.gemini_model}
                    onChange={(e) => setSettings({ ...settings, gemini_model: e.target.value })}
                    className="w-full px-2.5 py-1.5 rounded bg-[#0C0D10] border border-[#2C3240] focus:border-[#38BDF8] outline-none font-mono text-xs text-white"
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-[11px] font-medium text-[#647082] flex items-center gap-1">
                      <KeyRound className="w-3 h-3" />
                      <span>Gemini API Key (Server-Side Only)</span>
                    </label>
                    <span
                      className={`font-mono text-[10px] font-medium ${
                        settings.gemini_key_configured ? 'text-[#22C55E]' : 'text-[#F59E0B]'
                      }`}
                    >
                      {settings.gemini_key_configured
                        ? `Configured (${settings.gemini_key_source.toUpperCase()})`
                        : 'Not Set'}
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
                      className="flex-1 px-2.5 py-1.5 rounded bg-[#0C0D10] border border-[#2C3240] focus:border-[#38BDF8] outline-none font-mono text-xs text-white"
                    />
                    {settings.gemini_key_configured && (
                      <button
                        type="button"
                        onClick={() => void handleSave(true)}
                        className="px-2.5 py-1.5 rounded border border-[#EF4444]/40 text-[#EF4444] font-mono text-[10px] hover:bg-[#EF4444]/10 transition-colors"
                      >
                        Clear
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
              className="px-3 py-1.5 rounded-md border border-[#2C3240] bg-[#191C23] hover:bg-[#20242E] hover:border-[#3A4150] text-[#E4E7EC] text-xs font-medium flex items-center gap-2 transition-colors disabled:opacity-50"
            >
              <Wifi className="w-3.5 h-3.5 text-[#38BDF8]" />
              <span>{testingAi ? 'Testing Provider...' : 'Test AI Connection'}</span>
            </button>
          </div>
        </div>

        <div className="lg:col-span-6 hud-panel p-4 space-y-4">
          <div className="flex items-center gap-2 border-b border-[#242832] pb-2.5">
            <Sliders className="w-4 h-4 text-[#F59E0B]" />
            <span className="text-xs font-semibold text-white">
              Sensor Fault & Warning Thresholds
            </span>
          </div>

          <div className="space-y-3">
            {(['temperature', 'vibration', 'rpm', 'current'] as Array<keyof SensorThresholds>).map(
              (sensorKey) => {
                const cfg = settings.thresholds[sensorKey];
                return (
                  <div
                    key={sensorKey}
                    className="p-3 rounded-md bg-[#0E1014] border border-[#242832] space-y-2"
                  >
                    <div className="flex justify-between items-center text-xs">
                      <span className="text-white font-medium">{cfg.label}</span>
                      <span className="font-mono text-[11px] text-[#38BDF8]">{cfg.unit}</span>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 font-mono text-[10px]">
                      <div>
                        <label className="text-[#647082] block mb-1">Warn High</label>
                        <input
                          type="number"
                          step="0.5"
                          value={cfg.warn_high}
                          onChange={(e) =>
                            updateThreshold(sensorKey, 'warn_high', Number(e.target.value))
                          }
                          className="w-full px-2 py-1.5 rounded bg-[#0C0D10] border border-[#2C3240] focus:border-[#F59E0B] outline-none text-[#F59E0B]"
                        />
                      </div>
                      <div>
                        <label className="text-[#647082] block mb-1">Crit High</label>
                        <input
                          type="number"
                          step="0.5"
                          value={cfg.crit_high}
                          onChange={(e) =>
                            updateThreshold(sensorKey, 'crit_high', Number(e.target.value))
                          }
                          className="w-full px-2 py-1.5 rounded bg-[#0C0D10] border border-[#2C3240] focus:border-[#EF4444] outline-none text-[#EF4444]"
                        />
                      </div>
                      <div>
                        <label className="text-[#647082] block mb-1">Warn Low</label>
                        <input
                          type="number"
                          step="0.5"
                          value={cfg.warn_low}
                          onChange={(e) =>
                            updateThreshold(sensorKey, 'warn_low', Number(e.target.value))
                          }
                          className="w-full px-2 py-1.5 rounded bg-[#0C0D10] border border-[#2C3240] focus:border-[#38BDF8] outline-none text-[#C6D0DC]"
                        />
                      </div>
                      <div>
                        <label className="text-[#647082] block mb-1">Crit Low</label>
                        <input
                          type="number"
                          step="0.5"
                          value={cfg.crit_low}
                          onChange={(e) =>
                            updateThreshold(sensorKey, 'crit_low', Number(e.target.value))
                          }
                          className="w-full px-2 py-1.5 rounded bg-[#0C0D10] border border-[#2C3240] focus:border-[#38BDF8] outline-none text-[#C6D0DC]"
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