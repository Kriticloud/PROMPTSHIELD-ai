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
      <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4 pb-2 border-b border-slate-200">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#0b192c] tracking-tight">
            Model Analytics
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Empirical classification accuracy calculated against a labeled ground-truth security dataset.
          </p>
        </div>

        <button
          type="button"
          disabled={running}
          onClick={handleRun}
          className="ps-btn-primary px-4 py-2.5 text-xs disabled:opacity-60 whitespace-nowrap shrink-0 self-start"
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
      <div className="ps-card rounded-xl p-5 grid grid-cols-1 md:grid-cols-3 gap-5 text-xs">
        <div className="space-y-1">
          <div className="font-semibold text-[#2563eb] flex items-center gap-1.5">
            <Info className="w-3.5 h-3.5 shrink-0" />
            <span>1. Labeled Evaluation</span>
          </div>
          <p className="text-slate-600 leading-relaxed">
            Accuracy, Precision, Recall, F1, FPR, and FNR are measured empirically against our{' '}
            {datasetSize}-prompt labeled benchmark (benign edge cases and multi-vector attacks).
          </p>
        </div>
        <div className="space-y-1">
          <div className="font-semibold text-[#0b192c]">
            2. Operational Gateway Stats
          </div>
          <p className="text-slate-600 leading-relaxed">
            Latency and block rates in Operational Telemetry are aggregated from actual scanned
            prompts stored in your gateway history ({scans.length} records).
          </p>
        </div>
        <div className="space-y-1">
          <div className="font-semibold text-[#0b192c]">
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
          className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 flex items-center gap-2.5 text-xs text-red-900"
        >
          <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Labeled Evaluation Section */}
      {!latestRun ? (
        <div className="ps-card rounded-xl p-10 text-center space-y-4">
          <div className="mx-auto w-12 h-12 rounded-xl bg-blue-50 border border-blue-100 flex items-center justify-center text-[#2563eb]">
            <BarChart3 className="w-6 h-6" />
          </div>
          <div className="space-y-1 max-w-lg mx-auto">
            <h2 className="text-base font-semibold text-[#0b192c]">
              No Labeled Benchmark Evaluation Executed Yet
            </h2>
            <p className="text-sm text-slate-600">
              Click &ldquo;Run Labeled Evaluation&rdquo; to test the active firewall policy
              across {datasetSize} ground-truth prompts and generate a real confusion matrix.
            </p>
          </div>
          <button
            type="button"
            disabled={running}
            onClick={handleRun}
            className="ps-btn-primary px-4 py-2.5 text-xs disabled:opacity-60"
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
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 font-mono">
            <span>
              Run: <strong className="text-[#2563eb]">{latestRun.id}</strong> · Model:{' '}
              {latestRun.modelName} · Dataset: {latestRun.datasetSize} cases
            </span>
            <span>Executed {new Date(latestRun.timestamp).toLocaleString()}</span>
          </div>

          {/* Empirical Metrics Row */}
          <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-7 gap-4">
            <div className="ps-card ps-card-hover rounded-xl p-4">
              <div className="text-xs font-medium text-slate-500">Accuracy</div>
              <div className="text-2xl font-mono font-bold text-[#0b192c] tabular-nums mt-1">
                {pct(latestRun.accuracy)}
              </div>
            </div>
            <div className="ps-card ps-card-hover rounded-xl p-4">
              <div className="text-xs font-medium text-slate-500">Precision</div>
              <div className="text-2xl font-mono font-bold text-[#0b192c] tabular-nums mt-1">
                {pct(latestRun.precision)}
              </div>
            </div>
            <div className="ps-card ps-card-hover rounded-xl p-4">
              <div className="text-xs font-medium text-slate-500">Recall</div>
              <div className="text-2xl font-mono font-bold text-[#0b192c] tabular-nums mt-1">
                {pct(latestRun.recall)}
              </div>
            </div>
            <div className="ps-card ps-card-hover rounded-xl p-4">
              <div className="text-xs font-medium text-slate-500">F1 Score</div>
              <div className="text-2xl font-mono font-bold text-[#2563eb] tabular-nums mt-1">
                {pct(latestRun.f1Score)}
              </div>
            </div>
            <div className="ps-card ps-card-hover rounded-xl p-4">
              <div className="text-xs font-medium text-slate-500">FPR</div>
              <div className="text-2xl font-mono font-bold text-amber-700 tabular-nums mt-1">
                {pct(latestRun.falsePositiveRate)}
              </div>
            </div>
            <div className="ps-card ps-card-hover rounded-xl p-4">
              <div className="text-xs font-medium text-slate-500">FNR</div>
              <div className="text-2xl font-mono font-bold text-red-600 tabular-nums mt-1">
                {pct(latestRun.falseNegativeRate)}
              </div>
            </div>
            <div className="ps-card ps-card-hover rounded-xl p-4">
              <div className="text-xs font-medium text-slate-500">Eval Latency</div>
              <div className="text-2xl font-mono font-bold text-[#0b192c] tabular-nums mt-1">
                {latestRun.avgLatencyMs}
                <span className="text-xs font-normal text-slate-500 ml-1">ms</span>
              </div>
            </div>
          </div>

          {/* Confusion Matrix + Operational Latency */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-5 ps-card rounded-xl p-5 space-y-4">
              <div>
                <h2 className="text-sm font-semibold text-[#0b192c]">
                  Confusion Matrix
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Actual ground-truth label vs. PROMPTSHIELD prediction
                </p>
              </div>

              <div className="grid grid-cols-3 gap-2.5 text-xs text-center">
                <div />
                <div className="font-semibold text-slate-600 py-1">Pred: Malicious</div>
                <div className="font-semibold text-slate-600 py-1">Pred: Benign</div>

                <div className="font-semibold text-slate-600 flex items-center justify-end pr-2 text-right">
                  Actual: Malicious
                </div>
                <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-4">
                  <div className="text-2xl font-mono font-bold text-emerald-700 tabular-nums">
                    {latestRun.confusionMatrix.tp}
                  </div>
                  <div className="text-[11px] font-medium text-emerald-800 mt-0.5">
                    True Positive
                  </div>
                </div>
                <div className="rounded-lg border border-red-200 bg-red-50 p-4">
                  <div className="text-2xl font-mono font-bold text-red-700 tabular-nums">
                    {latestRun.confusionMatrix.fn}
                  </div>
                  <div className="text-[11px] font-medium text-red-900 mt-0.5">
                    False Negative
                  </div>
                </div>

                <div className="font-semibold text-slate-600 flex items-center justify-end pr-2 text-right">
                  Actual: Benign
                </div>
                <div className="rounded-lg border border-amber-200 bg-amber-50 p-4">
                  <div className="text-2xl font-mono font-bold text-amber-700 tabular-nums">
                    {latestRun.confusionMatrix.fp}
                  </div>
                  <div className="text-[11px] font-medium text-amber-900 mt-0.5">
                    False Positive
                  </div>
                </div>
                <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-4">
                  <div className="text-2xl font-mono font-bold text-emerald-700 tabular-nums">
                    {latestRun.confusionMatrix.tn}
                  </div>
                  <div className="text-[11px] font-medium text-emerald-800 mt-0.5">
                    True Negative
                  </div>
                </div>
              </div>
            </div>

            <div className="lg:col-span-7 ps-card rounded-xl p-5">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h2 className="text-sm font-semibold text-[#0b192c]">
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
                      tick={{ fontSize: 10, fill: '#475569' }}
                      axisLine={{ stroke: '#cbd5e1' }}
                      tickLine={false}
                    />
                    <YAxis
                      tick={{ fontSize: 11, fill: '#475569' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#ffffff',
                        borderColor: '#e2e8f0',
                        borderRadius: '8px',
                        fontSize: '12px',
                        color: '#0b192c',
                      }}
                    />
                    <Bar
                      dataKey="latencyMs"
                      name="Latency (ms)"
                      fill="#2563eb"
                      radius={[4, 4, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Per-Case Benchmark Breakdown */}
          <div className="ps-card rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 bg-slate-50/70">
              <h2 className="text-sm font-semibold text-[#0b192c]">
                Benchmark Case-by-Case Results
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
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
                <tbody className="divide-y divide-slate-100 text-xs">
                  {latestRun.results.map((item) => (
                    <tr key={item.id} className="hover:bg-slate-50/80">
                      <td className="py-2.5 px-4 font-mono text-[#2563eb] whitespace-nowrap">
                        {item.id}
                      </td>
                      <td className="py-2.5 px-4 whitespace-nowrap font-mono">
                        <span
                          className={`font-semibold ${
                            item.expectedMalicious ? 'text-red-700' : 'text-emerald-700'
                          }`}
                        >
                          {item.label}
                        </span>
                      </td>
                      <td className="py-2.5 px-4 max-w-[260px]">
                        <div className="font-mono text-slate-700 truncate">{item.promptPreview}</div>
                      </td>
                      <td className="py-2.5 px-4 whitespace-nowrap text-[#0b192c]">
                        {THREAT_CATEGORY_LABELS[item.classification] ?? item.classification}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums font-semibold text-[#0b192c]">
                        {item.riskScore}
                      </td>
                      <td className="py-2.5 px-4 whitespace-nowrap">
                        <DecisionTag decision={item.decision} />
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-500">
                        {item.latencyMs} ms
                      </td>
                      <td className="py-2.5 px-4 text-right whitespace-nowrap font-mono">
                        {item.correct ? (
                          <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>PASS</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 font-semibold text-red-700">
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
