import React from 'react';
import {
  Activity,
  Cpu,
  FileSearch,
  FileText,
  History,
  LayoutDashboard,
  Settings,
  ShieldCheck,
} from 'lucide-react';
import type { NavTab } from '../types/telemetry';

interface SidebarProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  backendOnline: boolean;
  liveRunning: boolean;
  aiProvider: string;
}

const NAV_ITEMS: Array<{
  id: NavTab;
  label: string;
  code: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'overview', label: 'Overview', code: 'SYS-01', icon: LayoutDashboard },
  { id: 'file-intelligence', label: 'File Intelligence', code: 'CSV-02', icon: FileSearch },
  { id: 'live-monitoring', label: 'Live Monitoring', code: 'TLM-03', icon: Activity },
  { id: 'history', label: 'Maintenance History', code: 'LOG-04', icon: History },
  { id: 'reports', label: 'Reports', code: 'RPT-05', icon: FileText },
  { id: 'settings', label: 'Settings', code: 'CFG-06', icon: Settings },
];

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  onSelectTab,
  backendOnline,
  liveRunning,
  aiProvider,
}) => {
  return (
    <aside className="w-64 shrink-0 bg-[#0D131A] border-r border-[#223242] flex flex-col justify-between select-none">
      <div>
        {/* Brand Emblem */}
        <div className="px-4 py-4 border-b border-[#223242] bg-[#090D12]">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 border border-[#00D9FF]/60 bg-[#00D9FF]/10 flex items-center justify-center shadow-hud-cyan">
              <Cpu className="w-5 h-5 text-[#00D9FF]" />
            </div>
            <div>
              <div className="font-display font-bold tracking-[0.14em] text-base text-white leading-none">
                ROBO SENTINEL
              </div>
              <div className="font-mono text-[10px] tracking-[0.12em] text-[#00D9FF] mt-1">
                OS v2.4 // TWIN CORE
              </div>
            </div>
          </div>
        </div>

        {/* Navigation Section */}
        <div className="px-3 pt-4 pb-2">
          <div className="px-2 pb-2 font-mono text-[10px] uppercase tracking-[0.18em] text-[#6B8096]">
            Control Modules
          </div>
          <nav className="space-y-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => onSelectTab(item.id)}
                  className={`w-full flex items-center justify-between px-3 py-2.5 text-left border transition-colors ${
                    isActive
                      ? 'bg-[#18232D] border-[#00D9FF]/60 text-white shadow-hud-cyan'
                      : 'bg-transparent border-transparent text-[#8FA4B8] hover:bg-[#111820] hover:border-[#223242] hover:text-[#E6EDF5]'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon
                      className={`w-4 h-4 ${isActive ? 'text-[#00D9FF]' : 'text-[#6B8096]'}`}
                    />
                    <span className="text-[13px] font-medium tracking-wide">{item.label}</span>
                  </span>
                  <span
                    className={`font-mono text-[10px] ${
                      isActive ? 'text-[#00D9FF]' : 'text-[#4F657A]'
                    }`}
                  >
                    {item.code}
                  </span>
                </button>
              );
            })}
          </nav>
        </div>
      </div>

      {/* Bottom Telemetry Subsystem Status */}
      <div className="p-3 border-t border-[#223242] bg-[#0B1016] space-y-2">
        <div className="flex items-center justify-between text-[11px] font-mono">
          <span className="text-[#6B8096]">API ENGINE</span>
          <span className={backendOnline ? 'text-[#39FF88]' : 'text-[#FF4545]'}>
            {backendOnline ? '● ONLINE' : '● OFFLINE'}
          </span>
        </div>
        <div className="flex items-center justify-between text-[11px] font-mono">
          <span className="text-[#6B8096]">LIVE STREAM</span>
          <span className={liveRunning ? 'text-[#00D9FF]' : 'text-[#8FA4B8]'}>
            {liveRunning ? '▶ ACTIVE 1Hz' : '⏸ STANDBY'}
          </span>
        </div>
        <div className="flex items-center justify-between text-[11px] font-mono">
          <span className="text-[#6B8096]">ML / AI CORE</span>
          <span className="text-[#E6EDF5] uppercase">{aiProvider}</span>
        </div>
        <div className="pt-1 border-t border-[#1A2633] flex items-center gap-1.5 text-[10px] font-mono text-[#6B8096]">
          <ShieldCheck className="w-3.5 h-3.5 text-[#39FF88]" />
          <span>SQLITE + ISOLATION FOREST</span>
        </div>
      </div>
    </aside>
  );
};
