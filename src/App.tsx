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
import { CyberAudioControl } from './components/CyberAudioControl';
import { InvestigationDrawer } from './components/InvestigationDrawer';
import { Sidebar, type NavRoute } from './components/Sidebar';
import { Topbar } from './components/Topbar';
import { VaultLaunchGate } from './components/VaultLaunchGate';
import { CyberAudioProvider, useCyberAudio } from './hooks/useCyberAudio';
import { AnalyticsPage } from './pages/AnalyticsPage';
import { HistoryPage } from './pages/HistoryPage';
import { OverviewPage } from './pages/OverviewPage';
import { PlaygroundPage } from './pages/PlaygroundPage';
import { ScannerPage } from './pages/ScannerPage';
import { SettingsPage } from './pages/SettingsPage';
import { ThreatIntelligencePage } from './pages/ThreatIntelligencePage';

function PromptShieldWorkspace() {
  const { playSfx } = useCyberAudio();
  const [vaultOpen, setVaultOpen] = useState(true);
  const [activeRoute, setActiveRoute] = useState<NavRoute>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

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

  const handleScanCreated = useCallback(
    (newScan: ScanRecord) => {
      setScans((prev) => {
        const exists = prev.some((s) => s.id === newScan.id);
        if (exists) return prev;
        return [newScan, ...prev];
      });

      if (newScan.analysis.decision === 'BLOCK' || newScan.analysis.riskLevel === 'HIGH') {
        playSfx('breach');
      } else if (
        newScan.analysis.decision === 'REVIEW' ||
        newScan.analysis.riskLevel === 'MEDIUM'
      ) {
        playSfx('threat');
      } else if (newScan.source !== 'comparison') {
        playSfx('firewall');
      }

      void fetchHealth().then(setHealth).catch(() => null);
    },
    [playSfx],
  );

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
      playSfx('firewall');
      void fetchHealth().then(setHealth).catch(() => null);
    });
  }, [playSfx, runWithAdminAuth]);

  const handleSaveSettings = useCallback(
    async (patch: Partial<SecurityPolicySettings>) => {
      await runWithAdminAuth(async () => {
        const updated = await updateSettingsRequest(patch);
        setSettings(updated);
        playSfx('firewall');
        void fetchHealth().then(setHealth).catch(() => null);
      });
    },
    [playSfx, runWithAdminAuth],
  );

  const handleRunEvaluation = useCallback(
    async (onProgress?: (completed: number, total: number) => void) => {
      const run = await runEvaluationRequest(evalCaseIds, onProgress);
      setEvaluations((prev) => [run, ...prev]);
      playSfx('firewall');
    },
    [evalCaseIds, playSfx],
  );

  return (
    <div className="min-h-screen flex ps-snakeskin-canvas text-zinc-100 relative overflow-x-clip">
      {vaultOpen && (
        <VaultLaunchGate
          open={vaultOpen}
          onEntered={() => {
            setVaultOpen(false);
            playSfx('firewall');
          }}
        />
      )}

      <Sidebar
        activeRoute={activeRoute}
        onNavigate={setActiveRoute}
        settings={settings}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        onReplayVault={() => {
          window.scrollTo({ top: 0, behavior: 'auto' });
          setVaultOpen(true);
        }}
      />

      <div
        className={`flex-1 min-w-0 flex flex-col relative z-10 transition-transform duration-700 ease-out ${
          vaultOpen ? 'scale-[0.97]' : 'scale-100'
        }`}
      >
        <Topbar
          activeRoute={activeRoute}
          settings={settings}
          health={health}
          scans={scans}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          onNavigate={setActiveRoute}
          onInspectScan={setInspectedScan}
        />

        <main className="flex-1 p-4 sm:p-6 lg:p-8 pb-20 sm:pb-24 max-w-[1440px] w-full mx-auto">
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

      <CyberAudioControl />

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
          playSfx('auth');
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

export default function App() {
  return (
    <CyberAudioProvider>
      <PromptShieldWorkspace />
    </CyberAudioProvider>
  );
}
