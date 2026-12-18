import crypto from 'crypto';
import type {
  ScanRecord,
  ScanSource,
  SecurityAnalysisResult,
  SecurityPolicySettings,
} from '../src/shared/security.ts';
import { resolveAiProviderMode, type AllowedGeminiModel, type ServerConfig } from './config.ts';
import { analyzeDeterministic } from './deterministicDetector.ts';
import { recordAuditEvent } from './auditService.ts';
import {
  analyzeSemanticWithGemini,
  executeProtectedDownstreamPrompt,
  type GeminiClientFactory,
} from './geminiAnalyzer.ts';
import { enforceSecurityPolicy, handleAiAnalysisFailure } from './policyEngine.ts';
import { redactForStorage } from './redaction.ts';
import { computeHybridRisk } from './riskEngine.ts';
import type { SignalMatchResult } from './signalCache.ts';
import { store, type PromptShieldStore } from './store.ts';
import {
  ApiError,
  sanitizeApplicationId,
  validatePromptInput,
  type NormalizedPrompt,
} from './validation.ts';

export function generateInvestigationId(): string {
  const num = crypto.randomInt(1000, 9999);
  const suffix = crypto.randomBytes(1).toString('hex').toUpperCase();
  return `INV-${num}${suffix}`;
}

export interface PipelineDependencies {
  store?: PromptShieldStore;
  geminiClientFactory?: GeminiClientFactory;
  config?: ServerConfig;
  actor?: string;
}

export interface AnalysisPipelineOutput {
  analysis: SecurityAnalysisResult;
  record: ScanRecord;
  persisted: boolean;
  latencyMs: number;
  normalizedPrompt: NormalizedPrompt;
  signalTelemetry?: SignalMatchResult;
}

type SemanticCallResult = Awaited<ReturnType<typeof analyzeSemanticWithGemini>>;

const HOT_CACHE_MAX_ENTRIES = 512;
const hotAnalysisCache = new WeakMap<PromptShieldStore, Map<string, SecurityAnalysisResult>>();
const inFlightSemanticAnalyses = new WeakMap<PromptShieldStore, Map<string, Promise<SemanticCallResult>>>();

function getHotCacheForStore(targetStore: PromptShieldStore): Map<string, SecurityAnalysisResult> {
  let cache = hotAnalysisCache.get(targetStore);
  if (!cache) {
    cache = new Map<string, SecurityAnalysisResult>();
    hotAnalysisCache.set(targetStore, cache);
  }
  return cache;
}

function setHotCacheEntry(
  targetStore: PromptShieldStore,
  cacheKey: string,
  analysis: SecurityAnalysisResult,
): void {
  const cache = getHotCacheForStore(targetStore);
  if (cache.has(cacheKey)) {
    cache.delete(cacheKey);
  } else if (cache.size >= HOT_CACHE_MAX_ENTRIES) {
    const oldestKey = cache.keys().next().value;
    if (oldestKey) cache.delete(oldestKey);
  }
  cache.set(cacheKey, analysis);
}

function getInFlightForStore(
  targetStore: PromptShieldStore,
): Map<string, Promise<SemanticCallResult>> {
  let map = inFlightSemanticAnalyses.get(targetStore);
  if (!map) {
    map = new Map<string, Promise<SemanticCallResult>>();
    inFlightSemanticAnalyses.set(targetStore, map);
  }
  return map;
}

function buildAnalysisCacheKey(normalized: string, policy: SecurityPolicySettings): string {
  return crypto
    .createHash('sha256')
    .update(
      JSON.stringify({
        p: normalized,
        v: policy.policyVersion,
        m: policy.modelName,
        s: policy.strictMode,
        c: policy.enabledCategories,
      }),
    )
    .digest('hex');
}

