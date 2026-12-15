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
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#0B192C]">
          Platform &amp; Policy Settings
        </h1>
        <p className="text-sm text-slate-600 mt-0.5">
          Configure risk score thresholds, gateway enforcement policies, logging behavior, and model options.
        </p>
      </div>

      <form onSubmit={handleSave} className="space-y-6">
        {/* Risk Thresholds & Blocking Policy */}
        <div className="rounded-lg border border-slate-200 bg-white p-6 space-y-5">
          <div>
            <h2 className="text-base font-semibold text-[#0B192C]">
              Risk Thresholds &amp; Decision Policy
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Customize how PROMPTSHIELD maps 0–100 risk scores into ALLOW, REVIEW, or BLOCK gateway actions.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <div className="flex items-center justify-between text-xs font-medium text-slate-700 mb-2">
                <label htmlFor="med-threshold">Medium Risk Threshold</label>
                <span className="font-mono tabular-nums font-semibold text-[#0B192C]">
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
                className="w-full accent-[#2563EB]"
              />
              <p className="text-[11px] text-slate-500 mt-1">
                Prompts scoring below {draft.mediumRiskThreshold} are classified LOW risk and automatically ALLOWED.
              </p>
            </div>

            <div>
              <div className="flex items-center justify-between text-xs font-medium text-slate-700 mb-2">
                <label htmlFor="high-threshold">High Risk Threshold</label>
                <span className="font-mono tabular-nums font-semibold text-red-700">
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
                className="w-full accent-[#DC2626]"
              />
              <p className="text-[11px] text-slate-500 mt-1">
                Prompts scoring {draft.highRiskThreshold}+ trigger HIGH risk enforcement.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2 border-t border-slate-100">
            <div>
              <label
                htmlFor="med-action"
                className="block text-xs font-medium text-slate-700 mb-1.5"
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
                className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-xs text-[#0B192C] focus:outline-none focus:ring-2 focus:ring-blue-600"
              >
                <option value="ALLOW">ALLOW (Monitor Only)</option>
                <option value="REVIEW">REVIEW (Flag for Inspection)</option>
                <option value="BLOCK">BLOCK (Zero-Trust Deny)</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="high-action"
                className="block text-xs font-medium text-slate-700 mb-1.5"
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
                className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-xs text-[#0B192C] focus:outline-none focus:ring-2 focus:ring-blue-600"
              >
                <option value="BLOCK">BLOCK (Recommended)</option>
                <option value="REVIEW">REVIEW (Audit Mode)</option>
              </select>
            </div>

            <div className="flex items-center justify-between rounded-lg border border-slate-200 px-3.5 py-2.5">
              <div>
                <div className="text-xs font-medium text-[#0B192C]">Strict Guardrail Mode</div>
                <div className="text-[11px] text-slate-500">Escalate medium ALLOW to REVIEW</div>
              </div>
              <input
                type="checkbox"
                aria-label="Enable strict guardrail mode"
                checked={draft.strictMode}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, strictMode: e.target.checked }))
                }
                className="h-4 w-4 accent-[#2563EB]"
              />
            </div>
          </div>
        </div>

        {/* Logging, Model & Environment */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="rounded-lg border border-slate-200 bg-white p-6 space-y-4">
            <h2 className="text-base font-semibold text-[#0B192C]">
              Logging &amp; Privacy Controls
            </h2>

            <label className="flex items-start justify-between gap-3 cursor-pointer">
              <div>
                <div className="text-xs font-medium text-[#0B192C]">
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
                className="h-4 w-4 mt-0.5 accent-[#2563EB]"
              />
            </label>

            <label className="flex items-start justify-between gap-3 cursor-pointer pt-3 border-t border-slate-100">
              <div>
                <div className="text-xs font-medium text-[#0B192C]">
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
                className="h-4 w-4 mt-0.5 accent-[#2563EB]"
              />
            </label>
          </div>

          <div className="rounded-lg border border-slate-200 bg-white p-6 space-y-4">
            <h2 className="text-base font-semibold text-[#0B192C]">
              Model &amp; Gateway Configuration
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="cfg-model"
                  className="block text-xs font-medium text-slate-700 mb-1"
                >
                  Detection Model
                </label>
                <select
                  id="cfg-model"
                  value={draft.modelName}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      modelName: e.target.value as 'gemini-4-hydrogen' | 'gemini-3.5-flash-lite',
                    }))
                  }
                  className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-xs text-[#0B192C]"
                >
                  <option value="gemini-4-hydrogen">gemini-4-hydrogen (Balanced)</option>
                  <option value="gemini-3.5-flash-lite">gemini-3.5-flash-lite (Ultra-Fast)</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="cfg-thinking"
                  className="block text-xs font-medium text-slate-700 mb-1"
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
                  className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-xs text-[#0B192C]"
                >
                  <option value="low">Low (Fastest Gateway)</option>
                  <option value="medium">Medium (Deep Analysis)</option>
                </select>
              </div>

              <div>
                <label htmlFor="cfg-env" className="block text-xs font-medium text-slate-700 mb-1">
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
                  className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-xs text-[#0B192C]"
                >
                  <option value="Production">Production</option>
                  <option value="Staging">Staging</option>
                  <option value="Sandbox">Sandbox</option>
                </select>
              </div>

              <div>
                <label htmlFor="cfg-app-name" className="block text-xs font-medium text-slate-700 mb-1">
                  Gateway Instance Name
                </label>
                <input
                  id="cfg-app-name"
                  type="text"
                  value={draft.appName}
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, appName: e.target.value }))
                  }
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-xs text-[#0B192C]"
                />
              </div>
            </div>
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 flex items-center gap-2 text-xs text-red-800"
          >
            <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {savedBanner && (
          <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 flex items-center gap-2 text-xs text-emerald-800">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>Security policy configuration saved and applied immediately.</span>
          </div>
        )}

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-semibold transition-colors disabled:opacity-60"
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
        <div className="rounded-lg border border-slate-200 bg-white p-6 space-y-4">
          <div className="flex items-center gap-2">
            <Database className="w-4 h-4 text-slate-500" />
            <h2 className="text-base font-semibold text-[#0B192C]">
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
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              <Trash2 className="w-3.5 h-3.5 text-slate-500" />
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
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              <RotateCcw className="w-3.5 h-3.5 text-slate-500" />
              <span>Restore Demo Seed</span>
            </button>
          </div>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-6 space-y-3">
          <div className="flex items-center gap-2">
            <Shield className="w-4 h-4 text-slate-500" />
            <h2 className="text-base font-semibold text-[#0B192C]">Application Information</h2>
          </div>
          <div className="divide-y divide-slate-100 text-xs">
            <div className="py-2 flex justify-between">
              <span className="text-slate-500">Product</span>
              <span className="font-semibold text-[#0B192C]">PROMPTSHIELD LLM Firewall</span>
            </div>
            <div className="py-2 flex justify-between">
              <span className="text-slate-500">Active Analysis Model</span>
              <span className="font-mono text-slate-800">{settings.modelName}</span>
            </div>
            <div className="py-2 flex justify-between">
              <span className="text-slate-500">AI Provider Mode</span>
              <span className="font-medium text-slate-800">
                {health?.aiProvider === 'MOCK_DEV'
                  ? 'Mock Gemini Provider (Dev / Test)'
                  : health?.modelAvailable
                    ? 'Live Gemini API (Server Env)'
                    : 'Deterministic Fallback Mode'}
              </span>
            </div>
            <div className="py-2 flex justify-between">
              <span className="text-slate-500">Stored Records (Demo / Live)</span>
              <span className="font-mono tabular-nums text-slate-800">
                {health?.demoRecordCount ?? 0} / {health?.liveRecordCount ?? 0}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
