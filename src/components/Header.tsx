import React, { useEffect, useState } from 'react';
import { Bell, Cpu, Radio, Wifi, WifiOff } from 'lucide-react';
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
  const [clock, setClock] = useState<string>(() => new Date().toISOString().replace('T', ' ').slice(0, 19));
  const [notifOpen, setNotifOpen] = useState(false);

  useEffect(() => {
    const id = window.setInterval(() => {
      setClock(new Date().toISOString().replace('T', ' ').slice(0, 19));
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  const statusColor =
    operatingStatus === 'CRITICAL'
      ? 'text-[#FF4545] border-[#FF4545]/60 bg-[#FF4545]/10'
      : operatingStatus === 'WARNING' || operatingStatus === 'DEGRADED'
        ? 'text-[#FFB020] border-[#FFB020]/60 bg-[#FFB020]/10'
        : operatingStatus === 'NOMINAL'
          ? 'text-[#39FF88] border-[#39FF88]/50 bg-[#39FF88]/10'
          : 'text-[#00D9FF] border-[#00D9FF]/50 bg-[#00D9FF]/10';

  const alertCount = liveWarnings.length;

  return (
    <header className="h-14 shrink-0 bg-[#0D131A] border-b border-[#223242] px-5 flex items-center justify-between gap-4 relative z-30">
      {/* Left: System Name & Robot ID */}
      <div className="flex items-center gap-4 min-w-0">
        <div className="flex items-center gap-2">
          <Radio className="w-4 h-4 text-[#00D9FF]" />
          <span className="font-display font-semibold tracking-[0.14em] text-sm uppercase text-[#E6EDF5] truncate">
            ROBO SENTINEL // INDUSTRIAL PREDICTIVE MAINTENANCE OS
          </span>
        </div>

        <div className="hidden md:flex items-center gap-2 px-2.5 py-1 bg-[#18232D] border border-[#283B4E] font-mono text-xs">
          <Cpu className="w-3.5 h-3.5 text-[#00D9FF]" />
          <span className="text-[#8FA4B8]">UNIT:</span>
          <span className="text-white font-semibold">{robotId}</span>
        </div>

        <div className={`hidden lg:flex items-center gap-1.5 px-2.5 py-0.5 border font-mono text-[11px] ${statusColor}`}>
          <span className="w-1.5 h-1.5 rounded-full bg-current animate-telemetry-pulse" />
          <span>{operatingStatus}</span>
        </div>
      </div>

      {/* Right: Connection, Clock, Notifications */}
      <div className="flex items-center gap-3 shrink-0">
        <div
          className={`flex items-center gap-1.5 px-2.5 py-1 border font-mono text-[11px] ${
            connected
              ? 'border-[#39FF88]/40 bg-[#39FF88]/10 text-[#39FF88]'
              : 'border-[#FF4545]/50 bg-[#FF4545]/10 text-[#FF4545]'
          }`}
        >
          {connected ? <Wifi className="w-3.5 h-3.5" /> : <WifiOff className="w-3.5 h-3.5" />}
          <span>{connected ? 'TELEMETRY LINKED' : 'LINK LOST'}</span>
        </div>

        <div className="hidden sm:flex items-center px-2.5 py-1 bg-[#111820] border border-[#223242] font-mono text-[11px] text-[#B8C7D6] tabular-nums">
          <span>{clock} UTC</span>
        </div>

        {/* Notification Bell */}
        <div className="relative">
          <button
            onClick={() => setNotifOpen((v) => !v)}
            aria-label="System Notifications"
            className={`relative p-2 border transition-colors ${
              alertCount > 0
                ? 'border-[#FFB020]/60 bg-[#FFB020]/10 text-[#FFB020] hover:bg-[#FFB020]/20'
                : 'border-[#223242] bg-[#111820] text-[#8FA4B8] hover:text-white hover:border-[#00D9FF]/50'
            }`}
          >
            <Bell className="w-4 h-4" />
            {alertCount > 0 && (
              <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 bg-[#FF4545] text-white font-mono text-[10px] font-bold flex items-center justify-center">
                {alertCount}
              </span>
            )}
          </button>

          {notifOpen && (
            <div className="absolute right-0 mt-2 w-80 bg-[#111820] border border-[#283B4E] shadow-2xl z-50">
              <div className="px-3 py-2 border-b border-[#223242] flex items-center justify-between bg-[#18232D]">
                <span className="font-mono text-[11px] uppercase tracking-wider text-[#00D9FF]">
                  System Alerts & Events
                </span>
                <button
                  onClick={() => setNotifOpen(false)}
                  className="font-mono text-[10px] text-[#8FA4B8] hover:text-white"
                >
                  CLOSE
                </button>
              </div>
              <div className="max-h-72 overflow-y-auto divide-y divide-[#1D2B38]">
                {liveWarnings.map((w, i) => (
                  <div key={`warn-${i}`} className="px-3 py-2 text-xs bg-[#FF4545]/5">
                    <div className="flex items-center justify-between font-mono text-[10px]">
                      <span className={w.level === 'CRITICAL' ? 'text-[#FF4545]' : 'text-[#FFB020]'}>
                        LIVE {w.level}
                      </span>
                      <span className="text-[#6B8096] uppercase">{w.sensor}</span>
                    </div>
                    <div className="text-[#E6EDF5] mt-0.5">{w.message}</div>
                  </div>
                ))}
                {recentTimeline.slice(0, 5).map((item) => (
                  <div key={item.id} className="px-3 py-2 text-xs hover:bg-[#18232D]/60">
                    <div className="flex items-center justify-between font-mono text-[10px] text-[#6B8096]">
                      <span className="uppercase">{item.kind}</span>
                      <span>{item.timestamp.slice(11, 19)}Z</span>
                    </div>
                    <div className="text-[#E6EDF5] font-medium mt-0.5 truncate">{item.title}</div>
                    <div className="text-[#8FA4B8] text-[11px] truncate">{item.detail}</div>
                  </div>
                ))}
                {liveWarnings.length === 0 && recentTimeline.length === 0 && (
                  <div className="px-3 py-6 text-center font-mono text-xs text-[#6B8096]">
                    No active warnings or recorded incidents.
                  </div>
                )}
              </div>
              <div className="px-3 py-2 border-t border-[#223242] bg-[#0D131A] text-right">
                <button
                  onClick={() => {
                    setNotifOpen(false);
                    onNavigateAlerts();
                  }}
                  className="font-mono text-[11px] text-[#00D9FF] hover:underline"
                >
                  OPEN LIVE TELEMETRY →
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
