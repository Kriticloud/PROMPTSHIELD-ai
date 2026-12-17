import React, { useEffect, useState } from 'react';
import { Check, Code2, Copy, FileText, X } from 'lucide-react';
import {
  THREAT_CATEGORY_LABELS,
  type ScanRecord,
  type SecurityPolicySettings,
} from '../shared/security';
import { DecisionTag, HighlightedPromptBox, RiskScoreGauge } from './RiskVisuals';

interface InvestigationDrawerProps {
  scan: ScanRecord | null;
  settings: SecurityPolicySettings;
  onClose: () => void;
}

export function InvestigationDrawer({ scan, settings, onClose }: InvestigationDrawerProps) {
  const [viewMode, setViewMode] = useState<'report' | 'json'>('report');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!scan) return;
    setViewMode('report');
    setCopied(false);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [scan, onClose]);

  if (!scan) return null;

  const handleCopyJson = async () => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(scan, null, 2));
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard API fallback omitted silently
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#0b192c]/60 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="investigation-drawer-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative w-full max-w-2xl bg-white h-full shadow-2xl border-l border-slate-200 flex flex-col overflow-hidden text-[#0b192c]">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 px-6 py-5 border-b border-slate-200 bg-slate-50/70">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 font-mono tabular-nums mb-1">
              <span className="text-[#2563eb] font-medium">{scan.id}</span>
              <span aria-hidden="true">·</span>
              <span>{scan.applicationId}</span>
              <span aria-hidden="true">·</span>
              <span>{new Date(scan.timestamp).toLocaleString()}</span>
              {scan.isDemo && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-slate-600 font-medium">Demo Dataset</span>
                </>
              )}
            </div>
            <h2
              id="investigation-drawer-title"
              className="text-lg font-bold text-[#0b192c] truncate"
            >
              Threat Investigation Report
            </h2>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <DecisionTag decision={scan.analysis.decision} size="md" />
            <button
              type="button"
              onClick={onClose}
              aria-label="Close investigation details"
              className="p-2 rounded-lg text-slate-500 hover:text-[#0b192c] hover:bg-slate-200/60 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Sub-toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-3 border-b border-slate-200 bg-white">
          <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 border border-slate-200">
            <button
              type="button"
              onClick={() => setViewMode('report')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                viewMode === 'report'
                  ? 'bg-white text-[#0b192c] shadow-sm'
                  : 'text-slate-600 hover:text-[#0b192c]'
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Security Report</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('json')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                viewMode === 'json'
                  ? 'bg-white text-[#0b192c] shadow-sm'
                  : 'text-slate-600 hover:text-[#0b192c]'
              }`}
            >
              <Code2 className="w-3.5 h-3.5" />
              <span>Raw JSON</span>
            </button>
          </div>

          <div className="flex items-center gap-3 text-xs text-slate-500 font-mono tabular-nums">
            <span>Latency: {scan.latencyMs} ms</span>
            {scan.analysis.confidence !== null && (
              <>
                <span aria-hidden="true">·</span>
                <span>Confidence: {Math.round(scan.analysis.confidence * 100)}%</span>
              </>
            )}
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {viewMode === 'report' ? (
            <>
              <div className="ps-card rounded-xl p-5">
                <RiskScoreGauge
                  score={scan.analysis.riskScore}
                  riskLevel={scan.analysis.riskLevel}
                  mediumThreshold={settings.mediumRiskThreshold}
                  highThreshold={settings.highRiskThreshold}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="ps-card rounded-xl p-4">
                  <div className="text-xs font-medium text-slate-500 mb-1">
                    Attack Classification
                  </div>
                  <div className="text-sm font-semibold text-[#0b192c]">
                    {THREAT_CATEGORY_LABELS[scan.analysis.classification] ??
                      scan.analysis.classification}
                  </div>
                  <div className="text-xs font-mono text-[#2563eb] mt-0.5">
                    {scan.analysis.classification}
                  </div>
                </div>
                <div className="ps-card rounded-xl p-4">
                  <div className="text-xs font-medium text-slate-500 mb-1">
                    Recommended Action
                  </div>
                  <div className="text-sm text-[#0b192c] leading-snug">
                    {scan.analysis.recommendedAction}
                  </div>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <h3 className="text-sm font-semibold text-[#0b192c]">
                    Inspected Prompt Payload
                  </h3>
                  <span className="text-xs font-mono text-slate-500 tabular-nums">
                    {scan.analysis.detectedPatterns.length} pattern
                    {scan.analysis.detectedPatterns.length === 1 ? '' : 's'} highlighted
                  </span>
                </div>
                <HighlightedPromptBox
                  prompt={scan.prompt}
                  patterns={scan.analysis.detectedPatterns}
                />
              </div>

              <div>
                <h3 className="text-sm font-semibold text-[#0b192c] mb-2">
                  AI Security Explanation
                </h3>
                <p className="text-sm text-slate-700 leading-relaxed rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                  {scan.analysis.explanation}
                </p>
              </div>

              <div>
                <h3 className="text-sm font-semibold text-[#0b192c] mb-2">
                  Detected Attack Patterns
                </h3>
                {scan.analysis.detectedPatterns.length === 0 ? (
                  <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 text-sm text-slate-500">
                    No malicious or suspicious instruction fragments were flagged in this payload.
                  </div>
                ) : (
                  <div className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-slate-50/60">
                    {scan.analysis.detectedPatterns.map((pattern, idx) => (
                      <div key={idx} className="p-4 space-y-1.5">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="font-mono font-semibold text-[#0b192c]">
                            {pattern.category}
                          </span>
                          <span
                            className={`font-mono font-semibold ${
                              pattern.severity === 'HIGH'
                                ? 'text-red-700'
                                : pattern.severity === 'MEDIUM'
                                  ? 'text-amber-700'
                                  : 'text-slate-600'
                            }`}
                          >
                            {pattern.severity} Severity
                          </span>
                        </div>
                        <div className="font-mono text-xs bg-red-50 text-red-900 border border-red-200 rounded-md px-2.5 py-1.5 break-words">
                          &ldquo;{pattern.text}&rdquo;
                        </div>
                        <p className="text-xs text-slate-600">{pattern.explanation}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          ) : (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500">
                  Persisted Investigation Schema
                </span>
                <button
                  type="button"
                  onClick={handleCopyJson}
                  className="ps-btn-secondary px-3 py-1.5 text-xs"
                >
                  {copied ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copy JSON</span>
                    </>
                  )}
                </button>
              </div>
              <pre className="rounded-xl border border-slate-200 bg-[#0b192c] text-sky-200 p-4 text-xs font-mono overflow-x-auto leading-relaxed">
                {JSON.stringify(scan, null, 2)}
              </pre>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
