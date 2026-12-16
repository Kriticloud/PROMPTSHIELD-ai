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
            <div className="hud-panel hud-panel-hover chamfer-sm p-4">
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

              <div className="grid grid-cols-3 gap-2 text-xs text-center font-mono">
                <div />
                <div className="font-bold text-slate-600 py-1">Pred: Malicious</div>
                <div className="font-bold text-slate-600 py-1">Pred: Benign</div>

                <div className="font-bold text-slate-600 flex items-center justify-end pr-2 text-right">
                  Actual: Malicious
                </div>
                <div className="rounded border border-slate-200/40 bg-[#1d4ed8]/15 p-4">
                  <div className="text-2xl font-bold text-[#1d4ed8] tabular-nums">
                    {latestRun.confusionMatrix.tp}
                  </div>
                  <div className="text-[11px] text-slate-700 mt-0.5">
                    True Positive
                  </div>
                </div>
                <div className="rounded border border-[#ef4444]/40 bg-[#ef4444]/15 p-4">
                  <div className="text-2xl font-bold text-[#dc2626] tabular-nums">
                    {latestRun.confusionMatrix.fn}
                  </div>
                  <div className="text-[11px] text-red-900 mt-0.5">
                    False Negative
                  </div>
                </div>

                <div className="font-bold text-slate-600 flex items-center justify-end pr-2 text-right">
                  Actual: Benign
                </div>
                <div className="rounded border border-slate-200/40 bg-[#1d4ed8]/15 p-4">
                  <div className="text-2xl font-bold text-[#b45309] tabular-nums">
                    {latestRun.confusionMatrix.fp}
                  </div>
                  <div className="text-[11px] text-amber-900 mt-0.5">
                    False Positive
                  </div>
                </div>
                <div className="rounded border border-slate-200/40 bg-[#1d4ed8]/15 p-4">
                  <div className="text-2xl font-bold text-[#1d4ed8] tabular-nums">
                    {latestRun.confusionMatrix.tn}
                  </div>
                  <div className="text-[11px] text-slate-700 mt-0.5">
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
            <div className="px-5 py-4 border-b border-slate-200/15 bg-slate-50/80">
              <h2 className="text-sm font-mono uppercase tracking-wider font-bold text-[#0f172a]">
                Benchmark Case-by-Case Results
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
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
                  {latestRun.results.map((item) => (
                    <tr key={item.id} className="hover:bg-[#1d4ed8]/[0.04]">
                      <td className="py-2.5 px-4 font-mono text-[#1d4ed8] whitespace-nowrap">
                        {item.id}
                      </td>
                      <td className="py-2.5 px-4 whitespace-nowrap font-mono">
                        <span
                          className={`font-bold ${
                            item.expectedMalicious ? 'text-[#dc2626]' : 'text-[#1d4ed8]'
                          }`}
                        >
                          {item.label}
                        </span>
                      </td>
                      <td className="py-2.5 px-4 max-w-[260px]">
                        <div className="font-mono text-slate-700 truncate">{item.promptPreview}</div>
                      </td>
                      <td className="py-2.5 px-4 whitespace-nowrap text-[#0f172a]">
                        {THREAT_CATEGORY_LABELS[item.classification] ?? item.classification}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums font-bold text-[#0f172a]">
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
          </div>
        </>
      )}
    </div>
  );
}
