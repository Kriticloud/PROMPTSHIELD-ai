import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  BarChart3,
  CheckCircle2,
  Info,
  Loader2,
  Play,
  Search,
  X,
  XCircle,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  THREAT_CATEGORY_LABELS,
  type EvaluationRun,
  type ScanRecord,
} from '../shared/security';
import { DecisionTag } from '../components/RiskVisuals';

interface AnalyticsPageProps {
  evaluations: EvaluationRun[];
  datasetSize: number;
  scans: ScanRecord[];
  onRunEvaluation: (onProgress?: (completed: number, total: number) => void) => Promise<void>;
}

function pct(value: number): string {
  return `${(value * 100).toFixed(1)}%`;
}

export function AnalyticsPage({
  evaluations,
  datasetSize,
  scans,
  onRunEvaluation,
}: AnalyticsPageProps) {
  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState<{ completed: number; total: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [caseSearch, setCaseSearch] = useState('');
  const [outcomeFilter, setOutcomeFilter] = useState<'ALL' | 'PASS' | 'MISS'>('ALL');
  const [expectedFilter, setExpectedFilter] = useState<'ALL' | 'MALICIOUS' | 'BENIGN'>('ALL');
  const [decisionFilter, setDecisionFilter] = useState<'ALL' | 'ALLOW' | 'REVIEW' | 'BLOCK'>('ALL');

  const latestRun = evaluations[0] ?? null;

  const filteredResults = useMemo(() => {
    if (!latestRun) return [];
    const q = caseSearch.trim().toLowerCase();
    return latestRun.results.filter((item) => {
      if (outcomeFilter === 'PASS' && !item.correct) return false;
      if (outcomeFilter === 'MISS' && item.correct) return false;
      if (expectedFilter === 'MALICIOUS' && !item.expectedMalicious) return false;
      if (expectedFilter === 'BENIGN' && item.expectedMalicious) return false;
      if (decisionFilter !== 'ALL' && item.decision !== decisionFilter) return false;
      if (q) {
        const predictedLabel = (
          THREAT_CATEGORY_LABELS[item.classification] ?? item.classification
        ).toLowerCase();
        const matches =
          item.id.toLowerCase().includes(q) ||
          item.label.toLowerCase().includes(q) ||
          item.promptPreview.toLowerCase().includes(q) ||
          predictedLabel.includes(q);
        if (!matches) return false;
      }
      return true;
    });
  }, [latestRun, caseSearch, outcomeFilter, expectedFilter, decisionFilter]);

  const hasActiveFilters =
    caseSearch.trim().length > 0 ||
    outcomeFilter !== 'ALL' ||
    expectedFilter !== 'ALL' ||
    decisionFilter !== 'ALL';

  const clearCaseFilters = () => {
    setCaseSearch('');
    setOutcomeFilter('ALL');
    setExpectedFilter('ALL');
    setDecisionFilter('ALL');
  };

  const operationalLatencyData = useMemo(() => {
    return scans
      .slice(0, 12)
      .reverse()
      .map((s) => ({
        id: s.id,
        latencyMs: s.latencyMs,
        riskScore: s.analysis.riskScore,
      }));
  }, [scans]);

  const operationalAvgLatency = useMemo(() => {
    if (scans.length === 0) return 0;
    return Math.round(scans.reduce((sum, s) => sum + s.latencyMs, 0) / scans.length);
  }, [scans]);

  const handleRun = async () => {
    setError(null);
    setProgress({ completed: 0, total: datasetSize });
    setRunning(true);
    try {
      await onRunEvaluation((completed, total) => setProgress({ completed, total }));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Evaluation failed.');
    } finally {
      setRunning(false);
      setProgress(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4 pb-2 border-b border-slate-200/15">
        <div>
          <div className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#1d4ed8] mb-1">
            SECTOR 05 // EMPIRICAL BENCHMARKS
          </div>
          <h1 className="font-cinema text-3xl sm:text-4xl tracking-[0.04em] text-[#0f172a] uppercase leading-none">
            Model <span className="text-[#1d4ed8]">Analytics</span>
          </h1>
          <p className="text-sm text-slate-600 mt-1.5">
            Empirical classification accuracy calculated against a labeled ground-truth security dataset.
          </p>
        </div>

        <button
          type="button"
          disabled={running}
          onClick={handleRun}
          className="btn-doom px-4 py-2.5 text-xs disabled:opacity-60 whitespace-nowrap shrink-0 self-start"
        >
          {running ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>
                Evaluating {progress?.completed ?? 0} / {progress?.total ?? datasetSize}...
              </span>
            </>
          ) : (
            <>
              <Play className="w-4 h-4" />
              <span>Run Labeled Evaluation ({datasetSize} Cases)</span>
            </>
          )}
        </button>
      </div>

      {/* Methodological Distinction Banner */}
      <div className="hud-panel rounded-lg p-4 grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
        <div className="space-y-1">
          <div className="font-mono font-bold uppercase tracking-wider text-[#1d4ed8] flex items-center gap-1.5">
            <Info className="w-3.5 h-3.5 shrink-0" />
            <span>1. Labeled Evaluation</span>
          </div>
          <p className="text-slate-600 leading-relaxed">
            Accuracy, Precision, Recall, F1, FPR, and FNR are measured empirically against our{' '}
            {datasetSize}-prompt labeled benchmark (benign edge cases and multi-vector attacks).
          </p>
        </div>
        <div className="space-y-1">
          <div className="font-mono font-bold uppercase tracking-wider text-[#0f172a]">
            2. Operational Gateway Stats
          </div>
          <p className="text-slate-600 leading-relaxed">
            Latency and block rates in Operational Telemetry are aggregated from actual scanned
            prompts stored in your gateway history ({scans.length} records).
          </p>
        </div>
        <div className="space-y-1">
          <div className="font-mono font-bold uppercase tracking-wider text-[#0f172a]">
            3. AI-Reported Confidence
          </div>
          <p className="text-slate-600 leading-relaxed">
            Individual scan confidence values are heuristic model certainty estimates per request—never
            substituted for empirical benchmark accuracy.
          </p>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded border border-[#ef4444]/40 bg-[#ef4444]/10 px-4 py-3 flex items-center gap-2.5 text-xs text-red-900"
        >
          <AlertCircle className="w-4 h-4 text-[#ef4444] shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Labeled Evaluation Section */}
      {!latestRun ? (
        <div className="hud-panel chamfer-md p-10 text-center space-y-4">
          <div className="mx-auto w-12 h-12 chamfer-sm bg-[#1d4ed8]/15 border border-slate-200/40 flex items-center justify-center text-[#1d4ed8]">
            <BarChart3 className="w-6 h-6" />
          </div>
          <div className="space-y-1 max-w-lg mx-auto">
            <h2 className="text-base font-mono uppercase tracking-wider font-bold text-[#0f172a]">
              No Labeled Benchmark Evaluation Executed Yet
            </h2>
            <p className="text-sm text-slate-600">
              Click &ldquo;Run Labeled Evaluation&rdquo; to test the active Gemini firewall policy
              across {datasetSize} ground-truth prompts and generate a real confusion matrix.
            </p>
          </div>
          <button
            type="button"
            disabled={running}
            onClick={handleRun}
            className="btn-doom px-4 py-2.5 text-xs disabled:opacity-60"
          >
            {running ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>Running Evaluation...</span>
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5" />
                <span>Execute Benchmark Suite</span>
              </>
            )}
          </button>
        </div>
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 font-mono">
            <span>
              RUN ID: <strong className="text-[#1d4ed8]">{latestRun.id}</strong> · MODEL:{' '}
              {latestRun.modelName} · DATASET: {latestRun.datasetSize} LABELED CASES
            </span>
            <span>EXECUTED {new Date(latestRun.timestamp).toLocaleString()}</span>
          </div>

          {/* Empirical Metrics Row */}
          <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-7 gap-4">
            <div className="hud-panel hud-panel-hover chamfer-sm p-4">
              <div className="text-[11px] font-mono uppercase text-slate-500">Accuracy</div>
              <div className="text-2xl font-mono font-bold text-[#0f172a] tabular-nums mt-1">
                {pct(latestRun.accuracy)}
              </div>
            </div>
            <div className="hud-panel hud-panel-hover chamfer-sm p-4">
              <div className="text-[11px] font-mono uppercase text-slate-500">Precision</div>
              <div className="text-2xl font-mono font-bold text-[#0f172a] tabular-nums mt-1">
                {pct(latestRun.precision)}
              </div>
            </div>
            <div className="hud-panel hud-panel-hover chamfer-sm p-4">
              <div className="text-[11px] font-mono uppercase text-slate-500">Recall</div>
              <div className="text-2xl font-mono font-bold text-[#0f172a] tabular-nums mt-1">
                {pct(latestRun.recall)}
              </div>
            </div>
            <div className="hud-panel hud-panel-hover chamfer-sm p-4">
              <div className="text-[11px] font-mono uppercase text-slate-500">F1 Score</div>
              <div className="text-2xl font-mono font-bold text-[#1d4ed8] tabular-nums mt-1">
                {pct(latestRun.f1Score)}
              </div>
            </div>
            <div className="hud-panel hud-panel-hover chamfer-sm p-4">
              <div className="text-[11px] font-mono uppercase text-slate-500">FPR</div>
              <div className="text-2xl font-mono font-bold text-[#b45309] tabular-nums mt-1">
                {pct(latestRun.falsePositiveRate)}
              </div>
            </div>
            <div className="hud-panel hud-panel-hover chamfer-sm p-4">
              <div className="text-[11px] font-mono uppercase text-slate-500">FNR</div>
              <div className="text-2xl font-mono font-bold text-[#dc2626] tabular-nums mt-1">
                {pct(latestRun.falseNegativeRate)}
              </div>
            </div>
            <div className="hud-panel hud-panel-hover chamfer-sm p-4 col-span-2 sm:col-span-1">
              <div className="text-[11px] font-mono uppercase text-slate-500">Eval Latency</div>
              <div className="text-2xl font-mono font-bold text-[#0f172a] tabular-nums mt-1">
                {latestRun.avgLatencyMs}
                <span className="text-xs font-normal text-slate-500 ml-1">ms</span>
              </div>
            </div>
          </div>

          {/* Confusion Matrix + Operational Latency */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-5 hud-panel rounded-lg p-5 space-y-4">
              <div>
                <h2 className="text-sm font-mono uppercase tracking-wider font-bold text-[#0f172a]">
                  Confusion Matrix
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Actual ground-truth label vs. PROMPTSHIELD prediction
                </p>
              </div>

              <div className="grid grid-cols-3 gap-1.5 sm:gap-2 text-[11px] sm:text-xs text-center font-mono">
                <div />
                <div className="font-bold text-slate-600 py-1">Pred: Malicious</div>
                <div className="font-bold text-slate-600 py-1">Pred: Benign</div>

                <div className="font-bold text-slate-600 flex items-center justify-end pr-1.5 sm:pr-2 text-right">
                  Actual: Malicious
                </div>
                <div className="rounded border border-slate-200/40 bg-[#1d4ed8]/15 p-2.5 sm:p-4">
                  <div className="text-lg sm:text-2xl font-bold text-[#1d4ed8] tabular-nums">
                    {latestRun.confusionMatrix.tp}
                  </div>
                  <div className="text-[10px] sm:text-[11px] text-slate-700 mt-0.5">
                    True Positive
                  </div>
                </div>
                <div className="rounded border border-[#ef4444]/40 bg-[#ef4444]/15 p-2.5 sm:p-4">
                  <div className="text-lg sm:text-2xl font-bold text-[#dc2626] tabular-nums">
                    {latestRun.confusionMatrix.fn}
                  </div>
                  <div className="text-[10px] sm:text-[11px] text-red-900 mt-0.5">
                    False Negative
                  </div>
                </div>

                <div className="font-bold text-slate-600 flex items-center justify-end pr-1.5 sm:pr-2 text-right">
                  Actual: Benign
                </div>
                <div className="rounded border border-slate-200/40 bg-[#1d4ed8]/15 p-2.5 sm:p-4">
                  <div className="text-lg sm:text-2xl font-bold text-[#b45309] tabular-nums">
                    {latestRun.confusionMatrix.fp}
                  </div>
                  <div className="text-[10px] sm:text-[11px] text-amber-900 mt-0.5">
                    False Positive
                  </div>
                </div>
                <div className="rounded border border-slate-200/40 bg-[#1d4ed8]/15 p-2.5 sm:p-4">
                  <div className="text-lg sm:text-2xl font-bold text-[#1d4ed8] tabular-nums">
                    {latestRun.confusionMatrix.tn}
                  </div>
                  <div className="text-[10px] sm:text-[11px] text-slate-700 mt-0.5">
                    True Negative
                  </div>
                </div>
              </div>
            </div>

            <div className="lg:col-span-7 hud-panel rounded-lg p-5">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h2 className="text-sm font-mono uppercase tracking-wider font-bold text-[#0f172a]">
                    Operational Detection Latency
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Measured inference latency across recent gateway scans (Avg: {operationalAvgLatency} ms)
                  </p>
                </div>
              </div>
              <div className="h-52 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={operationalLatencyData}
                    margin={{ top: 8, right: 12, left: -12, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                    <XAxis
                      dataKey="id"
                      tick={{ fontSize: 10, fill: '#64748b' }}
                      axisLine={{ stroke: '#cbd5e1' }}
                      tickLine={false}
                    />
                    <YAxis
                      tick={{ fontSize: 11, fill: '#64748b' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#ffffff',
                        borderColor: '#cbd5e1',
                        borderRadius: '6px',
                        fontSize: '12px',
                        color: '#0f172a',
                      }}
                    />
                    <Bar
                      dataKey="latencyMs"
                      name="Latency (ms)"
                      fill="#1d4ed8"
                      radius={[3, 3, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Per-Case Benchmark Breakdown */}
          <div className="hud-panel rounded-lg overflow-hidden">
            <div className="px-4 sm:px-5 py-4 border-b border-slate-200/15 bg-slate-50/80 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-mono uppercase tracking-wider font-bold text-[#0f172a]">
                  Benchmark Case-by-Case Results
                </h2>
                <span className="text-[11px] font-mono text-slate-500 tabular-nums">
                  Showing <strong className="text-[#0f172a]">{filteredResults.length}</strong> of{' '}
                  <strong className="text-[#0f172a]">{latestRun.results.length}</strong> cases
                </span>
              </div>

              {/* Filter Criteria */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2.5">
                <div className="relative sm:col-span-2 lg:col-span-5">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={caseSearch}
                    onChange={(e) => setCaseSearch(e.target.value)}
                    placeholder="Search case ID, prompt, label, or class..."
                    aria-label="Search benchmark cases"
                    className="w-full pl-8 pr-3 py-1.5 text-xs font-mono bg-white border border-slate-200 rounded focus:outline-none focus:border-[#1d4ed8] text-[#0f172a] placeholder:text-slate-400"
                  />
                </div>

                <select
                  value={outcomeFilter}
                  onChange={(e) => setOutcomeFilter(e.target.value as 'ALL' | 'PASS' | 'MISS')}
                  aria-label="Filter by outcome"
                  className="lg:col-span-2 px-2.5 py-1.5 text-xs font-mono bg-white border border-slate-200 rounded focus:outline-none focus:border-[#1d4ed8] text-[#0f172a]"
                >
                  <option value="ALL">Outcome: All</option>
                  <option value="PASS">Outcome: PASS</option>
                  <option value="MISS">Outcome: MISS</option>
                </select>

                <select
                  value={expectedFilter}
                  onChange={(e) =>
                    setExpectedFilter(e.target.value as 'ALL' | 'MALICIOUS' | 'BENIGN')
                  }
                  aria-label="Filter by expected class"
                  className="lg:col-span-2 px-2.5 py-1.5 text-xs font-mono bg-white border border-slate-200 rounded focus:outline-none focus:border-[#1d4ed8] text-[#0f172a]"
                >
                  <option value="ALL">Expected: All</option>
                  <option value="MALICIOUS">Expected: Malicious</option>
                  <option value="BENIGN">Expected: Benign</option>
                </select>

                <div className="sm:col-span-2 lg:col-span-3 flex items-center gap-2">
                  <select
                    value={decisionFilter}
                    onChange={(e) =>
                      setDecisionFilter(e.target.value as 'ALL' | 'ALLOW' | 'REVIEW' | 'BLOCK')
                    }
                    aria-label="Filter by decision"
                    className="flex-1 px-2.5 py-1.5 text-xs font-mono bg-white border border-slate-200 rounded focus:outline-none focus:border-[#1d4ed8] text-[#0f172a]"
                  >
                    <option value="ALL">Decision: All</option>
                    <option value="ALLOW">Decision: ALLOW</option>
                    <option value="REVIEW">Decision: REVIEW</option>
                    <option value="BLOCK">Decision: BLOCK</option>
                  </select>

                  {hasActiveFilters && (
                    <button
                      type="button"
                      onClick={clearCaseFilters}
                      aria-label="Clear benchmark filters"
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-mono font-bold uppercase text-slate-600 hover:text-[#dc2626] bg-white border border-slate-200 hover:border-[#dc2626]/40 rounded transition-colors shrink-0"
                    >
                      <X className="w-3 h-3" />
                      <span>Clear</span>
                    </button>
                  )}
                </div>
              </div>
            </div>

            {filteredResults.length === 0 ? (
              <div className="p-8 text-center space-y-2.5">
                <p className="text-xs font-mono text-slate-500">
                  No benchmark cases match the active filter criteria.
                </p>
                <button
                  type="button"
                  onClick={clearCaseFilters}
                  className="btn-trace px-3 py-1.5 text-[11px]"
                >
                  Reset Filters
                </button>
              </div>
            ) : (
              <>
                {/* Mobile Responsive Cards (< md) */}
                <div className="md:hidden divide-y divide-[#f59e0b]/10 max-h-[540px] overflow-y-auto">
                  {filteredResults.map((item) => (
                    <div key={item.id} className="p-4 space-y-2.5 text-xs hover:bg-[#1d4ed8]/[0.04]">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono font-bold text-[#1d4ed8]">{item.id}</span>
                        {item.correct ? (
                          <span className="inline-flex items-center gap-1 font-mono font-bold text-[#1d4ed8]">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>PASS</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 font-mono font-bold text-[#dc2626]">
                            <XCircle className="w-3.5 h-3.5" />
                            <span>MISS</span>
                          </span>
                        )}
                      </div>

                      <div className="font-mono text-slate-700 whitespace-normal break-words leading-relaxed bg-slate-50/90 border border-slate-200/40 rounded p-2.5">
                        {item.promptPreview}
                      </div>

                      <div className="grid grid-cols-2 gap-2 text-[11px]">
                        <div>
                          <div className="font-mono uppercase text-[10px] text-slate-500">Expected</div>
                          <div
                            className={`font-mono font-bold break-words mt-0.5 ${
                              item.expectedMalicious ? 'text-[#dc2626]' : 'text-[#1d4ed8]'
                            }`}
                          >
                            {item.label}
                          </div>
                        </div>
                        <div>
                          <div className="font-mono uppercase text-[10px] text-slate-500">
                            Predicted Class
                          </div>
                          <div className="text-[#0f172a] break-words mt-0.5">
                            {THREAT_CATEGORY_LABELS[item.classification] ?? item.classification}
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-200/15">
                        <DecisionTag decision={item.decision} />
                        <div className="flex items-center gap-3 font-mono tabular-nums text-[11px]">
                          <span className="text-[#0f172a] font-bold">Risk: {item.riskScore}</span>
                          <span className="text-slate-500">{item.latencyMs} ms</span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Tablet / Desktop Responsive Scrollable Table (md+) */}
                <div className="hidden md:block overflow-x-auto max-h-[540px] overflow-y-auto">
                  <table className="w-full text-left border-collapse">
                    <thead className="sticky top-0 z-10 bg-slate-100 shadow-[0_1px_0_rgba(148,163,184,0.2)]">
                      <tr className="border-b border-slate-200/15 bg-slate-100 text-[10px] font-mono uppercase tracking-wider font-bold text-slate-500">
                        <th className="py-2.5 px-4">Case</th>
                        <th className="py-2.5 px-4">Expected</th>
                        <th className="py-2.5 px-4">Prompt Preview</th>
                        <th className="py-2.5 px-4">Predicted Class</th>
                        <th className="py-2.5 px-4 text-right">Risk</th>
                        <th className="py-2.5 px-4">Decision</th>
                        <th className="py-2.5 px-4 text-right">Latency</th>
                        <th className="py-2.5 px-4 text-right">Outcome</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#f59e0b]/10 text-xs">
                      {filteredResults.map((item) => (
                        <tr key={item.id} className="hover:bg-[#1d4ed8]/[0.04]">
                          <td className="py-2.5 px-4 align-top font-mono text-[#1d4ed8] whitespace-nowrap">
                            {item.id}
                          </td>
                          <td className="py-2.5 px-4 align-top whitespace-normal break-words min-w-[110px] font-mono">
                            <span
                              className={`font-bold ${
                                item.expectedMalicious ? 'text-[#dc2626]' : 'text-[#1d4ed8]'
                              }`}
                            >
                              {item.label}
                            </span>
                          </td>
                          <td className="py-2.5 px-4 align-top min-w-[200px] max-w-[340px] whitespace-normal break-words">
                            <div className="font-mono text-slate-700 whitespace-normal break-words leading-relaxed">
                              {item.promptPreview}
                            </div>
                          </td>
                          <td className="py-2.5 px-4 align-top whitespace-normal break-words min-w-[140px] text-[#0f172a]">
                            {THREAT_CATEGORY_LABELS[item.classification] ?? item.classification}
                          </td>
                          <td className="py-2.5 px-4 align-top text-right font-mono tabular-nums font-bold text-[#0f172a] whitespace-nowrap">
                            {item.riskScore}
                          </td>
                          <td className="py-2.5 px-4 align-top whitespace-nowrap">
                            <DecisionTag decision={item.decision} />
                          </td>
                          <td className="py-2.5 px-4 align-top text-right font-mono tabular-nums text-slate-500 whitespace-nowrap">
                            {item.latencyMs} ms
                          </td>
                          <td className="py-2.5 px-4 align-top text-right whitespace-nowrap font-mono">
                            {item.correct ? (
                              <span className="inline-flex items-center gap-1 font-bold text-[#1d4ed8]">
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                <span>PASS</span>
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 font-bold text-[#dc2626]">
                                <XCircle className="w-3.5 h-3.5" />
                                <span>MISS</span>
                              </span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>
        </>
      )}
    </div>
  );
}
