import React from 'react';
import { motion } from 'motion/react';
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
import { ScrambleText } from './ScrambleText';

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
  code: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

export const NAV_ITEMS: NavItem[] = [
  { id: 'overview', code: '01', label: 'Overview', icon: LayoutDashboard },
  { id: 'scanner', code: '02', label: 'AI Threat Scanner', icon: ScanSearch },
  { id: 'intelligence', code: '03', label: 'Threat Intelligence', icon: Radar },
  { id: 'history', code: '04', label: 'Investigation History', icon: History },
  { id: 'analytics', code: '05', label: 'Model Analytics', icon: BarChart3 },
  { id: 'playground', code: '06', label: 'API Playground', icon: Terminal },
  { id: 'settings', code: '07', label: 'Settings', icon: Settings },
];

interface SidebarProps {
  activeRoute: NavRoute;
  onNavigate: (route: NavRoute) => void;
  settings: SecurityPolicySettings;
  mobileOpen: boolean;
  onCloseMobile: () => void;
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
        fill="#0f172a"
        stroke="#2563eb"
        strokeWidth="1.6"
      />
      <path
        d="M18 6.2L8.2 10.2V17.2C8.2 23.1 12.3 27.9 18 29.5C23.7 27.9 27.8 23.1 27.8 17.2V10.2L18 6.2Z"
        fill="#1e3a8a"
        fillOpacity="0.45"
        stroke="#60a5fa"
        strokeOpacity="0.5"
        strokeWidth="1"
      />
      <path
        d="M14 13.5L10.8 17.5L14 21.5"
        stroke="#60a5fa"
        strokeWidth="2"
        strokeLinecap="square"
      />
      <path
        d="M22 13.5L25.2 17.5L22 21.5"
        stroke="#60a5fa"
        strokeWidth="2"
        strokeLinecap="square"
      />
      <path
        d="M19.4 12.5L16.6 22.5"
        stroke="#ffffff"
        strokeWidth="1.8"
        strokeLinecap="square"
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
    <div className="flex flex-col h-full bg-white/90 backdrop-blur-xl text-[#0f172a] w-68 shrink-0 border-r border-slate-200/15 relative">
      {/* Subtle vertical edge energy line */}
      <div
        aria-hidden="true"
        className="absolute top-0 right-0 bottom-0 w-px bg-gradient-to-b from-[#f59e0b]/40 via-[#f59e0b]/10 to-transparent pointer-events-none"
      />

      {/* Brand Header */}
      <div className="flex items-center justify-between px-5 h-16 border-b border-slate-200/15 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <div className="relative shrink-0">
            <PromptShieldLogoMark className="w-8 h-8 drop-shadow-sm" />
          </div>
          <div className="min-w-0">
            <div className="font-cinema text-[19px] tracking-[0.06em] text-[#0f172a] leading-none whitespace-nowrap">
              PROMPT<span className="text-[#1d4ed8]">SHIELD</span>
            </div>
            <div className="font-mono text-[10px] tracking-[0.18em] text-slate-500 uppercase mt-1 whitespace-nowrap">
              SYS//DEFENSE-26
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation menu"
          className="lg:hidden p-1.5 rounded text-slate-500 hover:text-[#1d4ed8] hover:bg-[#1d4ed8]/10 transition-colors"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Section Tag */}
      <div className="px-5 pt-5 pb-2 flex items-center justify-between text-[10px] font-mono tracking-[0.2em] text-slate-500 uppercase">
        <span>Command Sectors</span>
        <span className="text-[#1d4ed8]/70">7 ONLINE</span>
      </div>

      {/* Navigation */}
      <nav aria-label="Primary Navigation" className="flex-1 px-3 pb-4 space-y-1.5 overflow-y-auto">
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
              className={`group relative w-full flex items-center gap-3 px-3.5 py-2.5 text-[13.5px] font-medium transition-colors text-left whitespace-nowrap chamfer-sm ${
                isActive
                  ? 'text-white font-semibold'
                  : 'text-slate-600 hover:text-[#0f172a] hover:bg-[#1d4ed8]/[0.06]'
              }`}
            >
              {isActive && (
                <motion.div
                  layoutId="nav-active-pill"
                  transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                  className="absolute inset-0 bg-[#1d4ed8] shadow-md -z-10"
                />
              )}

              {!isActive && (
                <span
                  aria-hidden="true"
                  className="absolute left-0 top-2 bottom-2 w-[2px] bg-[#1d4ed8] scale-y-0 group-hover:scale-y-100 transition-transform origin-center"
                />
              )}

              <span
                className={`font-mono text-[10px] tracking-wider shrink-0 ${
                  isActive ? 'text-white/75 font-bold' : 'text-[#1d4ed8]/50 group-hover:text-[#1d4ed8]'
                }`}
              >
                {item.code}
              </span>
              <Icon
                className={`w-4 h-4 shrink-0 transition-transform duration-200 group-hover:scale-110 ${
                  isActive ? 'text-white' : 'text-slate-500 group-hover:text-[#1d4ed8]'
                }`}
              />
              <ScrambleText text={item.label} className="truncate tracking-wide" />
            </button>
          );
        })}
      </nav>

      {/* Active Guardrail Telemetry Card */}
      <div className="m-3 p-3.5 chamfer-md bg-slate-50/95 border border-slate-200/25 space-y-2.5 text-xs relative overflow-hidden">
        <div
          aria-hidden="true"
          className="absolute top-0 left-0 right-0 h-[1px] bg-gradient-to-r from-transparent via-[#f59e0b]/60 to-transparent"
        />
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-[#0f172a] font-semibold tracking-wide">
            <Activity className="w-3.5 h-3.5 text-[#1d4ed8] shrink-0" />
            <span className="uppercase text-[11px] font-mono tracking-[0.12em]">Active Guardrail</span>
          </div>
          <span className="inline-flex items-center gap-1.5 font-mono text-[10px] text-[#1d4ed8]">
            <span className="w-1.5 h-1.5 rounded-full bg-[#1d4ed8] animate-pulse" />
            ARMED
          </span>
        </div>
        <div className="grid grid-cols-2 gap-2 pt-1 border-t border-slate-200/10 text-[11px] text-slate-500 tabular-nums font-mono">
          <div>
            <div className="text-[10px] uppercase">Review â‰¥ {settings.mediumRiskThreshold}</div>
            <div className="text-[#1d4ed8] font-bold mt-0.5">{settings.mediumRiskAction}</div>
          </div>
          <div>
            <div className="text-[10px] uppercase">Block â‰¥ {settings.highRiskThreshold}</div>
            <div className="text-[#ef4444] font-bold mt-0.5">{settings.highRiskAction}</div>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop persistent sidebar */}
      <aside className="hidden lg:flex shrink-0 relative z-20">{navContent}</aside>

      {/* Mobile slide-over drawer */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 flex lg:hidden bg-black/75 backdrop-blur-sm"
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
