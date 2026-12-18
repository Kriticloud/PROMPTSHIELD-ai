import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  CheckCircle2,
  ChevronDown,
  Menu,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  ShieldAlert,
  Sun,
  User,
} from 'lucide-react';
import {
  THREAT_CATEGORY_LABELS,
  type ScanRecord,
  type SecurityPolicySettings,
  type SystemHealthStatus,
} from '../shared/security';
import { NAV_ITEMS, PromptShieldLogoMark, type NavRoute } from './Sidebar';

interface TopbarProps {
  activeRoute: NavRoute;
  settings: SecurityPolicySettings;
  health: SystemHealthStatus | null;
  scans: ScanRecord[];
  theme: 'dark' | 'light';
  sidebarCollapsed: boolean;
  onToggleTheme: () => void;
  onToggleSidebar: () => void;
  onOpenMobileMenu: () => void;
  onNavigate: (route: NavRoute) => void;
  onInspectScan: (scan: ScanRecord) => void;
}

export function Topbar({
  activeRoute,
  settings,
  health,
  scans,
  theme,
  sidebarCollapsed,
  onToggleTheme,
  onToggleSidebar,
  onOpenMobileMenu,
  onNavigate,
  onInspectScan,
}: TopbarProps) {
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const notifRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);

  const activeNav = NAV_ITEMS.find((item) => item.id === activeRoute);
  const recentHighAlerts = scans
    .filter((s) => s.analysis.riskLevel === 'HIGH' || s.analysis.decision === 'BLOCK')
    .slice(0, 5);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setProfileOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setNotifOpen(false);
        setProfileOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, []);

  const aiOperational = health?.aiService === 'OPERATIONAL';
  const ActiveIcon = activeNav?.icon;

  return (
    <header className="ps-topbar h-16 bg-[#080e1b] border-b border-[#1c2b45] px-3 sm:px-6 flex items-center justify-between gap-2 sm:gap-4 shrink-0 relative z-20 shadow-[inset_0_-1px_0_rgba(212,175,106,0.1)]">
      {/* Left: Mobile menu / Desktop sidebar toggle + Breadcrumb */}
      <div className="flex items-center gap-2 sm:gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
          className="lg:hidden p-2 -ml-1 rounded-lg text-cyan-400 hover:bg-[#121e33]/40 transition-colors cursor-pointer"
        >
          <Menu className="w-5 h-5" />
        </button>

        <button
          type="button"
          onClick={onToggleSidebar}
          aria-label={sidebarCollapsed ? 'Expand navigation bar' : 'Collapse navigation bar'}
          title={sidebarCollapsed ? 'Expand navigation bar' : 'Collapse navigation bar'}
          className="hidden lg:inline-flex p-2 -ml-2 rounded-lg text-cyan-400 hover:bg-[#121e33]/50 border border-transparent hover:border-[#243654] transition-colors cursor-pointer"
        >
          {sidebarCollapsed ? (
            <PanelLeftOpen className="w-4 h-4" />
          ) : (
            <PanelLeftClose className="w-4 h-4" />
          )}
        </button>

        <div className="flex items-center gap-2 lg:hidden min-w-0">
          <PromptShieldLogoMark className="w-6 h-6 shrink-0" />
          <span className="font-bold text-sm tracking-wide text-[#f8e7c2] whitespace-nowrap truncate">
            PROMPTSHIELD
          </span>
        </div>

        <nav aria-label="Breadcrumb" className="hidden lg:flex items-center gap-2 text-sm min-w-0">
          <span className="text-slate-400 font-medium whitespace-nowrap">Vault Workspace</span>
          <span className="text-[#d4af6a]/60" aria-hidden="true">
            /
          </span>
          {ActiveIcon && (
            <ActiveIcon className={`w-4 h-4 shrink-0 ${activeNav?.iconColor ?? 'text-cyan-400'}`} />
          )}
          <span className="text-[#f8e7c2] font-semibold truncate">
            {activeNav?.label ?? 'Overview'}
          </span>
        </nav>
      </div>

      {/* Right: Operational context, Theme Toggle, Alerts, Operator Menu */}
      <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
        <button
          type="button"
          onClick={onToggleTheme}
          aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
          title={`Switch to ${theme === 'dark' ? 'Light' : 'Dark'} mode`}
          className="ps-surface-muted inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[#243654] bg-[#0d1626] text-xs font-medium text-slate-200 hover:border-[#d4af6a]/50 transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          {theme === 'dark' ? (
            <>
              <Sun className="w-3.5 h-3.5 text-amber-400" />
              <span className="hidden sm:inline">Light</span>
            </>
          ) : (
            <>
              <Moon className="w-3.5 h-3.5 text-indigo-500" />
              <span className="hidden sm:inline">Dark</span>
            </>
          )}
        </button>

        <button
          type="button"
          onClick={() => onNavigate('settings')}
          className="ps-surface-muted hidden md:inline-flex items-center gap-2 text-xs font-medium text-slate-300 hover:text-[#f8e7c2] px-3 py-1.5 rounded-lg border border-[#243654] bg-[#0d1626] hover:border-[#d4af6a]/45 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          {aiOperational ? (
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
          ) : (
            <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0" />
          )}
          <span>{settings.environment}</span>
          <span className="text-slate-600" aria-hidden="true">
            ·
          </span>
          <span>
            {aiOperational
              ? health?.aiProvider === 'MOCK_DEV'
                ? 'Mock Gemini Engine'
                : 'Gemini Firewall Online'
              : health
                ? 'Deterministic Mode'
                : 'Checking Engine'}
          </span>
        </button>

        {/* Notifications */}
        <div className="relative" ref={notifRef}>
          <button
            type="button"
            onClick={() => {
              setNotifOpen((v) => !v);
              setProfileOpen(false);
            }}
            aria-label={`Security alerts (${recentHighAlerts.length})`}
            aria-expanded={notifOpen}
            className="relative inline-flex items-center gap-1.5 px-2.5 py-2 rounded-lg border border-[#243654] bg-[#0d1626] text-slate-300 hover:text-[#f8e7c2] hover:border-[#d4af6a]/45 transition-colors"
          >
            <Bell className="w-4 h-4" />
            {recentHighAlerts.length > 0 && (
              <span className="text-[11px] font-mono font-semibold tabular-nums text-red-400">
                {recentHighAlerts.length}
              </span>
            )}
          </button>

          {notifOpen && (
            <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-[#0d1626] border border-[#273a5c] rounded-xl shadow-2xl z-40 overflow-hidden">
              <div className="px-4 py-3 border-b border-[#1d2c46] flex items-center justify-between bg-[#09111f]">
                <span className="text-xs font-semibold text-[#f8e7c2]">
                  High-Risk Threat Feed
                </span>
                <span className="text-xs font-mono text-red-400 tabular-nums">
                  {recentHighAlerts.length} active
                </span>
              </div>
              {recentHighAlerts.length === 0 ? (
                <div className="p-4 text-xs text-slate-400">
                  No high-risk or blocked prompts recorded yet.
                </div>
              ) : (
                <div className="divide-y divide-[#1a2842] max-h-80 overflow-y-auto">
                  {recentHighAlerts.map((alert) => (
                    <button
                      key={alert.id}
                      type="button"
                      onClick={() => {
                        setNotifOpen(false);
                        onInspectScan(alert);
                      }}
                      className="w-full text-left px-4 py-3 hover:bg-[#132038] transition-colors flex items-start gap-3"
                    >
                      <ShieldAlert className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="font-semibold text-slate-100 truncate">
                            {THREAT_CATEGORY_LABELS[alert.analysis.classification]}
                          </span>
                          <span className="font-mono tabular-nums text-red-400 font-semibold shrink-0">
                            {alert.analysis.riskScore}/100
                          </span>
                        </div>
                        <p className="text-xs text-slate-400 truncate mt-0.5">{alert.prompt}</p>
                        <div className="text-[11px] text-slate-500 font-mono mt-1">
                          {alert.id} · {alert.applicationId}
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              )}
              <div className="px-4 py-2.5 border-t border-[#1d2c46] bg-[#09111f]">
                <button
                  type="button"
                  onClick={() => {
                    setNotifOpen(false);
                    onNavigate('history');
                  }}
                  className="text-xs font-semibold text-sky-400 hover:text-sky-300 hover:underline"
                >
                  View all investigation records →
                </button>
              </div>
            </div>
          )}
        </div>

        {/* User profile */}
        <div className="relative" ref={profileRef}>
          <button
            type="button"
            onClick={() => {
              setProfileOpen((v) => !v);
              setNotifOpen(false);
            }}
            aria-expanded={profileOpen}
            className="flex items-center gap-2 pl-2 pr-2.5 py-1.5 rounded-lg border border-[#243654] bg-[#0d1626] hover:border-[#d4af6a]/45 transition-colors text-xs whitespace-nowrap shrink-0"
          >
            <span className="w-6 h-6 rounded-md bg-[#162542] border border-[#d4af6a]/35 text-[#e5c787] flex items-center justify-center shrink-0">
              <User className="w-3.5 h-3.5" />
            </span>
            <span className="hidden sm:inline font-semibold text-slate-100">
              Security Lead
            </span>
            <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          </button>

          {profileOpen && (
            <div className="absolute right-0 mt-2 w-60 bg-[#0d1626] border border-[#273a5c] rounded-xl shadow-2xl z-40 py-2">
              <div className="px-4 py-2 border-b border-[#1d2c46]">
                <div className="text-xs font-semibold text-[#f8e7c2]">
                  Security Operations
                </div>
                <div className="text-[11px] text-slate-400 truncate mt-0.5">{settings.appName}</div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setProfileOpen(false);
                  onNavigate('scanner');
                }}
                className="w-full text-left px-4 py-2 text-xs text-slate-300 hover:bg-[#132038] hover:text-[#f8e7c2] transition-colors"
              >
                Open AI Threat Scanner
              </button>
              <button
                type="button"
                onClick={() => {
                  setProfileOpen(false);
                  onNavigate('playground');
                }}
                className="w-full text-left px-4 py-2 text-xs text-slate-300 hover:bg-[#132038] hover:text-[#f8e7c2] transition-colors"
              >
                Test REST API Contract
              </button>
              <button
                type="button"
                onClick={() => {
                  setProfileOpen(false);
                  onNavigate('settings');
                }}
                className="w-full text-left px-4 py-2 text-xs text-slate-300 hover:bg-[#132038] hover:text-[#f8e7c2] transition-colors"
              >
                Firewall Policy Settings
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
