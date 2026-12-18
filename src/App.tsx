/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ApiClientError,
  clearDemoScansRequest,
  deleteScanRecord,
  fetchEvaluations,
  fetchHealth,
  fetchScans,
  fetchSettings,
  hasAdminSessionToken,
  resetDemoScansRequest,
  runEvaluationRequest,
  updateSettingsRequest,
} from './services/api';
import {
  DEFAULT_POLICY_SETTINGS,
  type EvaluationRun,
  type ScanRecord,
  type SecurityPolicySettings,
  type SystemHealthStatus,
} from './shared/security';
import { AdminAuthModal } from './components/AdminAuthModal';
import { InvestigationDrawer } from './components/InvestigationDrawer';
import { SecurityGate } from './components/SecurityGate';
import { Sidebar, type NavRoute } from './components/Sidebar';
import { Topbar } from './components/Topbar';
import { AnalyticsPage } from './pages/AnalyticsPage';
import { HistoryPage } from './pages/HistoryPage';
import { OverviewPage } from './pages/OverviewPage';
import { PlaygroundPage } from './pages/PlaygroundPage';
import { ScannerPage } from './pages/ScannerPage';
import { SettingsPage } from './pages/SettingsPage';
import { ThreatIntelligencePage } from './pages/ThreatIntelligencePage';

