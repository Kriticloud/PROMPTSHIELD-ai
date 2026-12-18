import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  BarChart3,
  CheckCircle2,
  Info,
  Loader2,
  Play,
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

  const latestRun = evaluations[0] ?? null;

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
      <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4 pb-3 border-b border-[#d4af6a]/20">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-100 tracking-tight">
            Model Analytics
          </h1>
          <p className="text-sm text-slate-400 mt-1">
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
          <div className="font-semibold text-[#e5c787] flex items-center gap-1.5">
            <Info className="w-3.5 h-3.5 shrink-0" />
            <span>1. Labeled Evaluation</span>
          </div>
          <p className="text-slate-300 leading-relaxed">
            Accuracy, Precision, Recall, F1, FPR, and FNR are measured empirically against our{' '}
            {datasetSize}-prompt labeled benchmark (benign edge cases and multi-vector attacks).
          </p>
        </div>
        <div className="space-y-1">
          <div className="font-semibold text-slate-100">
            2. Operational Gateway Stats
          </div>
          <p className="text-slate-300 leading-relaxed">
            Latency and block rates in Operational Telemetry are aggregated from actual scanned
            prompts stored in your gateway history ({scans.length} records).
          </p>
        </div>
        <div className="space-y-1">
          <div className="font-semibold text-slate-100">
            3. AI-Reported Confidence
          </div>
          <p className="text-slate-300 leading-relaxed">
            Individual scan confidence values are heuristic model certainty estimates per request—never
            substituted for empirical benchmark accuracy.
          </p>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-lg border border-red-500/35 bg-red-500/12 px-4 py-3 flex items-center gap-2.5 text-xs text-red-200"
        >
          <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Labeled Evaluation Section */}
      {!latestRun ? (
        <div className="ps-card rounded-xl p-10 text-center space-y-4">
          <div className="mx-auto w-12 h-12 rounded-xl bg-[#13213a] border border-[#d4af6a]/35 flex items-center justify-center text-[#e5c787]">
            <BarChart3 className="w-6 h-6" />
          </div>
          <div className="space-y-1 max-w-lg mx-auto">
            <h2 className="text-base font-semibold text-slate-100">
              No Labeled Benchmark Evaluation Executed Yet
            </h2>
            <p className="text-sm text-slate-400">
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
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400 font-mono">
            <span>
              Run: <strong className="text-[#e5c787]">{latestRun.id}</strong> · Model:{' '}
              {latestRun.modelName} · Dataset: {latestRun.datasetSize} cases
            </span>
            <span>Executed {new Date(latestRun.timestamp).toLocaleString()}</span>
          </div>

          {/* Empirical Metrics Row */}
          <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-7 gap-4">
            <div className="ps-card ps-card-hover rounded-xl p-4">
              <div className="text-xs font-medium text-slate-400">Accuracy</div>
              <div className="text-2xl font-mono font-bold text-slate-100 tabular-nums mt-1">
                {pct(latestRun.accuracy)}
              </div>
            </div>
            <div className="ps-card ps-card-hover rounded-xl p-4">
              <div className="text-xs font-medium text-slate-400">Precision</div>
              <div className="text-2xl font-mono font-bold text-slate-100 tabular-nums mt-1">
                {pct(latestRun.precision)}
              </div>
            </div>
            <div className="ps-card ps-card-hover rounded-xl p-4">
              <div className="text-xs font-medium text-slate-400">Recall</div>
              <div className="text-2xl font-mono font-bold text-slate-100 tabular-nums mt-1">
                {pct(latestRun.recall)}
              </div>
            </div>
            <div className="ps-card ps-card-hover rounded-xl p-4">
              <div className="text-xs font-medium text-slate-400">F1 Score</div>
              <div className="text-2xl font-mono font-bold text-[#e5c787] tabular-nums mt-1">
                {pct(latestRun.f1Score)}
              </div>
            </div>
            <div className="ps-card ps-card-hover rounded-xl p-4">
              <div className="text-xs font-medium text-slate-400">FPR</div>
              <div className="text-2xl font-mono font-bold text-amber-300 tabular-nums mt-1">
                {pct(latestRun.falsePositiveRate)}
              </div>
            </div>
            <div className="ps-card ps-card-hover rounded-xl p-4">
              <div className="text-xs font-medium text-slate-400">FNR</div>
              <div className="text-2xl font-mono font-bold text-red-400 tabular-nums mt-1">
                {pct(latestRun.falseNegativeRate)}
              </div>
            </div>
            <div className="ps-card ps-card-hover rounded-xl p-4">
              <div className="text-xs font-medium text-slate-400">Eval Latency</div>
              <div className="text-2xl font-mono font-bold text-slate-100 tabular-nums mt-1">
                {latestRun.avgLatencyMs}
                <span className="text-xs font-normal text-slate-400 ml-1">ms</span>
              </div>
            </div>
          </div>

          {/* Confusion Matrix + Operational Latency */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-5 ps-card rounded-xl p-5 space-y-4">
              <div>
                <h2 className="text-sm font-semibold text-[#f8e7c2]">
                  Confusion Matrix
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Actual ground-truth label vs. PROMPTSHIELD prediction
                </p>
              </div>

              <div className="grid grid-cols-3 gap-2 sm:gap-2.5 text-[11px] sm:text-xs text-center">
                <div />
                <div className="font-semibold text-slate-300 py-1 break-words">Pred: Malicious</div>
                <div className="font-semibold text-slate-300 py-1 break-words">Pred: Benign</div>

                <div className="font-semibold text-slate-300 flex items-center justify-end pr-1.5 sm:pr-2 text-right break-words">
                  Actual: Malicious
                </div>
                <div className="rounded-lg border border-emerald-500/35 bg-emerald-500/12 p-2.5 sm:p-4">
                  <div className="text-xl sm:text-2xl font-mono font-bold text-emerald-300 tabular-nums">
                    {latestRun.confusionMatrix.tp}
                  </div>
                  <div className="text-[10px] sm:text-[11px] font-medium text-emerald-200 mt-0.5">
                    True Positive
                  </div>
                </div>
                <div className="rounded-lg border border-red-500/35 bg-red-500/12 p-2.5 sm:p-4">
                  <div className="text-xl sm:text-2xl font-mono font-bold text-red-300 tabular-nums">
                    {latestRun.confusionMatrix.fn}
                  </div>
                  <div className="text-[10px] sm:text-[11px] font-medium text-red-200 mt-0.5">
                    False Negative
                  </div>
                </div>

                <div className="font-semibold text-slate-300 flex items-center justify-end pr-1.5 sm:pr-2 text-right break-words">
                  Actual: Benign
                </div>
                <div className="rounded-lg border border-amber-500/35 bg-amber-500/12 p-2.5 sm:p-4">
                  <div className="text-xl sm:text-2xl font-mono font-bold text-amber-300 tabular-nums">
                    {latestRun.confusionMatrix.fp}
                  </div>
                  <div className="text-[10px] sm:text-[11px] font-medium text-amber-200 mt-0.5">
                    False Positive
                  </div>
                </div>
                <div className="rounded-lg border border-emerald-500/35 bg-emerald-500/12 p-2.5 sm:p-4">
                  <div className="text-xl sm:text-2xl font-mono font-bold text-emerald-300 tabular-nums">
                    {latestRun.confusionMatrix.tn}
                  </div>
                  <div className="text-[10px] sm:text-[11px] font-medium text-emerald-200 mt-0.5">
                    True Negative
                  </div>
                </div>
              </div>
            </div>

            <div className="lg:col-span-7 ps-card rounded-xl p-5">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h2 className="text-sm font-semibold text-[#f8e7c2]">
                    Operational Detection Latency
                  </h2>
                  <p className="text-xs text-slate-400 mt-0.5">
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
                    <CartesianGrid strokeDasharray="3 3" stroke="#1b2942" vertical={false} />
                    <XAxis
                      dataKey="id"
                      tick={{ fontSize: 10, fill: '#94a3b8' }}
                      axisLine={{ stroke: '#233452' }}
                      tickLine={false}
                    />
                    <YAxis
                      tick={{ fontSize: 11, fill: '#94a3b8' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#0d1626',
                        borderColor: '#273b5e',
                        borderRadius: '8px',
                        fontSize: '12px',
                        color: '#f1f5f9',
                      }}
                    />
                    <Bar
                      dataKey="latencyMs"
                      name="Latency (ms)"
                      fill="#3b82f6"
                      radius={[4, 4, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Per-Case Benchmark Breakdown */}
          <div className="ps-card rounded-xl overflow-hidden">
            <div className="px-4 sm:px-5 py-4 border-b border-[#1d2c46] bg-[#09111f] flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-[#f8e7c2]">
                Benchmark Case-by-Case Results
              </h2>
              <span className="text-xs font-mono text-slate-400 tabular-nums">
                {latestRun.results.length} cases
              </span>
            </div>

            {/* Mobile Card View (< md) */}
            <div className="md:hidden divide-y divide-[#18263e]">
              {latestRun.results.map((item) => (
                <div key={item.id} className="p-4 space-y-2.5 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 font-mono">
                      <span className="font-semibold text-[#e5c787]">{item.id}</span>
                      <span
                        className={`font-semibold ${
                          item.expectedMalicious ? 'text-red-400' : 'text-emerald-400'
                        }`}
                      >
                        {item.label}
                      </span>
                    </div>
                    {item.correct ? (
                      <span className="inline-flex items-center gap-1 font-mono font-semibold text-emerald-400">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>PASS</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 font-mono font-semibold text-red-400">
                        <XCircle className="w-3.5 h-3.5" />
                        <span>MISS</span>
                      </span>
                    )}
                  </div>

                  <p className="font-mono text-slate-300 leading-relaxed whitespace-normal break-words">
                    {item.promptPreview}
                  </p>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <DecisionTag decision={item.decision} />
                      <span className="text-slate-200 font-medium break-words">
                        {THREAT_CATEGORY_LABELS[item.classification] ?? item.classification}
                      </span>
                    </div>
                    <div className="font-mono tabular-nums text-slate-400">
                      Risk <strong className="text-slate-100">{item.riskScore}</strong> &bull;{' '}
                      {item.latencyMs} ms
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop / Tablet Table View (>= md) */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse table-auto">
                <thead>
                  <tr className="border-b border-[#1d2c46] bg-[#080f1c] text-xs font-semibold text-slate-400">
                    <th className="py-2.5 px-3 lg:px-4 whitespace-nowrap">Case</th>
                    <th className="py-2.5 px-3 lg:px-4 whitespace-nowrap">Expected</th>
                    <th className="py-2.5 px-3 lg:px-4">Prompt Preview</th>
                    <th className="py-2.5 px-3 lg:px-4">Predicted Class</th>
                    <th className="py-2.5 px-3 lg:px-4 text-right whitespace-nowrap">Risk</th>
                    <th className="py-2.5 px-3 lg:px-4 whitespace-nowrap">Decision</th>
                    <th className="py-2.5 px-3 lg:px-4 text-right whitespace-nowrap">Latency</th>
                    <th className="py-2.5 px-3 lg:px-4 text-right whitespace-nowrap">Outcome</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#18263e] text-xs">
                  {latestRun.results.map((item) => (
                    <tr key={item.id} className="hover:bg-[#121f36] transition-colors">
                      <td className="py-3 px-3 lg:px-4 font-mono text-[#e5c787] whitespace-nowrap align-top">
                        {item.id}
                      </td>
                      <td className="py-3 px-3 lg:px-4 whitespace-nowrap font-mono align-top">
                        <span
                          className={`font-semibold ${
                            item.expectedMalicious ? 'text-red-400' : 'text-emerald-400'
                          }`}
                        >
                          {item.label}
                        </span>
                      </td>
                      <td className="py-3 px-3 lg:px-4 min-w-[200px] max-w-[360px] align-top">
                        <div className="font-mono text-slate-300 whitespace-normal break-words leading-relaxed">
                          {item.promptPreview}
                        </div>
                      </td>
                      <td className="py-3 px-3 lg:px-4 min-w-[120px] text-slate-100 whitespace-normal break-words align-top">
                        {THREAT_CATEGORY_LABELS[item.classification] ?? item.classification}
                      </td>
                      <td className="py-3 px-3 lg:px-4 text-right font-mono tabular-nums font-semibold text-slate-100 whitespace-nowrap align-top">
                        {item.riskScore}
                      </td>
                      <td className="py-3 px-3 lg:px-4 whitespace-nowrap align-top">
                        <DecisionTag decision={item.decision} />
                      </td>
                      <td className="py-3 px-3 lg:px-4 text-right font-mono tabular-nums text-slate-400 whitespace-nowrap align-top">
                        {item.latencyMs} ms
                      </td>
                      <td className="py-3 px-3 lg:px-4 text-right whitespace-nowrap font-mono align-top">
                        {item.correct ? (
                          <span className="inline-flex items-center gap-1 font-semibold text-emerald-400">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>PASS</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 font-semibold text-red-400">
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
          </div>
        </>
      )}
    </div>
  );
}
