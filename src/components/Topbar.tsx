import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  CheckCircle2,
  ChevronDown,
  Menu,
  ShieldAlert,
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
  onOpenMobileMenu: () => void;
  onNavigate: (route: NavRoute) => void;
  onInspectScan: (scan: ScanRecord) => void;
}

export function Topbar({
  activeRoute,
  settings,
  health,
  scans,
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

  return (
    <header className="h-16 ps-snakeskin-rail border-b border-[#d4af6a]/20 px-4 sm:px-6 flex items-center justify-between gap-6 shrink-0 relative z-20 shadow-[inset_0_-1px_0_rgba(212,175,106,0.14)]">
      {/* Left: Mobile menu + Breadcrumb */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
          className="lg:hidden p-2 -ml-2 rounded-lg text-zinc-300 hover:text-[#f5e2ba] hover:bg-[#1c1f26] transition-colors"
        >
          <Menu className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-2 lg:hidden">
          <PromptShieldLogoMark className="w-6 h-6 shrink-0" />
          <span className="font-bold text-sm tracking-wide text-[#f5e2ba] whitespace-nowrap">
            PROMPTSHIELD
          </span>
        </div>

        <nav aria-label="Breadcrumb" className="hidden lg:flex items-center gap-2 text-sm min-w-0">
          <span className="text-zinc-400 font-medium whitespace-nowrap">Vault Workspace</span>
          <span className="text-[#d4af6a]/65" aria-hidden="true">
            /
          </span>
          <span className="text-[#f5e2ba] font-semibold truncate">
            {activeNav?.label ?? 'Overview'}
          </span>
        </nav>
      </div>

      {/* Right: Operational context, Alerts, Operator Menu */}
      <div className="flex items-center gap-3 shrink-0">
        <button
          type="button"
          onClick={() => onNavigate('settings')}
          className="hidden md:inline-flex items-center gap-2 text-xs font-medium text-zinc-300 hover:text-[#f5e2ba] px-3 py-1.5 rounded-lg border border-[#2b2e38] bg-[#16181e] hover:border-[#d4af6a]/45 transition-colors whitespace-nowrap shrink-0"
        >
          {aiOperational ? (
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
          ) : (
            <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0" />
          )}
          <span>{settings.environment}</span>
          <span className="text-zinc-600" aria-hidden="true">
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
            className="relative inline-flex items-center gap-1.5 px-2.5 py-2 rounded-lg border border-[#2b2e38] bg-[#16181e] text-zinc-300 hover:text-[#f5e2ba] hover:border-[#d4af6a]/45 transition-colors"
          >
            <Bell className="w-4 h-4" />
            {recentHighAlerts.length > 0 && (
              <span className="text-[11px] font-mono font-semibold tabular-nums text-red-400">
                {recentHighAlerts.length}
              </span>
            )}
          </button>

          {notifOpen && (
            <div className="absolute right-0 mt-2 w-80 sm:w-96 ps-card rounded-xl shadow-2xl z-40 overflow-hidden">
              <div className="px-4 py-3 border-b border-[#d4af6a]/20 flex items-center justify-between bg-[#0e1015]/95">
                <span className="text-xs font-semibold text-[#f5e2ba]">
                  High-Risk Threat Feed
                </span>
                <span className="text-xs font-mono text-red-400 tabular-nums">
                  {recentHighAlerts.length} active
                </span>
              </div>
              {recentHighAlerts.length === 0 ? (
                <div className="p-4 text-xs text-zinc-400">
                  No high-risk or blocked prompts recorded yet.
                </div>
              ) : (
                <div className="divide-y divide-[#232630] max-h-80 overflow-y-auto">
                  {recentHighAlerts.map((alert) => (
                    <button
                      key={alert.id}
                      type="button"
                      onClick={() => {
                        setNotifOpen(false);
                        onInspectScan(alert);
                      }}
                      className="w-full text-left px-4 py-3 hover:bg-[#1e2129] transition-colors flex items-start gap-3"
                    >
                      <ShieldAlert className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="font-semibold text-zinc-100 truncate">
                            {THREAT_CATEGORY_LABELS[alert.analysis.classification]}
                          </span>
                          <span className="font-mono tabular-nums text-red-400 font-semibold shrink-0">
                            {alert.analysis.riskScore}/100
                          </span>
                        </div>
                        <p className="text-xs text-zinc-400 truncate mt-0.5">{alert.prompt}</p>
                        <div className="text-[11px] text-zinc-500 font-mono mt-1">
                          {alert.id} · {alert.applicationId}
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              )}
              <div className="px-4 py-2.5 border-t border-[#262933] bg-[#111318]">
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
            className="flex items-center gap-2 pl-2 pr-2.5 py-1.5 rounded-lg border border-[#2b2e38] bg-[#16181e] hover:border-[#d4af6a]/45 transition-colors text-xs whitespace-nowrap shrink-0"
          >
            <span className="w-6 h-6 rounded-md bg-[#1f222a] border border-[#d4af6a]/40 text-[#e5c787] flex items-center justify-center shrink-0">
              <User className="w-3.5 h-3.5" />
            </span>
            <span className="hidden sm:inline font-semibold text-zinc-100">
              Security Lead
            </span>
            <ChevronDown className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
          </button>

          {profileOpen && (
            <div className="absolute right-0 mt-2 w-60 ps-card rounded-xl shadow-2xl z-40 py-2">
              <div className="px-4 py-2 border-b border-[#d4af6a]/20">
                <div className="text-xs font-semibold text-[#f5e2ba]">
                  Security Operations
                </div>
                <div className="text-[11px] text-zinc-400 truncate mt-0.5">{settings.appName}</div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setProfileOpen(false);
                  onNavigate('scanner');
                }}
                className="w-full text-left px-4 py-2 text-xs text-zinc-300 hover:bg-[#1e2129] hover:text-[#f5e2ba] transition-colors"
              >
                Open AI Threat Scanner
              </button>
              <button
                type="button"
                onClick={() => {
                  setProfileOpen(false);
                  onNavigate('playground');
                }}
                className="w-full text-left px-4 py-2 text-xs text-zinc-300 hover:bg-[#1e2129] hover:text-[#f5e2ba] transition-colors"
              >
                Test REST API Contract
              </button>
              <button
                type="button"
                onClick={() => {
                  setProfileOpen(false);
                  onNavigate('settings');
                }}
                className="w-full text-left px-4 py-2 text-xs text-zinc-300 hover:bg-[#1e2129] hover:text-[#f5e2ba] transition-colors"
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
