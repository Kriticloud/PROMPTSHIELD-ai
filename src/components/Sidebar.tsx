import React from 'react';
import {
  Activity,
  BarChart3,
  DoorOpen,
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
  onReplayVault?: () => void;
}

export function PromptShieldLogoMark({ className = 'w-8 h-8' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 36 36"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M18 2.5L4.5 8V17.4C4.5 25.4 10.2 31.8 18 33.6C25.8 31.8 31.5 25.4 31.5 17.4V8L18 2.5Z"
        fill="#111318"
        stroke="#d4af6a"
        strokeWidth="1.6"
      />
      <path
        d="M18 6.2L8.2 10.2V17.2C8.2 23.1 12.3 27.9 18 29.5C23.7 27.9 27.8 23.1 27.8 17.2V10.2L18 6.2Z"
        fill="#1e3f7a"
        fillOpacity="0.45"
        stroke="#5b8ce0"
        strokeOpacity="0.7"
        strokeWidth="1"
      />
      <path
        d="M14 13.5L10.8 17.5L14 21.5"
        stroke="#e5c787"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M22 13.5L25.2 17.5L22 21.5"
        stroke="#e5c787"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M19.4 12.5L16.6 22.5"
        stroke="#7dd3fc"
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
  onReplayVault,
}: SidebarProps) {
  const navContent = (
    <div className="flex flex-col h-full ps-snakeskin-rail text-zinc-100 w-64 shrink-0 border-r border-[#d4af6a]/20">
      {/* Brand Header */}
      <div className="flex items-center justify-between px-5 h-16 border-b border-[#d4af6a]/20 shrink-0 bg-[#0b0c10]/70">
        <div className="flex items-center gap-3 min-w-0">
          <PromptShieldLogoMark className="w-8 h-8 shrink-0" />
          <div className="min-w-0">
            <div className="font-bold text-[15px] tracking-wide text-[#f5e2ba] leading-none whitespace-nowrap">
              PROMPTSHIELD
            </div>
            <div className="text-[11px] text-zinc-400 mt-1 whitespace-nowrap">
              LLM Security Vault
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation menu"
          className="lg:hidden p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/10 transition-colors"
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
              className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-[13.5px] font-medium transition-colors text-left whitespace-nowrap shrink-0 ${
                isActive
                  ? 'bg-gradient-to-b from-[#2a5ec0] to-[#214b99] text-white border border-[#d4af6a]/55 shadow-[inset_0_1px_0_rgba(245,226,186,0.28)]'
                  : 'text-zinc-300 border border-transparent hover:text-[#f5e2ba] hover:bg-[#191c23]/90 hover:border-[#d4af6a]/20'
              }`}
            >
              <Icon
                className={`w-4 h-4 shrink-0 ${
                  isActive ? 'text-[#f5e2ba]' : 'text-[#d4af6a]/80'
                }`}
              />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Active Policy Threshold Summary */}
      <div className="m-3 p-4 rounded-xl ps-card space-y-3 text-xs">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-[#f5e2ba] font-semibold">
            <Activity className="w-3.5 h-3.5 text-[#d4af6a] shrink-0" />
            <span>Active Policy</span>
          </div>
          <span className="text-[11px] font-mono text-sky-300">
            v{settings.policyVersion}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-3 pt-2.5 border-t border-[#262933] text-[11px] tabular-nums">
          <div>
            <div className="text-zinc-400">Review ≥ {settings.mediumRiskThreshold}</div>
            <div className="font-mono font-semibold text-amber-300 mt-0.5">
              {settings.mediumRiskAction}
            </div>
          </div>
          <div>
            <div className="text-zinc-400">Block ≥ {settings.highRiskThreshold}</div>
            <div className="font-mono font-semibold text-rose-300 mt-0.5">
              {settings.highRiskAction}
            </div>
          </div>
        </div>

        {onReplayVault && (
          <button
            type="button"
            onClick={() => {
              onCloseMobile();
              onReplayVault();
            }}
            className="w-full flex items-center justify-center gap-2 pt-2.5 border-t border-[#262933] text-[11px] font-medium text-[#e5c787] hover:text-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <DoorOpen className="w-3.5 h-3.5" />
            <span>Replay Vault Door</span>
          </button>
        )}
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:flex shrink-0 relative z-20">{navContent}</aside>

      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 flex lg:hidden bg-black/80"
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
