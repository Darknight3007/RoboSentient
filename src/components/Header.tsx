import React, { useEffect, useRef, useState } from 'react';
import { Bell, Cpu, Wifi, WifiOff } from 'lucide-react';
import type { LiveWarning, OperatingStatus, TimelineItem } from '../types/telemetry';

interface HeaderProps {
  robotId: string;
  connected: boolean;
  operatingStatus: OperatingStatus;
  liveWarnings: LiveWarning[];
  recentTimeline: TimelineItem[];
  onNavigateAlerts: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  robotId,
  connected,
  operatingStatus,
  liveWarnings,
  recentTimeline,
  onNavigateAlerts,
}) => {
  const [clock, setClock] = useState<string>(() =>
    new Date().toISOString().replace('T', ' ').slice(0, 19)
  );
  const [notifOpen, setNotifOpen] = useState(false);
  const notifRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const id = window.setInterval(() => {
      setClock(new Date().toISOString().replace('T', ' ').slice(0, 19));
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    if (!notifOpen) return;
    const handleClickOutside = (event: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(event.target as Node)) {
        setNotifOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [notifOpen]);

  const statusColor =
    operatingStatus === 'CRITICAL'
      ? 'text-[#EF4444] border-[#EF4444]/40 bg-[#EF4444]/10'
      : operatingStatus === 'WARNING' || operatingStatus === 'DEGRADED'
        ? 'text-[#F59E0B] border-[#F59E0B]/40 bg-[#F59E0B]/10'
        : operatingStatus === 'NOMINAL'
          ? 'text-[#22C55E] border-[#22C55E]/40 bg-[#22C55E]/10'
          : 'text-[#94A0B2] border-[#2C3240] bg-[#191C23]';

  const alertCount = liveWarnings.length;

  return (
    <header className="h-14 shrink-0 bg-[#111318] border-b border-[#242832] px-5 flex items-center justify-between gap-4 relative z-30">
      <div className="flex items-center gap-3 min-w-0">
        <div className="flex items-center gap-2 px-2.5 py-1 rounded-md bg-[#191C23] border border-[#2A2F3B] font-mono text-xs">
          <Cpu className="w-3.5 h-3.5 text-[#38BDF8]" />
          <span className="text-[#8B95A5]">Unit</span>
          <span className="text-white font-semibold">{robotId}</span>
        </div>

        <div
          className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md border font-mono text-[11px] font-medium ${statusColor}`}
        >
          <span className="w-1.5 h-1.5 rounded-full bg-current animate-telemetry-pulse" />
          <span>{operatingStatus}</span>
        </div>
      </div>

      <div className="flex items-center gap-2.5 shrink-0">
        <div
          className={`hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-md border font-mono text-[11px] ${
            connected
              ? 'border-[#22C55E]/30 bg-[#22C55E]/10 text-[#22C55E]'
              : 'border-[#EF4444]/40 bg-[#EF4444]/10 text-[#EF4444]'
          }`}
        >
          {connected ? <Wifi className="w-3.5 h-3.5" /> : <WifiOff className="w-3.5 h-3.5" />}
          <span>{connected ? 'Connected' : 'Disconnected'}</span>
        </div>

        <div className="hidden md:flex items-center px-2.5 py-1 rounded-md bg-[#191C23] border border-[#242832] font-mono text-[11px] text-[#94A0B2] tabular-nums">
          {clock} UTC
        </div>

        <div className="relative" ref={notifRef}>
          <button
            onClick={() => setNotifOpen((v) => !v)}
            aria-label="System Notifications"
            className={`relative p-2 rounded-md border transition-colors ${
              alertCount > 0
                ? 'border-[#F59E0B]/40 bg-[#F59E0B]/10 text-[#F59E0B] hover:bg-[#F59E0B]/15'
                : 'border-[#242832] bg-[#191C23] text-[#8B95A5] hover:text-white hover:border-[#3A4150]'
            }`}
          >
            <Bell className="w-4 h-4" />
            {alertCount > 0 && (
              <span className="absolute -top-1.5 -right-1.5 min-w-[16px] h-4 px-1 rounded-full bg-[#EF4444] text-white font-mono text-[10px] font-semibold flex items-center justify-center">
                {alertCount}
              </span>
            )}
          </button>

          {notifOpen && (
            <div className="absolute right-0 mt-2 w-80 rounded-md bg-[#13151A] border border-[#2A2F3B] shadow-2xl z-50 overflow-hidden">
              <div className="px-3.5 py-2.5 border-b border-[#242832] flex items-center justify-between bg-[#191C23]">
                <span className="text-xs font-semibold text-white">Alerts & Recent Events</span>
                <button
                  onClick={() => setNotifOpen(false)}
                  className="text-[11px] text-[#8B95A5] hover:text-white"
                >
                  Close
                </button>
              </div>
              <div className="max-h-72 overflow-y-auto divide-y divide-[#20242D]">
                {liveWarnings.map((w, i) => (
                  <div key={`warn-${i}`} className="px-3.5 py-2.5 text-xs bg-[#EF4444]/5">
                    <div className="flex items-center justify-between font-mono text-[10px]">
                      <span className={w.level === 'CRITICAL' ? 'text-[#EF4444]' : 'text-[#F59E0B]'}>
                        {w.level}
                      </span>
                      <span className="text-[#647082] uppercase">{w.sensor}</span>
                    </div>
                    <div className="text-[#E4E7EC] mt-0.5">{w.message}</div>
                  </div>
                ))}
                {recentTimeline.slice(0, 5).map((item) => (
                  <div key={item.id} className="px-3.5 py-2.5 text-xs hover:bg-[#191C23]">
                    <div className="flex items-center justify-between font-mono text-[10px] text-[#647082]">
                      <span className="uppercase">{item.kind}</span>
                      <span>{item.timestamp.slice(11, 19)}Z</span>
                    </div>
                    <div className="text-[#E4E7EC] font-medium mt-0.5 truncate">{item.title}</div>
                    <div className="text-[#8B95A5] text-[11px] truncate">{item.detail}</div>
                  </div>
                ))}
                {liveWarnings.length === 0 && recentTimeline.length === 0 && (
                  <div className="px-3.5 py-6 text-center text-xs text-[#647082]">
                    No active warnings or recorded incidents.
                  </div>
                )}
              </div>
              <div className="px-3.5 py-2 border-t border-[#242832] bg-[#0E1014] text-right">
                <button
                  onClick={() => {
                    setNotifOpen(false);
                    onNavigateAlerts();
                  }}
                  className="text-xs font-medium text-[#38BDF8] hover:underline"
                >
                  Open Live Monitoring →
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};