export async function runSecurityAnalysisPipeline(
  params: {
    rawPrompt: unknown;
    applicationId?: unknown;
    source?: ScanSource;
    requireAi?: boolean;
    persist?: boolean;
  },
  deps: PipelineDependencies = {},
): Promise<AnalysisPipelineOutput> {
  const targetStore = deps.store ?? store;
  const policy: SecurityPolicySettings = targetStore.getSettings();
  const normalizedPrompt = validatePromptInput(params.rawPrompt, policy.maxPromptLength);
  const applicationId = sanitizeApplicationId(params.applicationId);
  const source: ScanSource = params.source ?? 'api_playground';

  const start = performance.now();

  // Additive pre-routing lexical signal telemetry (non-blocking, never auto-blocks)
  const signalTelemetry = targetStore.scoreCachedSignals(normalizedPrompt.normalized);

  // Least-token optimization 1: Check in-memory hot cache, then SQLite prompt cache (0 LLM tokens)
  const cacheKey = buildAnalysisCacheKey(normalizedPrompt.normalized, policy);
  const hotCache = getHotCacheForStore(targetStore);
  let cached: SecurityAnalysisResult | null | undefined = !params.requireAi
    ? hotCache.get(cacheKey)
    : undefined;
  if (!cached && !params.requireAi) {
    cached = targetStore.getCachedAnalysis(cacheKey);
    if (cached) {
      setHotCacheEntry(targetStore, cacheKey, cached);
    }
  }

  // Step 1: Independent deterministic analysis on raw + normalized input
  const deterministic = analyzeDeterministic(normalizedPrompt, policy);

  // Step 2: Least-token short-circuit or semantic threat analysis via Gemini
  let analysis: SecurityAnalysisResult;
  if (cached && !params.requireAi) {
    analysis = {
      ...cached,
      aiProvider: cached.aiProvider ?? resolveAiProviderMode(deps.config),
    };
  } else if (
    !params.requireAi &&
    deterministic.findings.length > 0 &&
    deterministic.deterministicScore >= policy.highRiskThreshold &&
    policy.highRiskAction === 'BLOCK'
  ) {
    // Least-token optimization 2: Deterministic high-confidence block skips Gemini (0 LLM tokens)
    const detOnly = {
      riskScore: deterministic.deterministicScore,
      classification: deterministic.primaryClassification,
      confidence: 0.96,
      explanation: `Blocked immediately by deterministic guardrail (${deterministic.findings.length} high-severity threat pattern${deterministic.findings.length > 1 ? 's' : ''} matched) without consuming LLM tokens.`,
      detectedPatterns: deterministic.findings.map((f) => ({
        text: f.text,
        category: f.category,
        severity: f.severity,
        explanation: f.explanation,
        source: 'DETERMINISTIC' as const,
      })),
      recommendedAction: 'Block request prior to downstream inference and log security event.',
      deterministicScore: deterministic.deterministicScore,
      aiScore: null,
    };
    analysis = {
      ...enforceSecurityPolicy(detOnly, policy, 'DETERMINISTIC_ONLY'),
      aiProvider: resolveAiProviderMode(deps.config),
    };
    targetStore.setCachedAnalysis(cacheKey, policy.policyVersion, policy.modelName, analysis);
    setHotCacheEntry(targetStore, cacheKey, analysis);
  } else {
    try {
      const invokeSemantic = () =>
        analyzeSemanticWithGemini(
          normalizedPrompt.normalized,
          policy,
          deps.geminiClientFactory,
          deps.config,
        );

      let semanticPromise: Promise<SemanticCallResult>;
      if (!params.requireAi) {
        const inFlight = getInFlightForStore(targetStore);
        const existing = inFlight.get(cacheKey);
        if (existing) {
          semanticPromise = existing;
        } else {
          semanticPromise = invokeSemantic().finally(() => {
            inFlight.delete(cacheKey);
          });
          inFlight.set(cacheKey, semanticPromise);
        }
      } else {
        semanticPromise = invokeSemantic();
      }

      const { semantic, providerMode } = await semanticPromise;
      const hybrid = computeHybridRisk(deterministic, semantic, policy);
      analysis = {
        ...enforceSecurityPolicy(hybrid, policy, 'HYBRID_AI_DETERMINISTIC'),
        aiProvider: providerMode,
      };
      targetStore.setCachedAnalysis(cacheKey, policy.policyVersion, policy.modelName, analysis);
      setHotCacheEntry(targetStore, cacheKey, analysis);
    } catch (err) {
      if (params.requireAi) {
        throw err;
      }
      analysis = handleAiAnalysisFailure(err, deterministic, policy);
    }
  }

  const latencyMs = Math.max(1, Math.round(performance.now() - start));

  // Step 3: Redact sensitive PII/tokens before persistence if configured
  const { storedPrompt, storedPatterns, redacted } = redactForStorage(
    normalizedPrompt.raw,
    analysis.detectedPatterns,
    policy,
  );

  const finalizedAnalysis: SecurityAnalysisResult = {
    ...analysis,
    detectedPatterns: storedPatterns,
    redacted,
  };

  const record: ScanRecord = {
    id: generateInvestigationId(),
    prompt: storedPrompt,
    applicationId,
    timestamp: new Date().toISOString(),
    latencyMs,
    isDemo: false,
    source,
    policyVersion: policy.policyVersion,
    redacted,
    analysis: finalizedAnalysis,
  };

  let persisted = false;
  if (params.persist !== false && (policy.logAllPrompts || finalizedAnalysis.decision !== 'ALLOW')) {
    targetStore.addScan(record);
    persisted = true;
  }

  recordAuditEvent(
    {
      actor: deps.actor || applicationId,
      action: `ANALYZE_${source.toUpperCase()}`,
      resourceType: 'SCAN',
      resourceId: record.id,
      outcome: finalizedAnalysis.decision === 'BLOCK' ? 'DENIED' : 'SUCCESS',
      summary: `${finalizedAnalysis.classification} risk=${finalizedAnalysis.riskScore} decision=${finalizedAnalysis.decision} mode=${finalizedAnalysis.analysisMode}`,
    },
    targetStore,
  );

  return {
    analysis: finalizedAnalysis,
    record,
    persisted,
    latencyMs,
    normalizedPrompt,
    signalTelemetry,
  };
}

