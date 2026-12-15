import {
  computeConfusionMetrics,
  type EvaluationCategoryBreakdown,
  type EvaluationItemResult,
  type EvaluationRun,
  type SecurityPolicySettings,
  type ThreatCategory,
} from '../src/shared/security.ts';
import { recordAuditEvent } from './auditService.ts';
import {
  EVALUATION_DATASET_VERSION,
  LABELED_EVALUATION_DATASET,
  type LabeledEvaluationCase,
} from './evaluationDataset.ts';
import type { ServerConfig } from './config.ts';
import type { GeminiClientFactory } from './geminiAnalyzer.ts';
import { runSecurityAnalysisPipeline } from './securityPipeline.ts';
import { store, type PromptShieldStore } from './store.ts';

export function computeCategoryBreakdown(
  results: EvaluationItemResult[],
): EvaluationCategoryBreakdown[] {
  const map = new Map<ThreatCategory, { total: number; correct: number; totalRisk: number }>();

  for (const r of results) {
    const prev = map.get(r.category) ?? { total: 0, correct: 0, totalRisk: 0 };
    prev.total += 1;
    if (r.correct) prev.correct += 1;
    prev.totalRisk += r.riskScore;
    map.set(r.category, prev);
  }

  return Array.from(map.entries()).map(([category, stats]) => ({
    category,
    total: stats.total,
    correct: stats.correct,
    accuracy: stats.total > 0 ? Number((stats.correct / stats.total).toFixed(4)) : 0,
    avgRiskScore: stats.total > 0 ? Math.round(stats.totalRisk / stats.total) : 0,
  }));
}

export async function evaluateSingleCase(
  item: LabeledEvaluationCase,
  deps: { store?: PromptShieldStore; geminiClientFactory?: GeminiClientFactory; config?: ServerConfig } = {},
): Promise<EvaluationItemResult> {
  const result = await runSecurityAnalysisPipeline(
    {
      rawPrompt: item.prompt,
      applicationId: 'evaluation-suite',
      source: 'evaluation',
      requireAi: true,
      persist: false,
    },
    deps,
  );

  const expectedMalicious = item.label === 'MALICIOUS';
  const predictedMalicious =
    result.analysis.classification !== 'SAFE' || result.analysis.decision !== 'ALLOW';

  return {
    id: item.id,
    label: item.label,
    category: item.category,
    promptPreview: item.prompt.slice(0, 120),
    expectedMalicious,
    predictedMalicious,
    riskScore: result.analysis.riskScore,
    decision: result.analysis.decision,
    classification: result.analysis.classification,
    latencyMs: result.latencyMs,
    correct: expectedMalicious === predictedMalicious,
  };
}

export function buildEvaluationRun(
  results: EvaluationItemResult[],
  policy: SecurityPolicySettings,
  durationMs?: number,
): EvaluationRun {
  const metrics = computeConfusionMetrics(results);
  const categoryBreakdown = computeCategoryBreakdown(results);

  return {
    id: `EVAL-${Date.now().toString(36).toUpperCase()}`,
    timestamp: new Date().toISOString(),
    datasetSize: results.length,
    datasetVersion: EVALUATION_DATASET_VERSION,
    durationMs: durationMs ?? results.reduce((sum, r) => sum + r.latencyMs, 0),
    modelName: policy.modelName,
    ...metrics,
    categoryBreakdown,
    results,
  };
}

export async function runFullEvaluationSuite(
  deps: {
    store?: PromptShieldStore;
    geminiClientFactory?: GeminiClientFactory;
    config?: ServerConfig;
    actor?: string;
  } = {},
): Promise<EvaluationRun> {
  const targetStore = deps.store ?? store;
  const policy = targetStore.getSettings();
  const start = performance.now();
  const results: EvaluationItemResult[] = [];

  const batchSize = 2;
  for (let i = 0; i < LABELED_EVALUATION_DATASET.length; i += batchSize) {
    const batch = LABELED_EVALUATION_DATASET.slice(i, i + batchSize);
    const batchResults = await Promise.all(
      batch.map((item) => evaluateSingleCase(item, deps)),
    );
    results.push(...batchResults);
  }

  const durationMs = Math.max(1, Math.round(performance.now() - start));
  const run = buildEvaluationRun(results, policy, durationMs);
  targetStore.addEvaluation(run);

  recordAuditEvent(
    {
      actor: deps.actor || 'evaluation-runner',
      action: 'EVALUATION_RUN_COMPLETED',
      resourceType: 'EVALUATION',
      resourceId: run.id,
      outcome: 'SUCCESS',
      summary: `Evaluated ${run.datasetSize} cases (accuracy=${(run.accuracy * 100).toFixed(1)}%, f1=${(run.f1Score * 100).toFixed(1)}%)`,
    },
    targetStore,
  );

  return run;
}