export default function App() {
  const [showGate, setShowGate] = useState(true);
  const [activeRoute, setActiveRoute] = useState<NavRoute>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => {
    try {
      return localStorage.getItem('promptshield_sidebar_collapsed') === 'true';
    } catch {
      return false;
    }
  });
  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    try {
      return localStorage.getItem('promptshield_theme') === 'light' ? 'light' : 'dark';
    } catch {
      return 'dark';
    }
  });

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem('promptshield_theme', theme);
    } catch {
      // ignore storage errors
    }
  }, [theme]);

  useEffect(() => {
    try {
      localStorage.setItem('promptshield_sidebar_collapsed', String(sidebarCollapsed));
    } catch {
      // ignore storage errors
    }
  }, [sidebarCollapsed]);

  const [scans, setScans] = useState<ScanRecord[]>([]);
  const [settings, setSettings] = useState<SecurityPolicySettings>(DEFAULT_POLICY_SETTINGS);
  const [health, setHealth] = useState<SystemHealthStatus | null>(null);
  const [evaluations, setEvaluations] = useState<EvaluationRun[]>([]);
  const [evalDatasetSize, setEvalDatasetSize] = useState(18);
  const [evalCaseIds, setEvalCaseIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [inspectedScan, setInspectedScan] = useState<ScanRecord | null>(null);
  const [adminModalOpen, setAdminModalOpen] = useState(false);
  const [pendingAdminRequest, setPendingAdminRequest] = useState<{
    action: () => Promise<void>;
    resolve: () => void;
    reject: (reason?: unknown) => void;
  } | null>(null);

  const refreshData = useCallback(async () => {
    try {
      const [scansRes, settingsRes, healthRes, evalRes] = await Promise.all([
        fetchScans(),
        fetchSettings(),
        fetchHealth(),
        fetchEvaluations(),
      ]);
      setScans(scansRes);
      setSettings(settingsRes);
      setHealth(healthRes);
      setEvaluations(evalRes.evaluations);
      setEvalDatasetSize(evalRes.datasetSize);
      setEvalCaseIds(evalRes.caseIds ?? []);
    } catch (err) {
      console.error('Failed to load initial PROMPTSHIELD state:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshData();
  }, [refreshData]);

  useEffect(() => {
    if (!showGate) {
      window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
    }
  }, [showGate, activeRoute]);

  const runWithAdminAuth = useCallback(async (action: () => Promise<void>) => {
    if (!hasAdminSessionToken()) {
      return new Promise<void>((resolve, reject) => {
        setPendingAdminRequest({ action, resolve, reject });
        setAdminModalOpen(true);
      });
    }
    try {
      await action();
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 401) {
        return new Promise<void>((resolve, reject) => {
          setPendingAdminRequest({ action, resolve, reject });
          setAdminModalOpen(true);
        });
      }
      throw err;
    }
  }, []);

  const handleScanCreated = useCallback((newScan: ScanRecord) => {
    setScans((prev) => {
      const exists = prev.some((s) => s.id === newScan.id);
      if (exists) return prev;
      return [newScan, ...prev];
    });
    void fetchHealth().then(setHealth).catch(() => null);
  }, []);

  const handleDeleteScan = useCallback(
    async (id: string) => {
      await runWithAdminAuth(async () => {
        await deleteScanRecord(id);
        setScans((prev) => prev.filter((s) => s.id !== id));
        setInspectedScan((prev) => (prev?.id === id ? null : prev));
        void fetchHealth().then(setHealth).catch(() => null);
      });
    },
    [runWithAdminAuth],
  );

  const handleClearDemo = useCallback(async () => {
    await runWithAdminAuth(async () => {
      const nextScans = await clearDemoScansRequest();
      setScans(nextScans);
      void fetchHealth().then(setHealth).catch(() => null);
    });
  }, [runWithAdminAuth]);

  const handleResetDemo = useCallback(async () => {
    await runWithAdminAuth(async () => {
      const nextScans = await resetDemoScansRequest();
      setScans(nextScans);
      void fetchHealth().then(setHealth).catch(() => null);
    });
  }, [runWithAdminAuth]);

  const handleSaveSettings = useCallback(
    async (patch: Partial<SecurityPolicySettings>) => {
      await runWithAdminAuth(async () => {
        const updated = await updateSettingsRequest(patch);
        setSettings(updated);
        void fetchHealth().then(setHealth).catch(() => null);
      });
    },
    [runWithAdminAuth],
  );

  const handleRunEvaluation = useCallback(
    async (onProgress?: (completed: number, total: number) => void) => {
      const run = await runEvaluationRequest(evalCaseIds, onProgress);
      setEvaluations((prev) => [run, ...prev]);
    },
    [evalCaseIds],
  );

  return (
    <div
      className="ps-app-shell min-h-screen flex bg-[#060a12] text-slate-100 relative overflow-x-clip"
      style={{
        backgroundImage:
          'radial-gradient(ellipse 75% 42% at 55% 0%, rgba(212, 175, 106, 0.065) 0%, rgba(37, 99, 235, 0.045) 45%, transparent 78%)',
      }}
    >
      {showGate && (
        <SecurityGate holdDurationMs={2400} onComplete={() => setShowGate(false)} />
      )}

      <Sidebar
        activeRoute={activeRoute}
        onNavigate={setActiveRoute}
        settings={settings}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        collapsed={sidebarCollapsed}
        onReplayVault={() => {
          window.scrollTo({ top: 0, behavior: 'auto' });
          setShowGate(true);
        }}
      />

      <div
        className={`flex-1 min-w-0 flex flex-col relative z-10 transition-opacity duration-700 ease-out ${
          showGate ? 'opacity-20' : 'opacity-100'
        }`}
      >
        <Topbar
          activeRoute={activeRoute}
          settings={settings}
          health={health}
          scans={scans}
          theme={theme}
          sidebarCollapsed={sidebarCollapsed}
          onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
          onToggleSidebar={() => setSidebarCollapsed((c) => !c)}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          onNavigate={setActiveRoute}
          onInspectScan={setInspectedScan}
        />

        <main className="flex-1 p-3 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto min-w-0 overflow-x-hidden">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeRoute}
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.14, ease: [0.16, 1, 0.3, 1] }}
            >
              {activeRoute === 'overview' && (
                <OverviewPage
                  scans={scans}
                  settings={settings}
                  health={health}
                  loading={loading}
                  defer3D={showGate}
                  onNavigate={setActiveRoute}
                  onInspectScan={setInspectedScan}
                  onClearDemo={handleClearDemo}
                  onResetDemo={handleResetDemo}
                />
              )}

              {activeRoute === 'scanner' && (
                <ScannerPage
                  settings={settings}
                  onScanCreated={handleScanCreated}
                  onInspectScan={setInspectedScan}
                />
              )}

              {activeRoute === 'intelligence' && (
                <ThreatIntelligencePage
                  scans={scans}
                  onInspectScan={setInspectedScan}
                  onNavigate={setActiveRoute}
                />
              )}

              {activeRoute === 'history' && (
                <HistoryPage
                  scans={scans}
                  onInspectScan={setInspectedScan}
                  onDeleteScan={handleDeleteScan}
                  onNavigate={setActiveRoute}
                />
              )}

              {activeRoute === 'analytics' && (
                <AnalyticsPage
                  evaluations={evaluations}
                  datasetSize={evalDatasetSize}
                  scans={scans}
                  onRunEvaluation={handleRunEvaluation}
                />
              )}

              {activeRoute === 'playground' && (
                <PlaygroundPage onScanCreated={handleScanCreated} />
              )}

              {activeRoute === 'settings' && (
                <SettingsPage
                  settings={settings}
                  health={health}
                  onSaveSettings={handleSaveSettings}
                  onClearDemo={handleClearDemo}
                  onResetDemo={handleResetDemo}
                />
              )}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>

      <InvestigationDrawer
        scan={inspectedScan}
        settings={settings}
        onClose={() => setInspectedScan(null)}
      />

      <AdminAuthModal
        open={adminModalOpen}
        onClose={() => {
          setAdminModalOpen(false);
          if (pendingAdminRequest) {
            pendingAdminRequest.reject(
              new ApiClientError(401, 'ADMIN_AUTH_CANCELLED', 'Administrative unlock was cancelled.'),
            );
            setPendingAdminRequest(null);
          }
        }}
        onAuthenticated={async () => {
          setAdminModalOpen(false);
          const pending = pendingAdminRequest;
          setPendingAdminRequest(null);
          if (!pending) return;
          try {
            await pending.action();
            pending.resolve();
          } catch (err) {
            pending.reject(err);
          }
        }}
      />
    </div>
  );
}
