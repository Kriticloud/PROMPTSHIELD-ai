/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  clearDemoScansRequest,
  deleteScanRecord,
  fetchEvaluations,
  fetchHealth,
  fetchScans,
  fetchSettings,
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
import { InvestigationDrawer } from './components/InvestigationDrawer';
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
  const [activeRoute, setActiveRoute] = useState<NavRoute>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [scans, setScans] = useState<ScanRecord[]>([]);
  const [settings, setSettings] = useState<SecurityPolicySettings>(DEFAULT_POLICY_SETTINGS);
  const [health, setHealth] = useState<SystemHealthStatus | null>(null);
  const [evaluations, setEvaluations] = useState<EvaluationRun[]>([]);
  const [evalDatasetSize, setEvalDatasetSize] = useState(12);
  const [evalCaseIds, setEvalCaseIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [inspectedScan, setInspectedScan] = useState<ScanRecord | null>(null);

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

  const handleScanCreated = useCallback((newScan: ScanRecord) => {
    setScans((prev) => {
      const exists = prev.some((s) => s.id === newScan.id);
      if (exists) return prev;
      return [newScan, ...prev];
    });
    void fetchHealth().then(setHealth).catch(() => null);
  }, []);

  const handleDeleteScan = useCallback(async (id: string) => {
    await deleteScanRecord(id);
    setScans((prev) => prev.filter((s) => s.id !== id));
    setInspectedScan((prev) => (prev?.id === id ? null : prev));
    void fetchHealth().then(setHealth).catch(() => null);
  }, []);

  const handleClearDemo = useCallback(async () => {
    const nextScans = await clearDemoScansRequest();
    setScans(nextScans);
    void fetchHealth().then(setHealth).catch(() => null);
  }, []);

  const handleResetDemo = useCallback(async () => {
    const nextScans = await resetDemoScansRequest();
    setScans(nextScans);
    void fetchHealth().then(setHealth).catch(() => null);
  }, []);

  const handleSaveSettings = useCallback(
    async (patch: Partial<SecurityPolicySettings>) => {
      const updated = await updateSettingsRequest(patch);
      setSettings(updated);
      void fetchHealth().then(setHealth).catch(() => null);
    },
    [],
  );

  const handleRunEvaluation = useCallback(
    async (onProgress?: (completed: number, total: number) => void) => {
      const run = await runEvaluationRequest(evalCaseIds, onProgress);
      setEvaluations((prev) => [run, ...prev]);
    },
    [evalCaseIds],
  );

  return (
    <div className="min-h-screen flex bg-[#F4F7FB] text-[#0B192C]">
      <Sidebar
        activeRoute={activeRoute}
        onNavigate={setActiveRoute}
        settings={settings}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        <Topbar
          activeRoute={activeRoute}
          settings={settings}
          health={health}
          scans={scans}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          onNavigate={setActiveRoute}
          onInspectScan={setInspectedScan}
        />

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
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

      <InvestigationDrawer
        scan={inspectedScan}
        settings={settings}
        onClose={() => setInspectedScan(null)}
      />
    </div>
  );
}
