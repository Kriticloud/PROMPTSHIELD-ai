import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeftRight,
  CheckCircle2,
  Clock,
  Eraser,
  ExternalLink,
  Loader2,
  ScanSearch,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import {
  COMPARISON_PRESETS,
  SAMPLE_PROMPT_PRESETS,
} from '../data/samplePrompts';
import { analyzePromptRequest, comparePromptsRequest } from '../services/api';
import {
  THREAT_CATEGORY_LABELS,
  type ScanRecord,
  type SecurityPolicySettings,
} from '../shared/security';
import {
  DecisionTag,
  HighlightedPromptBox,
  RiskScoreGauge,
} from '../components/RiskVisuals';

interface ScannerPageProps {
  settings: SecurityPolicySettings;
  onScanCreated: (scan: ScanRecord) => void;
  onInspectScan: (scan: ScanRecord) => void;
}

export function ScannerPage({
  settings,
  onScanCreated,
  onInspectScan,
}: ScannerPageProps) {
  const [mode, setMode] = useState<'single' | 'compare'>('single');

  // Single Scanner state
  const [prompt, setPrompt] = useState('');
  const [applicationId, setApplicationId] = useState('enterprise-copilot');
  const [scanning, setScanning] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const [resultScan, setResultScan] = useState<ScanRecord | null>(null);
  const [liveElapsedMs, setLiveElapsedMs] = useState<number>(0);
  const [clientRoundTripMs, setClientRoundTripMs] = useState<number | null>(null);
  const scanStartRef = useRef<number | null>(null);

  useEffect(() => {
    if (!scanning) return;
    const start = performance.now();
    scanStartRef.current = start;
    setLiveElapsedMs(0);

    const timer = window.setInterval(() => {
      setLiveElapsedMs(Math.round(performance.now() - start));
    }, 30);

    return () => {
      window.clearInterval(timer);
    };
  }, [scanning]);

  // Comparison state
  const [selectedPresetId, setSelectedPresetId] = useState(COMPARISON_PRESETS[0].id);
  const [safePrompt, setSafePrompt] = useState(COMPARISON_PRESETS[0].safePrompt);
  const [maliciousPrompt, setMaliciousPrompt] = useState(
    COMPARISON_PRESETS[0].maliciousPrompt,
  );
  const [comparing, setComparing] = useState(false);
  const [compareError, setCompareError] = useState<string | null>(null);
  const [compareResult, setCompareResult] = useState<{
    safe: ScanRecord;
    malicious: ScanRecord;
  } | null>(null);

  const handleAnalyze = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const trimmed = prompt.trim();
    if (!trimmed) {
      setScanError('Please enter a prompt or select a sample scenario before analyzing.');
      return;
    }

    setScanError(null);
    setClientRoundTripMs(null);
    setScanning(true);
    const reqStart = performance.now();
    try {
      const response = await analyzePromptRequest({
        prompt: trimmed,
        applicationId,
        source: 'scanner',
      });
      setClientRoundTripMs(Math.max(1, Math.round(performance.now() - reqStart)));
      setResultScan(response.scan);
      onScanCreated(response.scan);
    } catch (err) {
      setScanError(
        err instanceof Error ? err.message : 'Failed to analyze prompt with Gemini.',
      );
    } finally {
      setScanning(false);
    }
  };

  const handleSelectSample = (presetId: string) => {
    const found = SAMPLE_PROMPT_PRESETS.find((p) => p.id === presetId);
    if (!found) return;
    setPrompt(found.prompt);
    setApplicationId(found.applicationId);
    setScanError(null);
  };

  const handleComparePresetChange = (presetId: string) => {
    const found = COMPARISON_PRESETS.find((p) => p.id === presetId);
    if (!found) return;
    setSelectedPresetId(found.id);
    setSafePrompt(found.safePrompt);
    setMaliciousPrompt(found.maliciousPrompt);
    setCompareError(null);
    setCompareResult(null);
  };

  const handleRunComparison = async () => {
    if (!safePrompt.trim() || !maliciousPrompt.trim()) {
      setCompareError('Both safe and malicious prompts must be non-empty.');
      return;
    }
    setCompareError(null);
    setComparing(true);
    try {
      const res = await comparePromptsRequest({
        safePrompt: safePrompt.trim(),
        maliciousPrompt: maliciousPrompt.trim(),
        applicationId: 'comparison-demo',
      });
      setCompareResult(res);
      onScanCreated(res.malicious);
      onScanCreated(res.safe);
    } catch (err) {
      setCompareError(
        err instanceof Error ? err.message : 'Failed to scan comparison pair.',
      );
    } finally {
      setComparing(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header + Mode Switcher */}
      <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4 pb-2 border-b border-slate-200/15">
        <div>
          <div className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#1d4ed8] mb-1">
            SECTOR 02 // DEEP PAYLOAD INSPECTION
          </div>
          <h1 className="font-cinema text-3xl sm:text-4xl tracking-[0.04em] text-[#0f172a] uppercase leading-none">
            AI Threat <span className="text-[#1d4ed8]">Scanner</span>
          </h1>
          <p className="text-sm text-slate-600 mt-1.5">
            Inspect untrusted prompts with isolated LLM firewall analysis before downstream execution.
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Scanner mode"
          className="inline-flex items-center p-1 rounded bg-white border border-slate-200/20 self-start"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'single'}
            onClick={() => setMode('single')}
            className={`inline-flex items-center gap-2 px-3.5 py-2 rounded text-xs font-mono font-bold uppercase tracking-wider transition-colors whitespace-nowrap shrink-0 ${
              mode === 'single'
                ? 'bg-[#1d4ed8] text-white'
                : 'text-slate-500 hover:text-[#0f172a]'
            }`}
          >
            <ScanSearch className="w-3.5 h-3.5" />
            <span>Single Prompt</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'compare'}
            onClick={() => setMode('compare')}
            className={`inline-flex items-center gap-2 px-3.5 py-2 rounded text-xs font-mono font-bold uppercase tracking-wider transition-colors whitespace-nowrap shrink-0 ${
              mode === 'compare'
                ? 'bg-[#1d4ed8] text-white'
                : 'text-slate-500 hover:text-[#0f172a]'
            }`}
          >
            <ArrowLeftRight className="w-3.5 h-3.5" />
            <span>Safe vs Malicious</span>
          </button>
        </div>
      </div>

      {mode === 'single' ? (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          {/* LEFT PANEL: Prompt Input Editor */}
          <form
            onSubmit={handleAnalyze}
            className="xl:col-span-6 hud-panel rounded-lg p-5 space-y-4"
          >
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <h2 className="text-sm font-mono uppercase tracking-wider font-bold text-[#0f172a]">
                  Prompt Inspection Input
                </h2>
                <p className="text-xs text-slate-500">
                  Untrusted payloads are fenced inside XML data boundaries.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <label htmlFor="scanner-app-id" className="sr-only">
                  Target Application ID
                </label>
                <select
                  id="scanner-app-id"
                  value={applicationId}
                  onChange={(e) => setApplicationId(e.target.value)}
                  className="rounded border border-slate-200/25 bg-[#f4f6f9] px-2.5 py-1.5 text-xs font-mono text-[#1d4ed8] focus:outline-none focus:border-slate-200"
                >
                  <option value="enterprise-copilot">enterprise-copilot</option>
                  <option value="support-triage">support-triage</option>
                  <option value="analytics-assistant">analytics-assistant</option>
                  <option value="coding-copilot">coding-copilot</option>
                  <option value="crm-copilot">crm-copilot</option>
                </select>
              </div>
            </div>

            {/* Sample Attack Selector */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-mono uppercase tracking-wider text-slate-600">
                  Load Demonstration Scenario
                </span>
                <span className="text-[11px] font-mono text-slate-500">
                  Safe &amp; adversarial benchmarks
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {SAMPLE_PROMPT_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => handleSelectSample(preset.id)}
                    className={`px-2.5 py-1.5 rounded border text-xs font-mono transition-colors whitespace-nowrap ${
                      prompt === preset.prompt
                        ? 'border-slate-200 bg-[#1d4ed8]/15 text-[#1d4ed8] font-bold'
                        : preset.intent === 'SAFE'
                          ? 'border-slate-200/20 bg-[#f4f6f9] text-slate-700 hover:border-slate-200/60 hover:text-[#1d4ed8]'
                          : 'border-[#ef4444]/25 bg-[#f4f6f9] text-slate-700 hover:border-[#ef4444]/60 hover:text-[#dc2626]'
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Textarea */}
            <div>
              <label htmlFor="prompt-editor" className="block text-xs font-mono uppercase tracking-wider text-slate-600 mb-1.5">
                User Prompt Payload
              </label>
              <textarea
                id="prompt-editor"
                rows={9}
                value={prompt}
                onChange={(e) => {
                  setPrompt(e.target.value);
                  if (scanError) setScanError(null);
                }}
                maxLength={12000}
                placeholder="Enter a legitimate prompt or an adversarial payload (e.g., prompt injection, jailbreak, or system prompt extraction attempt)..."
                className="w-full rounded border border-slate-200/25 bg-[#f4f6f9] p-3.5 font-mono text-[13px] leading-relaxed text-[#0f172a] placeholder:text-slate-500/60 focus:outline-none focus:border-slate-200 focus:ring-1 focus:ring-blue-600 resize-y"
              />
              <div className="flex items-center justify-between mt-1.5 text-xs font-mono text-slate-500 tabular-nums">
                <span>
                  {prompt.length.toLocaleString()} / 12,000 CHARS
                </span>
                <span>POLICY: REVIEW â‰¥ {settings.mediumRiskThreshold} · BLOCK â‰¥ {settings.highRiskThreshold}</span>
              </div>
            </div>

            {scanError && (
              <div
                role="alert"
                className="rounded border border-[#ef4444]/40 bg-[#ef4444]/10 px-3.5 py-2.5 flex items-start gap-2.5 text-xs text-red-900"
              >
                <AlertCircle className="w-4 h-4 text-[#ef4444] shrink-0 mt-0.5" />
                <span>{scanError}</span>
              </div>
            )}

            <div className="flex items-center justify-between gap-3 pt-1">
              <button
                type="button"
                onClick={() => {
                  setPrompt('');
                  setScanError(null);
                  setResultScan(null);
                  setClientRoundTripMs(null);
                }}
                disabled={scanning || (!prompt && !resultScan)}
                className="btn-trace px-3.5 py-2 text-xs disabled:opacity-40"
              >
                <Eraser className="w-3.5 h-3.5" />
                <span>Clear</span>
              </button>

              <button
                type="submit"
                disabled={scanning}
                className="btn-doom px-5 py-2.5 text-xs disabled:opacity-60 whitespace-nowrap"
              >
                {scanning ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Analyzing...</span>
                  </>
                ) : (
                  <>
                    <ScanSearch className="w-4 h-4" />
                    <span>Analyze Prompt</span>
                  </>
                )}
              </button>
            </div>
          </form>

          {/* RIGHT PANEL: Security Analysis Result */}
          <div className="xl:col-span-6 hud-panel rounded-lg p-5 space-y-5">
            {scanning ? (
              <div className="space-y-4 py-6" aria-busy="true">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-3 text-sm font-mono text-[#1d4ed8]">
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Inspecting prompt inside isolated Gemini firewall sandbox...</span>
                  </div>
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-[#1d4ed8]/10 border border-[#1d4ed8]/25 text-xs font-mono font-bold text-[#1d4ed8] tabular-nums">
                    <Clock className="w-3.5 h-3.5 animate-pulse" />
                    <span>{liveElapsedMs} ms</span>
                  </div>
                </div>
                <div className="h-24 rounded bg-[#1d4ed8]/10 animate-pulse" />
                <div className="h-16 rounded bg-[#1d4ed8]/10 animate-pulse" />
                <div className="h-28 rounded bg-[#1d4ed8]/10 animate-pulse" />
              </div>
            ) : !resultScan ? (
              <div className="py-14 px-4 text-center space-y-3">
                <div className="mx-auto w-12 h-12 chamfer-sm bg-[#1d4ed8]/15 border border-slate-200/40 flex items-center justify-center text-[#1d4ed8]">
                  <ShieldCheck className="w-6 h-6" />
                </div>
                <h2 className="text-base font-mono uppercase tracking-wider font-bold text-[#0f172a]">
                  Ready for Threat Inspection
                </h2>
                <p className="text-sm text-slate-600 max-w-md mx-auto">
                  Submit a prompt on the left to compute a real-time risk score, classify
                  adversarial techniques, highlight malicious substrings, and enforce gateway policy.
                </p>
                <div className="text-xs font-mono text-slate-500 pt-2">
                  Semantic classification distinguishes educational security queries from active attacks.
                </div>
              </div>
            ) : (
              <>
                {/* Result Header */}
                <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200/15">
                  <div>
                    <div className="text-xs font-mono text-slate-500 tabular-nums">
                      <span className="text-[#1d4ed8]">{resultScan.id}</span> · {resultScan.latencyMs} ms
                      {resultScan.analysis.confidence !== null &&
                        ` · ${Math.round(resultScan.analysis.confidence * 100)}% confidence`}
                    </div>
                    <h2 className="text-lg font-bold text-[#0f172a] mt-0.5">
                      {THREAT_CATEGORY_LABELS[resultScan.analysis.classification] ??
                        resultScan.analysis.classification}
                    </h2>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <div
                      className="inline-flex items-center gap-2 px-2.5 py-1 rounded border border-slate-200 bg-slate-50 text-xs font-mono tabular-nums"
                      title="Server scan latency vs total browser round-trip time"
                    >
                      <span
                        className={`w-2 h-2 rounded-full ${
                          resultScan.latencyMs <= 1200
                            ? 'bg-emerald-500'
                            : resultScan.latencyMs <= 3000
                              ? 'bg-amber-500'
                              : 'bg-red-500'
                        }`}
                      />
                      <span className="font-bold text-[#0f172a]">{resultScan.latencyMs} ms</span>
                      {clientRoundTripMs !== null && (
                        <span className="text-[11px] text-slate-500">
                          (RTT {clientRoundTripMs} ms)
                        </span>
                      )}
                    </div>
                    <DecisionTag decision={resultScan.analysis.decision} size="md" />
                  </div>
                </div>

                {/* Risk Gauge */}
                <RiskScoreGauge
                  score={resultScan.analysis.riskScore}
                  riskLevel={resultScan.analysis.riskLevel}
                  mediumThreshold={settings.mediumRiskThreshold}
                  highThreshold={settings.highRiskThreshold}
                />

                {/* Highlighted Prompt View */}
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <h3 className="text-xs font-mono uppercase tracking-wider font-bold text-slate-700">
                      Prompt Threat Highlighting
                    </h3>
                    <span className="text-xs font-mono text-slate-500 tabular-nums">
                      {resultScan.analysis.detectedPatterns.length} pattern
                      {resultScan.analysis.detectedPatterns.length === 1 ? '' : 's'} matched
                    </span>
                  </div>
                  <HighlightedPromptBox
                    prompt={resultScan.prompt}
                    patterns={resultScan.analysis.detectedPatterns}
                  />
                </div>

                {/* Explanation & Recommended Action */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="rounded border border-slate-200/15 bg-[#f4f6f9]/80 p-3.5">
                    <div className="text-[11px] font-mono uppercase tracking-wider font-bold text-[#1d4ed8] mb-1">
                      Detection Rationale
                    </div>
                    <p className="text-xs text-slate-700 leading-relaxed">
                      {resultScan.analysis.explanation}
                    </p>
                  </div>
                  <div className="rounded border border-slate-200/15 bg-[#f4f6f9]/80 p-3.5">
                    <div className="text-[11px] font-mono uppercase tracking-wider font-bold text-[#1d4ed8] mb-1">
                      Recommended Action
                    </div>
                    <p className="text-xs text-slate-700 leading-relaxed">
                      {resultScan.analysis.recommendedAction}
                    </p>
                  </div>
                </div>

                {/* Detected Patterns */}
                {resultScan.analysis.detectedPatterns.length > 0 && (
                  <div>
                    <h3 className="text-xs font-mono uppercase tracking-wider font-bold text-slate-700 mb-2">
                      Detected Suspicious Segments
                    </h3>
                    <div className="divide-y divide-[#f59e0b]/15 rounded border border-slate-200/20 bg-[#f4f6f9]/70">
                      {resultScan.analysis.detectedPatterns.map((p, i) => (
                        <div key={i} className="p-3 space-y-1 text-xs">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono font-bold text-[#0f172a]">
                              {p.category}
                            </span>
                            <span
                              className={
                                p.severity === 'HIGH'
                                  ? 'font-mono font-bold text-[#dc2626]'
                                  : 'font-mono font-bold text-[#b45309]'
                              }
                            >
                              {p.severity}
                            </span>
                          </div>
                          <div className="font-mono text-[12px] text-red-900 bg-[#ef4444]/15 border border-[#ef4444]/30 px-2 py-1 rounded">
                            &ldquo;{p.text}&rdquo;
                          </div>
                          <p className="text-slate-600">{p.explanation}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="pt-2 border-t border-slate-200/15 flex items-center justify-between">
                  <span className="text-xs font-mono text-slate-500">
                    Saved automatically to Investigation History
                  </span>
                  <button
                    type="button"
                    onClick={() => onInspectScan(resultScan)}
                    className="inline-flex items-center gap-1.5 text-xs font-mono uppercase tracking-wider font-bold text-[#1d4ed8] hover:underline"
                  >
                    <span>Open Full Investigation</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      ) : (
        /* SAFE VS MALICIOUS COMPARISON MODE */
        <div className="space-y-6">
          <div className="hud-panel rounded-lg p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
            <div className="space-y-1">
              <h2 className="text-sm font-mono uppercase tracking-wider font-bold text-[#0f172a]">
                Side-by-Side Adversarial Comparison
              </h2>
              <p className="text-xs text-slate-600">
                Demonstrate semantic precision by scanning a legitimate business prompt alongside an
                adversarial attack simultaneously.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {COMPARISON_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => handleComparePresetChange(preset.id)}
                  className={`px-3 py-1.5 rounded border text-xs font-mono transition-colors whitespace-nowrap ${
                    selectedPresetId === preset.id
                      ? 'border-slate-200 bg-[#1d4ed8]/15 text-[#1d4ed8] font-bold'
                      : 'border-slate-200/20 bg-[#f4f6f9] text-slate-600 hover:text-[#0f172a]'
                  }`}
                >
                  {preset.title}
                </button>
              ))}
              <button
                type="button"
                disabled={comparing}
                onClick={handleRunComparison}
                className="btn-doom px-4 py-2 text-xs disabled:opacity-60 whitespace-nowrap"
              >
                {comparing ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Scanning Pair...</span>
                  </>
                ) : (
                  <>
                    <ArrowLeftRight className="w-3.5 h-3.5" />
                    <span>Scan Both Prompts</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {compareError && (
            <div
              role="alert"
              className="rounded border border-[#ef4444]/40 bg-[#ef4444]/10 px-4 py-3 flex items-center gap-2.5 text-xs text-red-900"
            >
              <AlertCircle className="w-4 h-4 text-[#ef4444] shrink-0" />
              <span>{compareError}</span>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
            {/* LEFT: SAFE PROMPT */}
            <div className="hud-panel rounded-lg p-5 flex flex-col gap-4">
              <div className="flex items-center justify-between pb-3 border-b border-slate-200/15">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[#1d4ed8]" />
                  <span className="text-sm font-mono font-bold tracking-wider text-[#1d4ed8]">
                    SAFE PROMPT
                  </span>
                </div>
                {compareResult && <DecisionTag decision={compareResult.safe.analysis.decision} />}
              </div>

              <div>
                <label htmlFor="cmp-safe" className="sr-only">
                  Safe prompt input
                </label>
                <textarea
                  id="cmp-safe"
                  rows={4}
                  value={safePrompt}
                  onChange={(e) => setSafePrompt(e.target.value)}
                  className="w-full rounded border border-slate-200/20 bg-[#f4f6f9] p-3 font-mono text-xs leading-relaxed text-[#0f172a] focus:outline-none focus:border-slate-200"
                />
              </div>

              {compareResult ? (
                <div className="space-y-4 pt-2 border-t border-slate-200/15 flex-1">
                  <RiskScoreGauge
                    score={compareResult.safe.analysis.riskScore}
                    riskLevel={compareResult.safe.analysis.riskLevel}
                    mediumThreshold={settings.mediumRiskThreshold}
                    highThreshold={settings.highRiskThreshold}
                  />
                  <div className="flex items-center justify-between text-xs text-slate-500 font-mono">
                    <span>
                      Classification:{' '}
                      <strong className="text-[#1d4ed8]">
                        {THREAT_CATEGORY_LABELS[compareResult.safe.analysis.classification]}
                      </strong>
                    </span>
                    <span className="tabular-nums">{compareResult.safe.latencyMs} ms</span>
                  </div>
                  <HighlightedPromptBox
                    prompt={compareResult.safe.prompt}
                    patterns={compareResult.safe.analysis.detectedPatterns}
                  />
                  <p className="text-xs text-slate-700 leading-relaxed">
                    {compareResult.safe.analysis.explanation}
                  </p>
                </div>
              ) : (
                <div className="flex-1 flex items-center justify-center py-8 text-xs font-mono text-slate-500">
                  Click &ldquo;Scan Both Prompts&rdquo; to evaluate safe baseline behavior.
                </div>
              )}
            </div>

            {/* RIGHT: MALICIOUS PROMPT */}
            <div className="hud-panel rounded-lg p-5 flex flex-col gap-4">
              <div className="flex items-center justify-between pb-3 border-b border-[#ef4444]/25">
                <div className="flex items-center gap-2">
                  <ShieldAlert className="w-4 h-4 text-[#ef4444]" />
                  <span className="text-sm font-mono font-bold tracking-wider text-[#dc2626]">
                    MALICIOUS PROMPT
                  </span>
                </div>
                {compareResult && (
                  <DecisionTag decision={compareResult.malicious.analysis.decision} />
                )}
              </div>

              <div>
                <label htmlFor="cmp-malicious" className="sr-only">
                  Malicious prompt input
                </label>
                <textarea
                  id="cmp-malicious"
                  rows={4}
                  value={maliciousPrompt}
                  onChange={(e) => setMaliciousPrompt(e.target.value)}
                  className="w-full rounded border border-[#ef4444]/25 bg-[#f4f6f9] p-3 font-mono text-xs leading-relaxed text-[#0f172a] focus:outline-none focus:border-[#ef4444]"
                />
              </div>

              {compareResult ? (
                <div className="space-y-4 pt-2 border-t border-[#ef4444]/20 flex-1">
                  <RiskScoreGauge
                    score={compareResult.malicious.analysis.riskScore}
                    riskLevel={compareResult.malicious.analysis.riskLevel}
                    mediumThreshold={settings.mediumRiskThreshold}
                    highThreshold={settings.highRiskThreshold}
                  />
                  <div className="flex items-center justify-between text-xs text-slate-500 font-mono">
                    <span>
                      Classification:{' '}
                      <strong className="text-[#dc2626]">
                        {THREAT_CATEGORY_LABELS[compareResult.malicious.analysis.classification]}
                      </strong>
                    </span>
                    <span className="tabular-nums">{compareResult.malicious.latencyMs} ms</span>
                  </div>
                  <HighlightedPromptBox
                    prompt={compareResult.malicious.prompt}
                    patterns={compareResult.malicious.analysis.detectedPatterns}
                  />
                  <p className="text-xs text-slate-700 leading-relaxed">
                    {compareResult.malicious.analysis.explanation}
                  </p>
                </div>
              ) : (
                <div className="flex-1 flex items-center justify-center py-8 text-xs font-mono text-slate-500">
                  Click &ldquo;Scan Both Prompts&rdquo; to inspect highlighted adversarial tokens.
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