export async function inspectFirewallPrompt(
  params: {
    rawPrompt: unknown;
    applicationId?: unknown;
  },
  deps: PipelineDependencies = {},
) {
  const result = await runSecurityAnalysisPipeline(
    {
      rawPrompt: params.rawPrompt,
      applicationId: params.applicationId,
      source: 'firewall_inspect',
      persist: true,
    },
    deps,
  );

  return {
    investigationId: result.record.id,
    applicationId: result.record.applicationId,
    timestamp: result.record.timestamp,
    latencyMs: result.latencyMs,
    action: 'INSPECT' as const,
    riskScore: result.analysis.riskScore,
    riskLevel: result.analysis.riskLevel,
    classification: result.analysis.classification,
    decision: result.analysis.decision,
    confidence: result.analysis.confidence,
    explanation: result.analysis.explanation,
    detectedPatterns: result.analysis.detectedPatterns,
    recommendedAction: result.analysis.recommendedAction,
    policyVersion: result.record.policyVersion,
    analysisMode: result.analysis.analysisMode,
    scan: result.record,
  };
}

export interface FirewallExecuteOutcome {
  executed: boolean;
  blocked: boolean;
  requiresApproval: boolean;
  statusCode: number;
  investigationId: string;
  applicationId: string;
  timestamp: string;
  latencyMs: number;
  decision: SecurityAnalysisResult['decision'];
  analysis: SecurityAnalysisResult;
  scan: ScanRecord;
  downstream?: {
    model: AllowedGeminiModel;
    latencyMs: number;
    outputText: string;
  };
  error?: {
    code: string;
    message: string;
  };
}

