import React from 'react';
import {
  Activity,
  BarChart3,
  History,
  LayoutDashboard,
  Radar,
  ScanSearch,
  Settings,
  Terminal,
  X,
} from 'lucide-react';
import type { SecurityPolicySettings } from '../shared/security';

export type NavRoute =
  | 'overview'
  | 'scanner'
  | 'intelligence'
  | 'history'
  | 'analytics'
  | 'playground'
  | 'settings';

export interface NavItem {
  id: NavRoute;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

export const NAV_ITEMS: NavItem[] = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'scanner', label: 'AI Threat Scanner', icon: ScanSearch },
  { id: 'intelligence', label: 'Threat Intelligence', icon: Radar },
  { id: 'history', label: 'Investigation History', icon: History },
  { id: 'analytics', label: 'Model Analytics', icon: BarChart3 },
  { id: 'playground', label: 'API Playground', icon: Terminal },
  { id: 'settings', label: 'Settings', icon: Settings },
];

interface SidebarProps {
  activeRoute: NavRoute;
  onNavigate: (route: NavRoute) => void;
  settings: SecurityPolicySettings;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export function PromptShieldLogoMark({ className = 'w-7 h-7' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M16 2.5L4.5 7.2V15.4C4.5 22.6 9.4 28.4 16 30C22.6 28.4 27.5 22.6 27.5 15.4V7.2L16 2.5Z"
        fill="#0B192C"
        stroke="#2563EB"
        strokeWidth="1.75"
      />
      <path
        d="M12.5 12L9.5 16L12.5 20"
        stroke="#60A5FA"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M19.5 12L22.5 16L19.5 20"
        stroke="#60A5FA"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M17.2 11L14.8 21"
        stroke="#FFFFFF"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function Sidebar({
  activeRoute,
  onNavigate,
  settings,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const navContent = (
    <div className="flex flex-col h-full bg-[#0B192C] text-slate-200 w-64 shrink-0 border-r border-[#132743]">
      {/* Brand */}
      <div className="flex items-center justify-between px-5 h-16 border-b border-[#132743]">
        <div className="flex items-center gap-2.5 min-w-0">
          <PromptShieldLogoMark className="w-7 h-7 shrink-0" />
          <div className="min-w-0">
            <div className="text-[15px] font-bold tracking-tight text-white whitespace-nowrap">
              PROMPTSHIELD
            </div>
            <div className="text-[11px] text-slate-400 whitespace-nowrap">
              LLM Firewall Platform
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation menu"
          className="lg:hidden p-1.5 rounded-md text-slate-400 hover:text-white hover:bg-[#132743]"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Navigation */}
      <nav aria-label="Primary Navigation" className="flex-1 px-3 py-5 space-y-1 overflow-y-auto">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeRoute === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onNavigate(item.id);
                onCloseMobile();
              }}
              aria-current={isActive ? 'page' : undefined}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-[13.5px] font-medium transition-colors text-left whitespace-nowrap ${
                isActive
                  ? 'bg-[#2563EB] text-white'
                  : 'text-slate-300 hover:bg-[#132743] hover:text-white'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Policy Summary */}
      <div className="px-4 py-4 border-t border-[#132743] space-y-2 text-xs">
        <div className="flex items-center gap-2 text-slate-300 font-medium">
          <Activity className="w-3.5 h-3.5 text-blue-400 shrink-0" />
          <span>Active Guardrail Policy</span>
        </div>
        <div className="grid grid-cols-2 gap-2 text-[11px] text-slate-400 tabular-nums">
          <div>
            <div>Review ≥ {settings.mediumRiskThreshold}</div>
            <div className="text-slate-300 font-medium">{settings.mediumRiskAction}</div>
          </div>
          <div>
            <div>Block ≥ {settings.highRiskThreshold}</div>
            <div className="text-slate-300 font-medium">{settings.highRiskAction}</div>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop persistent sidebar */}
      <aside className="hidden lg:flex shrink-0">{navContent}</aside>

      {/* Mobile slide-over drawer */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 flex lg:hidden bg-[#071120]/50"
          onClick={(e) => {
            if (e.target === e.currentTarget) onCloseMobile();
          }}
        >
          <aside className="flex h-full">{navContent}</aside>
        </div>
      )}
    </>
  );
}
