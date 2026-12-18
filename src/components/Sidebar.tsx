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
  iconColor: string;
  badgeBg: string;
}

export const NAV_ITEMS: NavItem[] = [
  {
    id: 'overview',
    label: 'Overview',
    icon: LayoutDashboard,
    iconColor: 'text-cyan-400',
    badgeBg: 'bg-cyan-500/15',
  },
  {
    id: 'scanner',
    label: 'AI Threat Scanner',
    icon: ScanSearch,
    iconColor: 'text-emerald-400',
    badgeBg: 'bg-emerald-500/15',
  },
  {
    id: 'intelligence',
    label: 'Threat Intelligence',
    icon: Radar,
    iconColor: 'text-rose-400',
    badgeBg: 'bg-rose-500/15',
  },
  {
    id: 'history',
    label: 'Investigation History',
    icon: History,
    iconColor: 'text-amber-400',
    badgeBg: 'bg-amber-500/15',
  },
  {
    id: 'analytics',
    label: 'Model Analytics',
    icon: BarChart3,
    iconColor: 'text-violet-400',
    badgeBg: 'bg-violet-500/15',
  },
  {
    id: 'playground',
    label: 'API Playground',
    icon: Terminal,
    iconColor: 'text-sky-400',
    badgeBg: 'bg-sky-500/15',
  },
  {
    id: 'settings',
    label: 'Settings',
    icon: Settings,
    iconColor: 'text-amber-300',
    badgeBg: 'bg-amber-400/15',
  },
];

interface SidebarProps {
  activeRoute: NavRoute;
  onNavigate: (route: NavRoute) => void;
  settings: SecurityPolicySettings;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  collapsed?: boolean;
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
        fill="#080f1d"
        stroke="#d4af6a"
        strokeWidth="1.6"
      />
      <path
        d="M18 6.2L8.2 10.2V17.2C8.2 23.1 12.3 27.9 18 29.5C23.7 27.9 27.8 23.1 27.8 17.2V10.2L18 6.2Z"
        fill="#1e3a8a"
        fillOpacity="0.48"
        stroke="#60a5fa"
        strokeOpacity="0.65"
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
  collapsed = false,
  onReplayVault,
}: SidebarProps) {
  const renderNavContent = (isCollapsed: boolean) => (
    <div
      className={`ps-sidebar flex flex-col h-full bg-[#070c17] text-slate-100 shrink-0 border-r border-[#1b2a44] transition-all duration-200 ${
        isCollapsed ? 'w-[76px]' : 'w-64'
      }`}
    >
      {/* Brand Header */}
      <div
        className={`flex items-center h-16 border-b border-[#d4af6a]/20 shrink-0 ${
          isCollapsed ? 'justify-center px-2' : 'justify-between px-5'
        }`}
      >
        <div className="flex items-center gap-3 min-w-0">
          <PromptShieldLogoMark className="w-8 h-8 shrink-0" />
          {!isCollapsed && (
            <div className="min-w-0">
              <div className="font-bold text-[15px] tracking-wide text-[#f8e7c2] leading-none whitespace-nowrap">
                PROMPTSHIELD
              </div>
              <div className="text-[11px] text-slate-400 mt-1 whitespace-nowrap">
                LLM Security Vault
              </div>
            </div>
          )}
        </div>
        {!isCollapsed && (
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close navigation menu"
            className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Navigation */}
      <nav aria-label="Primary Navigation" className="flex-1 px-2.5 py-5 space-y-1.5 overflow-y-auto">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeRoute === item.id;
          return (
            <button
              key={item.id}
              type="button"
              title={isCollapsed ? item.label : undefined}
              onClick={() => {
                onNavigate(item.id);
                onCloseMobile();
              }}
              aria-current={isActive ? 'page' : undefined}
              className={`w-full flex items-center ${
                isCollapsed ? 'justify-center px-2' : 'gap-3 px-3'
              } py-2.5 rounded-lg text-[13.5px] font-medium transition-colors text-left whitespace-nowrap shrink-0 cursor-pointer ${
                isActive
                  ? 'bg-[#2563eb] text-white border border-blue-400/50 shadow-sm'
                  : 'text-slate-300 border border-transparent hover:text-[#f8e7c2] hover:bg-[#0e182b]/60'
              }`}
            >
              <span
                className={`inline-flex items-center justify-center w-7 h-7 rounded-md shrink-0 ${
                  isActive ? 'bg-white/15' : item.badgeBg
                }`}
              >
                <Icon
                  className={`w-4 h-4 shrink-0 ${
                    isActive ? 'text-white' : item.iconColor
                  }`}
                />
              </span>
              {!isCollapsed && <span className="truncate">{item.label}</span>}
            </button>
          );
        })}
      </nav>

      {/* Active Policy Threshold Summary */}
      {isCollapsed ? (
        onReplayVault && (
          <div className="p-2.5 border-t border-[#1e2e49] flex justify-center">
            <button
              type="button"
              title="Replay Vault Door"
              aria-label="Replay Vault Door"
              onClick={() => {
                onCloseMobile();
                onReplayVault();
              }}
              className="p-2.5 rounded-lg text-amber-400 hover:bg-amber-500/15 transition-colors cursor-pointer"
            >
              <DoorOpen className="w-4 h-4" />
            </button>
          </div>
        )
      ) : (
        <div className="ps-surface-muted m-3 p-4 rounded-xl bg-[#0c1526] border border-[#1f314f] shadow-[inset_0_1px_0_rgba(212,175,106,0.14)] space-y-3 text-xs">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-[#f8e7c2] font-semibold">
              <Activity className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span>Active Policy</span>
            </div>
            <span className="text-[11px] font-mono text-sky-400">
              v{settings.policyVersion}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3 pt-2.5 border-t border-[#1e2e49]/60 text-[11px] tabular-nums">
            <div>
              <div className="text-slate-400">Review ≥ {settings.mediumRiskThreshold}</div>
              <div className="font-mono font-semibold text-amber-400 mt-0.5">
                {settings.mediumRiskAction}
              </div>
            </div>
            <div>
              <div className="text-slate-400">Block ≥ {settings.highRiskThreshold}</div>
              <div className="font-mono font-semibold text-rose-400 mt-0.5">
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
              className="w-full flex items-center justify-center gap-2 pt-2.5 border-t border-[#1e2e49]/60 text-[11px] font-medium text-[#e5c787] hover:text-cyan-400 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <DoorOpen className="w-3.5 h-3.5 text-amber-400" />
              <span>Replay Vault Door</span>
            </button>
          )}
        </div>
      )}
    </div>
  );

  return (
    <>
      <aside className="hidden lg:flex shrink-0 relative z-20">{renderNavContent(collapsed)}</aside>

      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 flex lg:hidden bg-[#03060c]/80"
          onClick={(e) => {
            if (e.target === e.currentTarget) onCloseMobile();
          }}
        >
          <aside className="flex h-full">{renderNavContent(false)}</aside>
        </div>
      )}
    </>
  );
}
