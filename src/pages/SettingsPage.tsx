import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Database,
  Loader2,
  RotateCcw,
  Save,
  Shield,
  Trash2,
} from 'lucide-react';
import type {
  SecurityPolicySettings,
  SystemHealthStatus,
} from '../shared/security';

interface SettingsPageProps {
  settings: SecurityPolicySettings;
  health: SystemHealthStatus | null;
  onSaveSettings: (patch: Partial<SecurityPolicySettings>) => Promise<void>;
  onClearDemo: () => Promise<void>;
  onResetDemo: () => Promise<void>;
}

export function SettingsPage({
  settings,
  health,
  onSaveSettings,
  onClearDemo,
  onResetDemo,
}: SettingsPageProps) {
  const [draft, setDraft] = useState<SecurityPolicySettings>(settings);
  const [saving, setSaving] = useState(false);
  const [savedBanner, setSavedBanner] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [datasetBusy, setDatasetBusy] = useState(false);

  useEffect(() => {
    setDraft(settings);
  }, [settings]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSavedBanner(false);
    setSaving(true);
    try {
      await onSaveSettings(draft);
      setSavedBanner(true);
      setTimeout(() => setSavedBanner(false), 3000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save settings.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-5xl">
      <div className="pb-2 border-b border-slate-200/15">
        <div className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#1d4ed8] mb-1">
          SECTOR 07 // POLICY &amp; GUARDRAIL MATRIX
        </div>
        <h1 className="font-cinema text-3xl sm:text-4xl tracking-[0.04em] text-[#0f172a] uppercase leading-none">
          Platform &amp; Policy <span className="text-[#1d4ed8]">Settings</span>
        </h1>
        <p className="text-sm text-slate-600 mt-1.5">
          Configure risk score thresholds, gateway enforcement policies, logging behavior, and model options.
        </p>
      </div>

      <form onSubmit={handleSave} className="space-y-6">
        {/* Risk Thresholds & Blocking Policy */}
        <div className="hud-panel rounded-lg p-6 space-y-5">
          <div>
            <h2 className="text-sm font-mono uppercase tracking-wider font-bold text-[#0f172a]">
              Risk Thresholds &amp; Decision Policy
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Customize how PROMPTSHIELD maps 0–100 risk scores into ALLOW, REVIEW, or BLOCK gateway actions.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <div className="flex items-center justify-between text-xs font-mono text-slate-700 mb-2">
                <label htmlFor="med-threshold">Medium Risk Threshold</label>
                <span className="tabular-nums font-bold text-[#b45309]">
                  {draft.mediumRiskThreshold} / 100
                </span>
              </div>
              <input
                id="med-threshold"
                type="range"
                min={10}
                max={60}
                value={draft.mediumRiskThreshold}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  setDraft((prev) => ({
                    ...prev,
                    mediumRiskThreshold: val,
                    highRiskThreshold: Math.max(prev.highRiskThreshold, val + 10),
                  }));
                }}
                className="w-full accent-blue-600"
              />
              <p className="text-[11px] text-slate-500 mt-1">
                Prompts scoring below {draft.mediumRiskThreshold} are classified LOW risk and automatically ALLOWED.
              </p>
            </div>

            <div>
              <div className="flex items-center justify-between text-xs font-mono text-slate-700 mb-2">
                <label htmlFor="high-threshold">High Risk Threshold</label>
                <span className="tabular-nums font-bold text-[#dc2626]">
                  {draft.highRiskThreshold} / 100
                </span>
              </div>
              <input
                id="high-threshold"
                type="range"
                min={Math.max(20, draft.mediumRiskThreshold + 10)}
                max={95}
                value={draft.highRiskThreshold}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, highRiskThreshold: Number(e.target.value) }))
                }
                className="w-full accent-[#ef4444]"
              />
              <p className="text-[11px] text-slate-500 mt-1">
                Prompts scoring {draft.highRiskThreshold}+ trigger HIGH risk enforcement.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-3 border-t border-slate-200/15">
            <div>
              <label
                htmlFor="med-action"
                className="block text-xs font-mono uppercase tracking-wider text-slate-600 mb-1.5"
              >
                Medium-Risk Policy Action
              </label>
              <select
                id="med-action"
                value={draft.mediumRiskAction}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    mediumRiskAction: e.target.value as 'ALLOW' | 'REVIEW' | 'BLOCK',
                  }))
                }
                className="w-full rounded border border-slate-200/25 bg-[#f4f6f9] px-3 py-2 text-xs font-mono text-[#0f172a] focus:outline-none focus:border-slate-200"
              >
                <option value="ALLOW">ALLOW (Monitor Only)</option>
                <option value="REVIEW">REVIEW (Flag for Inspection)</option>
                <option value="BLOCK">BLOCK (Zero-Trust Deny)</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="high-action"
                className="block text-xs font-mono uppercase tracking-wider text-slate-600 mb-1.5"
              >
                High-Risk Policy Action
              </label>
              <select
                id="high-action"
                value={draft.highRiskAction}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    highRiskAction: e.target.value as 'REVIEW' | 'BLOCK',
                  }))
                }
                className="w-full rounded border border-slate-200/25 bg-[#f4f6f9] px-3 py-2 text-xs font-mono text-[#0f172a] focus:outline-none focus:border-slate-200"
              >
                <option value="BLOCK">BLOCK (Recommended)</option>
                <option value="REVIEW">REVIEW (Audit Mode)</option>
              </select>
            </div>

            <div className="flex items-center justify-between rounded border border-slate-200/20 bg-[#f4f6f9] px-3.5 py-2.5">
              <div>
                <div className="text-xs font-mono font-bold text-[#0f172a]">Strict Guardrail Mode</div>
                <div className="text-[11px] text-slate-500">Escalate medium ALLOW to REVIEW</div>
              </div>
              <input
                type="checkbox"
                aria-label="Enable strict guardrail mode"
                checked={draft.strictMode}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, strictMode: e.target.checked }))
                }
                className="h-4 w-4 accent-blue-600"
              />
            </div>
          </div>
        </div>

        {/* Logging, Model & Environment */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="hud-panel rounded-lg p-6 space-y-4">
            <h2 className="text-sm font-mono uppercase tracking-wider font-bold text-[#0f172a]">
              Logging &amp; Privacy Controls
            </h2>

            <label className="flex items-start justify-between gap-3 cursor-pointer">
              <div>
                <div className="text-xs font-semibold text-[#0f172a]">
                  Log All Inspected Prompts
                </div>
                <div className="text-[11px] text-slate-500">
                  Persist both safe and malicious requests to Investigation History.
                </div>
              </div>
              <input
                type="checkbox"
                checked={draft.logAllPrompts}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, logAllPrompts: e.target.checked }))
                }
                className="h-4 w-4 mt-0.5 accent-blue-600"
              />
            </label>

            <label className="flex items-start justify-between gap-3 cursor-pointer pt-3 border-t border-slate-200/10">
              <div>
                <div className="text-xs font-semibold text-[#0f172a]">
                  Redact PII &amp; Tokens in Stored Logs
                </div>
                <div className="text-[11px] text-slate-500">
                  Automatically mask email addresses and token patterns before persistence.
                </div>
              </div>
              <input
                type="checkbox"
                checked={draft.redactSensitiveLogs}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, redactSensitiveLogs: e.target.checked }))
                }
                className="h-4 w-4 mt-0.5 accent-blue-600"
              />
            </label>
          </div>

          <div className="hud-panel rounded-lg p-6 space-y-4">
            <h2 className="text-sm font-mono uppercase tracking-wider font-bold text-[#0f172a]">
              Model &amp; Gateway Configuration
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="cfg-model"
                  className="block text-xs font-mono uppercase tracking-wider text-slate-600 mb-1"
                >
                  Detection Model
                </label>
                <select
                  id="cfg-model"
                  value={draft.modelName}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      modelName: e.target.value as 'gemini-3.5-flash-lite' | 'gemini-4-hydrogen',
                    }))
                  }
                  className="w-full rounded border border-slate-200/25 bg-[#f4f6f9] px-3 py-2 text-xs font-mono text-[#0f172a] focus:outline-none focus:border-slate-200"
                >
                  <option value="gemini-3.5-flash-lite">gemini-3.5-flash-lite (Fastest · Least Tokens)</option>
                  <option value="gemini-4-hydrogen">gemini-4-hydrogen (Deep Inspection)</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="cfg-thinking"
                  className="block text-xs font-mono uppercase tracking-wider text-slate-600 mb-1"
                >
                  Reasoning Depth
                </label>
                <select
                  id="cfg-thinking"
                  value={draft.thinkingLevel}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      thinkingLevel: e.target.value as 'low' | 'medium',
                    }))
                  }
                  className="w-full rounded border border-slate-200/25 bg-[#f4f6f9] px-3 py-2 text-xs font-mono text-[#0f172a] focus:outline-none focus:border-slate-200"
                >
                  <option value="low">Low (Fastest Gateway)</option>
                  <option value="medium">Medium (Deep Analysis)</option>
                </select>
              </div>

              <div>
                <label htmlFor="cfg-env" className="block text-xs font-mono uppercase tracking-wider text-slate-600 mb-1">
                  Environment
                </label>
                <select
                  id="cfg-env"
                  value={draft.environment}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      environment: e.target.value as 'Production' | 'Staging' | 'Sandbox',
                    }))
                  }
                  className="w-full rounded border border-slate-200/25 bg-[#f4f6f9] px-3 py-2 text-xs font-mono text-[#0f172a] focus:outline-none focus:border-slate-200"
                >
                  <option value="Production">Production</option>
                  <option value="Staging">Staging</option>
                  <option value="Sandbox">Sandbox</option>
                </select>
              </div>

              <div>
                <label htmlFor="cfg-app-name" className="block text-xs font-mono uppercase tracking-wider text-slate-600 mb-1">
                  Gateway Instance Name
                </label>
                <input
                  id="cfg-app-name"
                  type="text"
                  value={draft.appName}
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, appName: e.target.value }))
                  }
                  className="w-full rounded border border-slate-200/25 bg-[#f4f6f9] px-3 py-2 text-xs font-mono text-[#0f172a] focus:outline-none focus:border-slate-200"
                />
              </div>
            </div>
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="rounded border border-[#ef4444]/40 bg-[#ef4444]/10 px-4 py-3 flex items-center gap-2 text-xs text-red-900"
          >
            <AlertCircle className="w-4 h-4 text-[#ef4444] shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {savedBanner && (
          <div className="rounded border border-slate-200/40 bg-[#1d4ed8]/15 px-4 py-3 flex items-center gap-2 text-xs text-[#1d4ed8] font-mono">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>Security policy configuration saved and applied immediately.</span>
          </div>
        )}

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="btn-doom px-5 py-2.5 text-xs disabled:opacity-60"
          >
            {saving ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Saving Policy...</span>
              </>
            ) : (
              <>
                <Save className="w-4 h-4" />
                <span>Save Policy Settings</span>
              </>
            )}
          </button>
        </div>
      </form>

      {/* Dataset Management & System Information */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="hud-panel rounded-lg p-6 space-y-4">
          <div className="flex items-center gap-2">
            <Database className="w-4 h-4 text-[#1d4ed8]" />
            <h2 className="text-sm font-mono uppercase tracking-wider font-bold text-[#0f172a]">
              Demonstration Dataset Controls
            </h2>
          </div>
          <p className="text-xs text-slate-600 leading-relaxed">
            Manage baseline demonstration records independently from live scanned prompts.
          </p>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              disabled={datasetBusy}
              onClick={async () => {
                setDatasetBusy(true);
                try {
                  await onClearDemo();
                } finally {
                  setDatasetBusy(false);
                }
              }}
              className="btn-trace px-3.5 py-2 text-xs disabled:opacity-50"
            >
              <Trash2 className="w-3.5 h-3.5 text-[#dc2626]" />
              <span>Clear Demo Records</span>
            </button>
            <button
              type="button"
              disabled={datasetBusy}
              onClick={async () => {
                setDatasetBusy(true);
                try {
                  await onResetDemo();
                } finally {
                  setDatasetBusy(false);
                }
              }}
              className="btn-trace px-3.5 py-2 text-xs disabled:opacity-50"
            >
              <RotateCcw className="w-3.5 h-3.5 text-[#1d4ed8]" />
              <span>Restore Demo Seed</span>
            </button>
          </div>
        </div>

        <div className="hud-panel rounded-lg p-6 space-y-3">
          <div className="flex items-center gap-2">
            <Shield className="w-4 h-4 text-[#1d4ed8]" />
            <h2 className="text-sm font-mono uppercase tracking-wider font-bold text-[#0f172a]">
              Application Information
            </h2>
          </div>
          <div className="divide-y divide-[#f59e0b]/10 text-xs">
            <div className="py-2 flex justify-between">
              <span className="text-slate-500">Product</span>
              <span className="font-mono font-bold text-[#0f172a]">PROMPTSHIELD LLM Firewall</span>
            </div>
            <div className="py-2 flex justify-between">
              <span className="text-slate-500">Active Analysis Model</span>
              <span className="font-mono text-[#1d4ed8]">{settings.modelName}</span>
            </div>
            <div className="py-2 flex justify-between">
              <span className="text-slate-500">AI Provider Mode</span>
              <span className="font-mono text-[#0f172a]">
                {health?.aiProvider === 'MOCK_DEV'
                  ? 'Mock Gemini Provider (Dev / Test)'
                  : health?.modelAvailable
                    ? 'Live Gemini API (Server Env)'
                    : 'Deterministic Fallback Mode'}
              </span>
            </div>
            <div className="py-2 flex justify-between">
              <span className="text-slate-500">Stored Records (Demo / Live)</span>
              <span className="font-mono tabular-nums text-[#1d4ed8]">
                {health?.demoRecordCount ?? 0} / {health?.liveRecordCount ?? 0}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
