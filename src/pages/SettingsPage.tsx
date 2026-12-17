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
      <div className="pb-3 border-b border-[#d4af6a]/20">
        <h1 className="text-2xl sm:text-3xl font-bold text-slate-100 tracking-tight">
          Platform &amp; Policy Settings
        </h1>
        <p className="text-sm text-slate-400 mt-1">
          Configure risk score thresholds, gateway enforcement policies, logging behavior, and model options.
        </p>
      </div>

      <form onSubmit={handleSave} className="space-y-6">
        {/* Risk Thresholds & Blocking Policy */}
        <div className="ps-card rounded-xl p-6 space-y-5">
          <div>
            <h2 className="text-sm font-semibold text-[#f8e7c2]">
              Risk Thresholds &amp; Decision Policy
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Customize how PROMPTSHIELD maps 0–100 risk scores into ALLOW, REVIEW, or BLOCK gateway actions.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <div className="flex items-center justify-between text-xs text-slate-300 mb-2">
                <label htmlFor="med-threshold" className="font-medium">
                  Medium Risk Threshold
                </label>
                <span className="font-mono tabular-nums font-semibold text-amber-300">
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
                className="w-full accent-[#d4af6a]"
              />
              <p className="text-xs text-slate-400 mt-1">
                Prompts scoring below {draft.mediumRiskThreshold} are classified LOW risk and automatically ALLOWED.
              </p>
            </div>

            <div>
              <div className="flex items-center justify-between text-xs text-slate-300 mb-2">
                <label htmlFor="high-threshold" className="font-medium">
                  High Risk Threshold
                </label>
                <span className="font-mono tabular-nums font-semibold text-red-400">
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
                className="w-full accent-red-500"
              />
              <p className="text-xs text-slate-400 mt-1">
                Prompts scoring {draft.highRiskThreshold}+ trigger HIGH risk enforcement.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-4 border-t border-[#1d2c46]">
            <div>
              <label
                htmlFor="med-action"
                className="block text-xs font-medium text-slate-300 mb-1.5"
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
                className="w-full rounded-lg border border-[#273a5a] bg-[#070d18] px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-[#d4af6a]/70"
              >
                <option value="ALLOW">ALLOW (Monitor Only)</option>
                <option value="REVIEW">REVIEW (Flag for Inspection)</option>
                <option value="BLOCK">BLOCK (Zero-Trust Deny)</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="high-action"
                className="block text-xs font-medium text-slate-300 mb-1.5"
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
                className="w-full rounded-lg border border-[#273a5a] bg-[#070d18] px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-[#d4af6a]/70"
              >
                <option value="BLOCK">BLOCK (Recommended)</option>
                <option value="REVIEW">REVIEW (Audit Mode)</option>
              </select>
            </div>

            <div className="flex items-center justify-between rounded-lg border border-[#1f304c] bg-[#080f1c] px-3.5 py-2.5">
              <div>
                <div className="text-xs font-semibold text-slate-100">Strict Guardrail Mode</div>
                <div className="text-[11px] text-slate-400">Escalate medium ALLOW to REVIEW</div>
              </div>
              <input
                type="checkbox"
                aria-label="Enable strict guardrail mode"
                checked={draft.strictMode}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, strictMode: e.target.checked }))
                }
                className="h-4 w-4 accent-[#3b82f6]"
              />
            </div>
          </div>
        </div>

        {/* Logging, Model & Environment */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="ps-card rounded-xl p-6 space-y-4">
            <h2 className="text-sm font-semibold text-[#f8e7c2]">
              Logging &amp; Privacy Controls
            </h2>

            <label className="flex items-start justify-between gap-3 cursor-pointer">
              <div>
                <div className="text-xs font-semibold text-slate-100">
                  Log All Inspected Prompts
                </div>
                <div className="text-xs text-slate-400 mt-0.5">
                  Persist both safe and malicious requests to Investigation History.
                </div>
              </div>
              <input
                type="checkbox"
                checked={draft.logAllPrompts}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, logAllPrompts: e.target.checked }))
                }
                className="h-4 w-4 mt-0.5 accent-[#3b82f6]"
              />
            </label>

            <label className="flex items-start justify-between gap-3 cursor-pointer pt-4 border-t border-[#1d2c46]">
              <div>
                <div className="text-xs font-semibold text-slate-100">
                  Redact PII &amp; Tokens in Stored Logs
                </div>
                <div className="text-xs text-slate-400 mt-0.5">
                  Automatically mask email addresses and token patterns before persistence.
                </div>
              </div>
              <input
                type="checkbox"
                checked={draft.redactSensitiveLogs}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, redactSensitiveLogs: e.target.checked }))
                }
                className="h-4 w-4 mt-0.5 accent-[#3b82f6]"
              />
            </label>
          </div>

          <div className="ps-card rounded-xl p-6 space-y-4">
            <h2 className="text-sm font-semibold text-[#f8e7c2]">
              Model &amp; Gateway Configuration
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="cfg-model"
                  className="block text-xs font-medium text-slate-300 mb-1"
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
                  className="w-full rounded-lg border border-[#273a5a] bg-[#070d18] px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-[#d4af6a]/70"
                >
                  <option value="gemini-3.5-flash-lite">gemini-3.5-flash-lite (Fast)</option>
                  <option value="gemini-4-hydrogen">gemini-4-hydrogen (Deep)</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="cfg-thinking"
                  className="block text-xs font-medium text-slate-300 mb-1"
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
                  className="w-full rounded-lg border border-[#273a5a] bg-[#070d18] px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-[#d4af6a]/70"
                >
                  <option value="low">Low (Fastest Gateway)</option>
                  <option value="medium">Medium (Deep Analysis)</option>
                </select>
              </div>

              <div>
                <label htmlFor="cfg-env" className="block text-xs font-medium text-slate-300 mb-1">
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
                  className="w-full rounded-lg border border-[#273a5a] bg-[#070d18] px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-[#d4af6a]/70"
                >
                  <option value="Production">Production</option>
                  <option value="Staging">Staging</option>
                  <option value="Sandbox">Sandbox</option>
                </select>
              </div>

              <div>
                <label htmlFor="cfg-app-name" className="block text-xs font-medium text-slate-300 mb-1">
                  Gateway Instance Name
                </label>
                <input
                  id="cfg-app-name"
                  type="text"
                  value={draft.appName}
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, appName: e.target.value }))
                  }
                  className="w-full rounded-lg border border-[#273a5a] bg-[#070d18] px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-[#d4af6a]/70"
                />
              </div>
            </div>
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="rounded-lg border border-red-500/35 bg-red-500/12 px-4 py-3 flex items-center gap-2 text-xs text-red-200"
          >
            <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {savedBanner && (
          <div className="rounded-lg border border-emerald-500/35 bg-emerald-500/12 px-4 py-3 flex items-center gap-2 text-xs text-emerald-200 font-medium">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>Security policy configuration saved and applied immediately.</span>
          </div>
        )}

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="ps-btn-primary px-5 py-2.5 text-xs disabled:opacity-60"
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
        <div className="ps-card rounded-xl p-6 space-y-4">
          <div className="flex items-center gap-2">
            <Database className="w-4 h-4 text-[#d4af6a]" />
            <h2 className="text-sm font-semibold text-[#f8e7c2]">
              Demonstration Dataset Controls
            </h2>
          </div>
          <p className="text-xs text-slate-400 leading-relaxed">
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
              className="ps-btn-secondary px-3.5 py-2 text-xs disabled:opacity-50"
            >
              <Trash2 className="w-3.5 h-3.5 text-red-400" />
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
              className="ps-btn-secondary px-3.5 py-2 text-xs disabled:opacity-50"
            >
              <RotateCcw className="w-3.5 h-3.5 text-sky-400" />
              <span>Restore Demo Seed</span>
            </button>
          </div>
        </div>

        <div className="ps-card rounded-xl p-6 space-y-3">
          <div className="flex items-center gap-2">
            <Shield className="w-4 h-4 text-[#d4af6a]" />
            <h2 className="text-sm font-semibold text-[#f8e7c2]">
              Application Information
            </h2>
          </div>
          <div className="divide-y divide-[#1a2842] text-xs">
            <div className="py-2.5 flex justify-between">
              <span className="text-slate-400">Product</span>
              <span className="font-semibold text-slate-100">PROMPTSHIELD LLM Firewall</span>
            </div>
            <div className="py-2.5 flex justify-between">
              <span className="text-slate-400">Active Analysis Model</span>
              <span className="font-mono text-sky-300">{settings.modelName}</span>
            </div>
            <div className="py-2.5 flex justify-between">
              <span className="text-slate-400">AI Provider Mode</span>
              <span className="font-mono text-slate-200">
                {health?.aiProvider === 'MOCK_DEV'
                  ? 'Mock Gemini Provider (Dev / Test)'
                  : health?.modelAvailable
                    ? 'Live Gemini API (Server Env)'
                    : 'Deterministic Fallback Mode'}
              </span>
            </div>
            <div className="py-2.5 flex justify-between">
              <span className="text-slate-400">Stored Records (Demo / Live)</span>
              <span className="font-mono tabular-nums text-[#e5c787] font-semibold">
                {health?.demoRecordCount ?? 0} / {health?.liveRecordCount ?? 0}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
