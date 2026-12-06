import React from 'react';
import {
  Activity,
  Cpu,
  FileSearch,
  FileText,
  History,
  LayoutDashboard,
  Settings,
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
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'file-intelligence', label: 'File Intelligence', icon: FileSearch },
  { id: 'live-monitoring', label: 'Live Monitoring', icon: Activity },
  { id: 'history', label: 'Maintenance History', icon: History },
  { id: 'reports', label: 'Reports', icon: FileText },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  onSelectTab,
  backendOnline,
  liveRunning,
  aiProvider,
}) => {
  return (
    <aside className="w-full md:w-60 shrink-0 bg-[#111318] border-b md:border-b-0 md:border-r border-[#242832] flex flex-col justify-between select-none">
      <div>
        <div className="h-14 px-4 border-b border-[#242832] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-md bg-[#1A1E27] border border-[#2C3240] flex items-center justify-center">
              <Cpu className="w-4 h-4 text-[#38BDF8]" />
            </div>
            <span className="font-semibold tracking-tight text-sm text-white">
              RoboSentinel
            </span>
          </div>
          <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-[#1A1E27] border border-[#2A303D] text-[#8B95A5]">
            v2.4
          </span>
        </div>

        <div className="p-3">
          <div className="px-2.5 pb-2 text-[11px] font-medium uppercase tracking-wider text-[#647082]">
            Navigation
          </div>
          <nav className="space-y-0.5">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => onSelectTab(item.id)}
                  className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-md text-left text-[13px] font-medium transition-colors ${
                    isActive
                      ? 'bg-[#1B1F28] text-white border border-[#2E3442]'
                      : 'text-[#94A0B2] border border-transparent hover:bg-[#171A22] hover:text-[#E4E7EC]'
                  }`}
                >
                  <Icon
                    className={`w-4 h-4 shrink-0 ${
                      isActive ? 'text-[#38BDF8]' : 'text-[#647082]'
                    }`}
                  />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>
      </div>

      <div className="p-3.5 border-t border-[#242832] bg-[#0E1014] space-y-2">
        <div className="flex items-center justify-between text-[11px]">
          <span className="text-[#647082]">API Server</span>
          <span className="flex items-center gap-1.5 font-mono text-[#E4E7EC]">
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                backendOnline ? 'bg-[#22C55E]' : 'bg-[#EF4444]'
              }`}
            />
            {backendOnline ? 'Online' : 'Offline'}
          </span>
        </div>
        <div className="flex items-center justify-between text-[11px]">
          <span className="text-[#647082]">Live Stream</span>
          <span className="flex items-center gap-1.5 font-mono text-[#E4E7EC]">
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                liveRunning ? 'bg-[#38BDF8] animate-telemetry-pulse' : 'bg-[#647082]'
              }`}
            />
            {liveRunning ? '1 Hz' : 'Standby'}
          </span>
        </div>
        <div className="flex items-center justify-between text-[11px]">
          <span className="text-[#647082]">Diagnostics</span>
          <span className="font-mono text-[#94A0B2] uppercase">{aiProvider}</span>
        </div>
      </div>
    </aside>
  );
};