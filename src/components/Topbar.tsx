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
    <header className="h-16 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-4 shrink-0">
      {/* Left: Mobile menu + Brand / Page Breadcrumb */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
          className="lg:hidden p-2 -ml-2 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-100"
        >
          <Menu className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-2 lg:hidden">
          <PromptShieldLogoMark className="w-6 h-6 shrink-0" />
          <span className="font-bold text-sm tracking-tight text-[#0B192C] whitespace-nowrap">
            PROMPTSHIELD
          </span>
        </div>

        <div className="hidden lg:flex items-center gap-2 text-sm min-w-0">
          <span className="font-semibold text-[#0B192C] whitespace-nowrap">PROMPTSHIELD</span>
          <span className="text-slate-300" aria-hidden="true">
            /
          </span>
          <span className="text-slate-600 font-medium truncate">
            {activeNav?.label ?? 'Overview'}
          </span>
        </div>
      </div>

      {/* Right: Environment, System Status, Notifications, Profile */}
      <div className="flex items-center gap-3 sm:gap-5 shrink-0">
        {/* Environment indicator */}
        <div className="hidden sm:flex items-center gap-1.5 text-xs text-slate-600 whitespace-nowrap">
          <span className="text-slate-400">Env:</span>
          <span className="font-semibold text-[#0B192C]">{settings.environment}</span>
        </div>

        <span className="hidden sm:block h-4 w-px bg-slate-200" aria-hidden="true" />

        {/* System Status */}
        <button
          type="button"
          onClick={() => onNavigate('settings')}
          className="hidden md:inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap hover:opacity-80 transition-opacity"
        >
          {aiOperational ? (
            <>
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              <span className="text-slate-700">
                {health?.aiProvider === 'MOCK_DEV'
                  ? 'AI Engine (Mock Dev)'
                  : 'AI Engine Operational'}
              </span>
            </>
          ) : (
            <>
              <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
              <span className="text-amber-700">
                {health ? 'AI Engine Unconfigured' : 'Checking Status'}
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
            className="relative p-2 rounded-lg text-slate-600 hover:text-[#0B192C] hover:bg-slate-100 transition-colors"
          >
            <Bell className="w-4 h-4" />
            {recentHighAlerts.length > 0 && (
              <span className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-red-600" />
            )}
          </button>

          {notifOpen && (
            <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white rounded-lg border border-slate-200 shadow-lg z-40 overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
                <span className="text-xs font-semibold text-[#0B192C]">
                  Recent High-Risk Alerts
                </span>
                <span className="text-xs text-slate-500 tabular-nums">
                  {recentHighAlerts.length} active
                </span>
              </div>
              {recentHighAlerts.length === 0 ? (
                <div className="p-4 text-xs text-slate-500">
                  No high-risk or blocked prompts recorded yet.
                </div>
              ) : (
                <div className="divide-y divide-slate-100 max-h-80 overflow-y-auto">
                  {recentHighAlerts.map((alert) => (
                    <button
                      key={alert.id}
                      type="button"
                      onClick={() => {
                        setNotifOpen(false);
                        onInspectScan(alert);
                      }}
                      className="w-full text-left px-4 py-3 hover:bg-slate-50 transition-colors flex items-start gap-3"
                    >
                      <ShieldAlert className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="font-semibold text-[#0B192C] truncate">
                            {THREAT_CATEGORY_LABELS[alert.analysis.classification]}
                          </span>
                          <span className="font-mono tabular-nums text-red-700 font-semibold shrink-0">
                            {alert.analysis.riskScore}/100
                          </span>
                        </div>
                        <p className="text-xs text-slate-600 truncate mt-0.5">{alert.prompt}</p>
                        <div className="text-[11px] text-slate-400 font-mono mt-1">
                          {alert.id} · {alert.applicationId}
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              )}
              <div className="px-4 py-2.5 border-t border-slate-200 bg-slate-50">
                <button
                  type="button"
                  onClick={() => {
                    setNotifOpen(false);
                    onNavigate('history');
                  }}
                  className="text-xs font-medium text-[#2563EB] hover:text-[#1D4ED8]"
                >
                  View all investigation records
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
            className="flex items-center gap-2 pl-2 pr-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 transition-colors text-xs"
          >
            <span className="w-6 h-6 rounded-md bg-[#0B192C] text-white flex items-center justify-center shrink-0">
              <User className="w-3.5 h-3.5" />
            </span>
            <span className="hidden sm:inline font-medium text-[#0B192C] whitespace-nowrap">
              SecOps Lead
            </span>
            <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          </button>

          {profileOpen && (
            <div className="absolute right-0 mt-2 w-60 bg-white rounded-lg border border-slate-200 shadow-lg z-40 py-2">
              <div className="px-4 py-2 border-b border-slate-100">
                <div className="text-xs font-semibold text-[#0B192C]">Security Operations</div>
                <div className="text-[11px] text-slate-500 truncate">{settings.appName}</div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setProfileOpen(false);
                  onNavigate('scanner');
                }}
                className="w-full text-left px-4 py-2 text-xs text-slate-700 hover:bg-slate-50"
              >
                Open AI Threat Scanner
              </button>
              <button
                type="button"
                onClick={() => {
                  setProfileOpen(false);
                  onNavigate('playground');
                }}
                className="w-full text-left px-4 py-2 text-xs text-slate-700 hover:bg-slate-50"
              >
                Test REST API Contract
              </button>
              <button
                type="button"
                onClick={() => {
                  setProfileOpen(false);
                  onNavigate('settings');
                }}
                className="w-full text-left px-4 py-2 text-xs text-slate-700 hover:bg-slate-50"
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
