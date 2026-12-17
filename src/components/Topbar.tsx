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
    <header className="h-16 bg-white/80 backdrop-blur-xl border-b border-slate-200/15 px-4 sm:px-6 flex items-center justify-between gap-4 shrink-0 relative z-20">
      {/* Left: Mobile menu + Brand / Page Breadcrumb */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
          className="lg:hidden p-2 -ml-2 rounded text-slate-500 hover:text-[#1d4ed8] hover:bg-[#1d4ed8]/10 transition-colors"
        >
          <Menu className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-2 lg:hidden">
          <PromptShieldLogoMark className="w-6 h-6 shrink-0" />
          <span className="font-cinema text-base tracking-[0.06em] text-[#0f172a] whitespace-nowrap">
            PROMPT<span className="text-[#1d4ed8]">SHIELD</span>
          </span>
        </div>

        <div className="hidden lg:flex items-center gap-2.5 text-sm min-w-0 font-mono">
          <span className="text-[11px] uppercase tracking-[0.16em] text-[#1d4ed8] font-bold whitespace-nowrap">
            SECTOR {activeNav?.code ?? '01'}
          </span>
          <span className="text-[#1d4ed8]/30" aria-hidden="true">
            //
          </span>
          <span className="text-[#0f172a] text-xs uppercase tracking-[0.14em] font-semibold truncate">
            {activeNav?.label ?? 'Overview'}
          </span>
        </div>
      </div>

      {/* Right: Environment, System Status, Notifications, Profile */}
      <div className="flex items-center gap-3 sm:gap-4 shrink-0">
        {/* Environment indicator */}
        <div className="hidden sm:flex items-center gap-1.5 text-[11px] font-mono text-slate-500 whitespace-nowrap px-2.5 py-1 bg-white border border-slate-200/15 chamfer-sm">
          <span className="uppercase tracking-wider">ENV:</span>
          <span className="font-bold text-[#0f172a]">{settings.environment}</span>
        </div>

        {/* System Status */}
        <button
          type="button"
          onClick={() => onNavigate('settings')}
          className="hidden md:inline-flex items-center gap-1.5 text-[11px] font-mono font-medium whitespace-nowrap px-2.5 py-1 bg-white border border-slate-200/15 hover:border-slate-200/40 transition-colors chamfer-sm"
        >
          {aiOperational ? (
            <>
              <CheckCircle2 className="w-3.5 h-3.5 text-[#1d4ed8] shrink-0" />
              <span className="text-[#0f172a]">
                {health?.aiProvider === 'MOCK_DEV'
                  ? 'AI ENGINE (MOCK)'
                  : 'AI ENGINE ONLINE'}
              </span>
            </>
          ) : (
            <>
              <AlertTriangle className="w-3.5 h-3.5 text-[#1d4ed8] shrink-0" />
              <span className="text-[#1d4ed8]">
                {health ? 'ENGINE UNCONFIGURED' : 'CHECKING STATUS'}
              </span>
            </>
          )}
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
            className="relative p-2 rounded border border-slate-200/15 bg-white text-slate-600 hover:text-[#1d4ed8] hover:border-slate-200/40 transition-colors"
          >
            <Bell className="w-4 h-4" />
            {recentHighAlerts.length > 0 && (
              <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-[#ef4444] shadow-[0_0_8px_#ef4444] animate-pulse" />
            )}
          </button>

          {notifOpen && (
            <div className="absolute right-0 mt-2 w-[min(calc(100vw-2rem),24rem)] hud-panel rounded-lg shadow-2xl z-40 overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-200/15 flex items-center justify-between bg-white">
                <span className="text-xs font-mono uppercase tracking-[0.12em] font-bold text-[#0f172a]">
                  High-Risk Threat Feed
                </span>
                <span className="text-[11px] font-mono text-[#ef4444] tabular-nums">
                  {recentHighAlerts.length} ACTIVE
                </span>
              </div>
              {recentHighAlerts.length === 0 ? (
                <div className="p-4 text-xs text-slate-500 font-mono">
                  No high-risk or blocked prompts recorded yet.
                </div>
              ) : (
                <div className="divide-y divide-[#f59e0b]/10 max-h-80 overflow-y-auto">
                  {recentHighAlerts.map((alert) => (
                    <button
                      key={alert.id}
                      type="button"
                      onClick={() => {
                        setNotifOpen(false);
                        onInspectScan(alert);
                      }}
                      className="w-full text-left px-4 py-3 hover:bg-[#1d4ed8]/[0.06] transition-colors flex items-start gap-3"
                    >
                      <ShieldAlert className="w-4 h-4 text-[#ef4444] shrink-0 mt-0.5" />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="font-semibold text-[#0f172a] truncate">
                            {THREAT_CATEGORY_LABELS[alert.analysis.classification]}
                          </span>
                          <span className="font-mono tabular-nums text-[#ef4444] font-bold shrink-0">
                            {alert.analysis.riskScore}/100
                          </span>
                        </div>
                        <p className="text-xs text-slate-600 truncate mt-0.5">{alert.prompt}</p>
                        <div className="text-[11px] text-slate-500 font-mono mt-1">
                          {alert.id} · {alert.applicationId}
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              )}
              <div className="px-4 py-2.5 border-t border-slate-200/15 bg-white">
                <button
                  type="button"
                  onClick={() => {
                    setNotifOpen(false);
                    onNavigate('history');
                  }}
                  className="text-xs font-mono uppercase tracking-wider font-bold text-[#1d4ed8] hover:underline"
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
            className="flex items-center gap-2 pl-2 pr-2.5 py-1.5 border border-slate-200/20 bg-white hover:border-slate-200/50 transition-colors text-xs chamfer-sm"
          >
            <span className="w-6 h-6 bg-[#1d4ed8]/15 border border-slate-200/40 text-[#1d4ed8] flex items-center justify-center shrink-0 chamfer-sm">
              <User className="w-3.5 h-3.5" />
            </span>
            <span className="hidden sm:inline font-mono font-bold text-[#0f172a] whitespace-nowrap">
              SECOPS LEAD
            </span>
            <ChevronDown className="w-3.5 h-3.5 text-slate-500 shrink-0" />
          </button>

          {profileOpen && (
            <div className="absolute right-0 mt-2 w-60 hud-panel rounded-lg shadow-2xl z-40 py-2">
              <div className="px-4 py-2 border-b border-slate-200/15">
                <div className="text-xs font-mono font-bold uppercase tracking-wider text-[#1d4ed8]">
                  Security Operations
                </div>
                <div className="text-[11px] text-slate-500 truncate mt-0.5">{settings.appName}</div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setProfileOpen(false);
                  onNavigate('scanner');
                }}
                className="w-full text-left px-4 py-2 text-xs text-[#0f172a] hover:bg-[#1d4ed8]/10 hover:text-[#1d4ed8] transition-colors"
              >
                Open AI Threat Scanner
              </button>
              <button
                type="button"
                onClick={() => {
                  setProfileOpen(false);
                  onNavigate('playground');
                }}
                className="w-full text-left px-4 py-2 text-xs text-[#0f172a] hover:bg-[#1d4ed8]/10 hover:text-[#1d4ed8] transition-colors"
              >
                Test REST API Contract
              </button>
              <button
                type="button"
                onClick={() => {
                  setProfileOpen(false);
                  onNavigate('settings');
                }}
                className="w-full text-left px-4 py-2 text-xs text-[#0f172a] hover:bg-[#1d4ed8]/10 hover:text-[#1d4ed8] transition-colors"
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
