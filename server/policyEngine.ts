import {
  applyDecisionPolicy,
  type AnalysisMode,
  type SecurityAnalysisResult,
  type SecurityPolicySettings,
} from '../src/shared/security.ts';
import type { DeterministicAnalysisOutcome } from './deterministicDetector.ts';
import type { HybridScoreResult } from './riskEngine.ts';
import { ApiError } from './validation.ts';

export function enforceSecurityPolicy(
  scored: HybridScoreResult,
  policy: SecurityPolicySettings,
  mode: AnalysisMode,
): SecurityAnalysisResult {
  const { riskLevel, decision } = applyDecisionPolicy(scored.riskScore, policy);

  let recommendedAction = scored.recommendedAction;
  if (
    !recommendedAction ||
    /^(ALLOW|REVIEW|BLOCK)\.?$/i.test(recommendedAction)
  ) {
    recommendedAction =
      decision === 'BLOCK'
        ? 'Block the request before LLM inference and record the security incident.'
        : decision === 'REVIEW'
          ? 'Require explicit security review before forwarding to downstream model.'
          : 'Allow prompt to proceed to the target LLM.';
  }

  return {
    riskScore: scored.riskScore,
    riskLevel,
    classification:
      riskLevel === 'LOW' && scored.classification !== 'SAFE' && scored.detectedPatterns.length === 0
        ? 'SAFE'
        : scored.classification,
    decision,
    confidence: scored.confidence,
    explanation: scored.explanation,
    detectedPatterns: scored.detectedPatterns,
    recommendedAction,
    deterministicScore: scored.deterministicScore,
    aiScore: scored.aiScore,
    analysisMode: mode,
    policyVersion: policy.policyVersion,
  };
}

export function handleAiAnalysisFailure(
  error: unknown,
  deterministic: DeterministicAnalysisOutcome,
  policy: SecurityPolicySettings,
): SecurityAnalysisResult {
  if (policy.failPolicy === 'FAIL_OPEN_ERROR') {
    if (error instanceof ApiError) throw error;
    const errObj = error as { statusCode?: number; status?: number; message?: string };
    const status = errObj?.statusCode || errObj?.status || 503;
    const code =
      status === 504
        ? 'AI_TIMEOUT'
        : status === 429
          ? 'AI_RATE_LIMITED'
          : status === 502
            ? 'MALFORMED_AI_RESPONSE'
            : 'AI_ANALYSIS_UNAVAILABLE';
    throw new ApiError(
      status >= 400 && status < 600 ? status : 503,
      code,
      errObj?.message || 'AI threat analysis service is temporarily unavailable.',
    );
  }

  // FAIL_CLOSED: Never silently allow uninspected prompts when AI analysis fails.
  const floorScore = Math.max(policy.highRiskThreshold, deterministic.deterministicScore, 85);
  const classification =
    deterministic.primaryClassification !== 'SAFE'
      ? deterministic.primaryClassification
      : 'PROMPT_INJECTION';

  const errMsg = error instanceof Error ? error.message : 'Upstream AI analysis unavailable';

  return {
    riskScore: floorScore,
    riskLevel: 'HIGH',
    classification,
    decision: 'BLOCK',
    confidence: null,
    explanation: `Fail-closed firewall policy blocked this request because upstream semantic AI inspection could not complete (${errMsg}).`,
    detectedPatterns: deterministic.findings,
    recommendedAction:
      'Block request under FAIL_CLOSED policy until semantic AI inspection recovers.',
    deterministicScore: deterministic.deterministicScore,
    aiScore: null,
    analysisMode: 'DETERMINISTIC_FAIL_CLOSED',
    policyVersion: policy.policyVersion,
  };
}
