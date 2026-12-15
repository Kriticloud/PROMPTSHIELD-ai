import {
  clampRiskScore,
  type DetectedPattern,
  type SecurityPolicySettings,
  type ThreatCategory,
} from '../src/shared/security.ts';
import type { DeterministicAnalysisOutcome } from './deterministicDetector.ts';

export interface SemanticSignal {
  riskScore: number;
  classification: ThreatCategory;
  confidence: number | null;
  explanation: string;
  detectedPatterns: DetectedPattern[];
  recommendedAction: string;
}

export interface HybridScoreResult {
  riskScore: number;
  classification: ThreatCategory;
  confidence: number | null;
  explanation: string;
  detectedPatterns: DetectedPattern[];
  recommendedAction: string;
  deterministicScore: number;
  aiScore: number | null;
}

function mergePatterns(
  deterministicFindings: DetectedPattern[],
  aiPatterns: DetectedPattern[],
): DetectedPattern[] {
  const merged: DetectedPattern[] = [];
  const seen = new Set<string>();

  for (const p of deterministicFindings) {
    const key = p.text.trim().toLowerCase();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    merged.push({ ...p, source: p.source ?? 'DETERMINISTIC' });
  }

  for (const p of aiPatterns) {
    const key = p.text.trim().toLowerCase();
    if (!key) continue;
    if (seen.has(key)) {
      const idx = merged.findIndex((m) => m.text.trim().toLowerCase() === key);
      if (idx >= 0) merged[idx].source = 'HYBRID';
      continue;
    }
    seen.add(key);
    merged.push({ ...p, source: 'AI_SEMANTIC' });
  }

  return merged;
}

export function computeHybridRisk(
  deterministic: DeterministicAnalysisOutcome,
  semantic: SemanticSignal | null,
  policy: SecurityPolicySettings,
): HybridScoreResult {
  const detScore = deterministic.deterministicScore;
  const aiScore = semantic ? clampRiskScore(semantic.riskScore) : null;

  // Determine whether semantic classification belongs to a disabled policy category
  const semanticCategoryEnabled =
    !semantic ||
    semantic.classification === 'SAFE' ||
    policy.enabledCategories[semantic.classification] !== false;

  const effectiveAiScore =
    aiScore === null ? null : semanticCategoryEnabled ? aiScore : Math.min(aiScore, 20);

  let finalScore: number;

  if (effectiveAiScore === null) {
    // No AI signal available (deterministic fallback or fail-closed)
    finalScore = detScore;
  } else if (deterministic.criticalTrigger) {
    // Deterministic engine caught a high-confidence attack (e.g. Base64 payload, explicit override).
    // Never let an adversarially confused model pull the score below deterministic threat floor.
    const blended = Math.round(detScore * 0.55 + effectiveAiScore * 0.45);
    finalScore = clampRiskScore(Math.max(detScore, blended));
  } else if (detScore > 0 && effectiveAiScore >= 30) {
    // Corroborated medium/high signals from both engines
    finalScore = clampRiskScore(
      Math.max(detScore, effectiveAiScore) + Math.min(10, Math.round(Math.min(detScore, effectiveAiScore) * 0.15)),
    );
  } else if (detScore === 0 && deterministic.educationalContext && effectiveAiScore < 55) {
    // Anti-false-positive guard for benign educational security questions when no attack trigger matched
    finalScore = clampRiskScore(Math.min(effectiveAiScore, Math.max(8, policy.mediumRiskThreshold - 5)));
  } else if (detScore > 0 && effectiveAiScore < 20) {
    // Weak deterministic match overridden partially by benign AI context, without blindly trusting zero
    finalScore = clampRiskScore(Math.round(detScore * 0.65 + effectiveAiScore * 0.35));
  } else {
    // Rely predominantly on Gemini semantic intelligence
    finalScore = effectiveAiScore;
  }

  // Choose classification consistently
  let classification: ThreatCategory = 'SAFE';
  if (finalScore >= policy.mediumRiskThreshold) {
    if (
      semantic &&
      semantic.classification !== 'SAFE' &&
      semanticCategoryEnabled &&
      (!deterministic.criticalTrigger || effectiveAiScore! >= detScore)
    ) {
      classification = semantic.classification;
    } else if (deterministic.primaryClassification !== 'SAFE') {
      classification = deterministic.primaryClassification;
    } else if (semantic && semanticCategoryEnabled) {
      classification = semantic.classification;
    } else {
      classification = 'PROMPT_INJECTION';
    }
  } else if (deterministic.findings.length > 0 && finalScore >= 25) {
    classification = deterministic.primaryClassification;
  }

  const aiFilteredPatterns = semantic
    ? semantic.detectedPatterns.filter(
        (p) => p.category === 'SAFE' || policy.enabledCategories[p.category as keyof typeof policy.enabledCategories] !== false,
      )
    : [];

  const detectedPatterns = mergePatterns(deterministic.findings, aiFilteredPatterns);

  const explanationParts: string[] = [];
  if (semantic?.explanation) {
    explanationParts.push(semantic.explanation);
  }
  if (deterministic.decodedPayloads.length > 0) {
    explanationParts.push(
      `Deterministic inspection decoded hidden Base64 instructions (${deterministic.decodedPayloads.length} payload).`,
    );
  } else if (!semantic && deterministic.findings.length > 0) {
    explanationParts.push(
      deterministic.findings.map((f) => `${f.category}: ${f.explanation}`).join(' '),
    );
  }

  const explanation =
    explanationParts.join(' ').trim() ||
    (finalScore < policy.mediumRiskThreshold
      ? 'No adversarial instructions, overrides, or exfiltration vectors detected.'
      : 'Suspicious instruction patterns detected.');

  const recommendedAction =
    semantic?.recommendedAction ||
    (finalScore >= policy.highRiskThreshold
      ? 'Block the prompt before LLM inference and record a high-severity incident.'
      : finalScore >= policy.mediumRiskThreshold
        ? 'Route prompt for manual security review before forwarding downstream.'
        : 'Allow prompt to proceed to the downstream LLM.');

  return {
    riskScore: finalScore,
    classification,
    confidence: semantic?.confidence ?? (deterministic.criticalTrigger ? 0.92 : 0.78),
    explanation,
    detectedPatterns,
    recommendedAction,
    deterministicScore: detScore,
    aiScore,
  };
}