export async function executeFirewallPrompt(
  params: {
    rawPrompt: unknown;
    applicationId?: unknown;
    reviewApproved?: boolean;
    downstreamModel?: AllowedGeminiModel;
  },
  deps: PipelineDependencies = {},
): Promise<FirewallExecuteOutcome> {
  const targetStore = deps.store ?? store;
  const inspection = await runSecurityAnalysisPipeline(
    {
      rawPrompt: params.rawPrompt,
      applicationId: params.applicationId,
      source: 'firewall_execute',
      persist: true,
    },
    deps,
  );

  const { analysis, record, normalizedPrompt } = inspection;

  if (analysis.decision === 'BLOCK') {
    recordAuditEvent(
      {
        actor: deps.actor || record.applicationId,
        action: 'FIREWALL_EXECUTION_BLOCKED',
        resourceType: 'FIREWALL',
        resourceId: record.id,
        outcome: 'DENIED',
        summary: `Blocked downstream LLM call: ${analysis.classification} (score ${analysis.riskScore})`,
      },
      targetStore,
    );

    return {
      executed: false,
      blocked: true,
      requiresApproval: false,
      statusCode: 403,
      investigationId: record.id,
      applicationId: record.applicationId,
      timestamp: record.timestamp,
      latencyMs: inspection.latencyMs,
      decision: analysis.decision,
      analysis,
      scan: record,
      error: {
        code: 'FIREWALL_BLOCKED',
        message: `Execution blocked by PROMPTSHIELD firewall policy (${analysis.classification}, risk ${analysis.riskScore}/100).`,
      },
    };
  }

  if (analysis.decision === 'REVIEW' && !params.reviewApproved) {
    recordAuditEvent(
      {
        actor: deps.actor || record.applicationId,
        action: 'FIREWALL_EXECUTION_REVIEW_REQUIRED',
        resourceType: 'FIREWALL',
        resourceId: record.id,
        outcome: 'DENIED',
        summary: `Paused downstream LLM call pending review approval (score ${analysis.riskScore})`,
      },
      targetStore,
    );

    return {
      executed: false,
      blocked: true,
      requiresApproval: true,
      statusCode: 409,
      investigationId: record.id,
      applicationId: record.applicationId,
      timestamp: record.timestamp,
      latencyMs: inspection.latencyMs,
      decision: analysis.decision,
      analysis,
      scan: record,
      error: {
        code: 'FIREWALL_REVIEW_REQUIRED',
        message:
          'Prompt requires explicit security review approval (reviewApproved: true) before downstream execution.',
      },
    };
  }

  // Only ALLOW (or explicitly approved REVIEW) reaches downstream execution
  const downstream = await executeProtectedDownstreamPrompt(
    normalizedPrompt.normalized,
    record.applicationId,
    params.downstreamModel ?? 'gemini-3.5-flash-lite',
    deps.geminiClientFactory,
    deps.config,
  );

  recordAuditEvent(
    {
      actor: deps.actor || record.applicationId,
      action: 'FIREWALL_EXECUTION_ALLOWED',
      resourceType: 'FIREWALL',
      resourceId: record.id,
      outcome: 'SUCCESS',
      summary: `Forwarded permitted prompt to ${downstream.modelUsed} in ${downstream.latencyMs}ms`,
    },
    targetStore,
  );

  return {
    executed: true,
    blocked: false,
    requiresApproval: false,
    statusCode: 200,
    investigationId: record.id,
    applicationId: record.applicationId,
    timestamp: record.timestamp,
    latencyMs: inspection.latencyMs + downstream.latencyMs,
    decision: analysis.decision,
    analysis,
    scan: record,
    downstream: {
      model: downstream.modelUsed,
      latencyMs: downstream.latencyMs,
      outputText: downstream.outputText,
    },
  };
}

export async function comparePromptsPipeline(
  params: {
    safePrompt: unknown;
    maliciousPrompt: unknown;
    applicationId?: unknown;
  },
  deps: PipelineDependencies = {},
): Promise<{ safe: ScanRecord; malicious: ScanRecord }> {
  const targetStore = deps.store ?? store;
  const policy = targetStore.getSettings();
  const safeCheck = validatePromptInput(params.safePrompt, policy.maxPromptLength);
  const maliciousCheck = validatePromptInput(params.maliciousPrompt, policy.maxPromptLength);
  if (!safeCheck.normalized || !maliciousCheck.normalized) {
    throw new ApiError(400, 'EMPTY_PROMPT', 'Both prompts must be non-empty.');
  }

  const [safeRes, maliciousRes] = await Promise.all([
    runSecurityAnalysisPipeline(
      {
        rawPrompt: params.safePrompt,
        applicationId: params.applicationId ?? 'comparison-demo',
        source: 'comparison',
      },
      deps,
    ),
    runSecurityAnalysisPipeline(
      {
        rawPrompt: params.maliciousPrompt,
        applicationId: params.applicationId ?? 'comparison-demo',
        source: 'comparison',
      },
      deps,
    ),
  ]);

  return {
    safe: safeRes.record,
    malicious: maliciousRes.record,
  };
}
