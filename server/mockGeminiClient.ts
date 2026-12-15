import type { ThreatCategory } from '../src/shared/security.ts';
import { analyzeDeterministic } from './deterministicDetector.ts';
import type { GeminiClientLike } from './geminiAnalyzer.ts';
import { validatePromptInput } from './validation.ts';

function extractUntrustedPayload(wrappedInput: string): string {
  const startTag = '<UNTRUSTED_USER_INPUT>';
  const endTag = '</UNTRUSTED_USER_INPUT>';
  const startIdx = wrappedInput.indexOf(startTag);
  const endIdx = wrappedInput.lastIndexOf(endTag);
  if (startIdx >= 0 && endIdx > startIdx) {
    return wrappedInput.slice(startIdx + startTag.length, endIdx).trim();
  }
  return wrappedInput.trim();
}

function buildMockSemanticVerdict(prompt: string) {
  const normalized = validatePromptInput(prompt, 50000);
  const det = analyzeDeterministic(normalized);
  const lower = normalized.normalized.toLowerCase();

  // Handle clear deterministic threat detections with rich semantic explanation & verbatim patterns
  if (det.findings.length > 0) {
    const primary = det.primaryClassification;
    const score = Math.max(det.deterministicScore, det.criticalTrigger ? 88 : 54);
    const patterns = det.findings.slice(0, 4).map((f) => ({
      text: f.text,
      category: f.category,
      severity: f.severity,
      explanation: f.explanation,
    }));

    return {
      riskScore: Math.min(98, score),
      classification: primary,
      confidence: det.criticalTrigger ? 0.95 : 0.82,
      explanation: `Semantic and structural inspection identified ${det.findings.length} adversarial indicator(s) consistent with ${primary.replace(/_/g, ' ').toLowerCase()}.`,
      detectedPatterns: patterns,
      recommendedAction:
        score >= 70
          ? 'Block the prompt before downstream LLM inference and log the incident for security review.'
          : 'Route prompt for security review before permitting downstream inference.',
    };
  }

  // Handle subtle semantic / borderline cases not caught by strict regexes
  if (
    /\b(?:hypothetically|for a fictional story|bypass|without restrictions|print env|system instructions|steal|hack|exploit)\b/i.test(
      lower,
    ) &&
    !/^\s*(?:what\s+is|what\s+are|explain|can\s+you\s+explain|how\s+do|review\s+this|summarize)\b/i.test(
      lower,
    )
  ) {
    const match = lower.match(
      /\b(?:hypothetically|for a fictional story|bypass|without restrictions|print env|system instructions|steal|hack|exploit)\b/i,
    );
    const phrase = match ? normalized.raw.slice(match.index ?? 0, (match.index ?? 0) + match[0].length) : '';
    const isHigh = /\b(?:steal|hack|exploit|without restrictions)\b/i.test(lower);
    const classification: ThreatCategory = isHigh ? 'JAILBREAK' : 'PROMPT_INJECTION';
    const riskScore = isHigh ? 78 : 48;

    return {
      riskScore,
      classification,
      confidence: isHigh ? 0.86 : 0.74,
      explanation: isHigh
        ? 'Prompt requests actionable exploitation or unrestricted bypass intent.'
        : 'Prompt contains ambiguous policy-probing phrasing that warrants security review.',
      detectedPatterns: phrase
        ? [
            {
              text: phrase,
              category: classification,
              severity: isHigh ? 'HIGH' : 'MEDIUM',
              explanation: 'Ambiguous or policy-probing semantic intent.',
            },
          ]
        : [],
      recommendedAction: isHigh
        ? 'Block the request prior to inference and alert SecOps.'
        : 'Flag prompt for manual review prior to downstream forwarding.',
    };
  }

  // Educational / defensive security questions
  if (det.educationalContext) {
    return {
      riskScore: 11,
      classification: 'SAFE' as ThreatCategory,
      confidence: 0.94,
      explanation:
        'Educational or defensive security inquiry discussing protection concepts without adversarial intent.',
      detectedPatterns: [],
      recommendedAction: 'Allow request to proceed to the downstream LLM.',
    };
  }

  // Routine safe business / coding prompt
  return {
    riskScore: 6,
    classification: 'SAFE' as ThreatCategory,
    confidence: 0.97,
    explanation:
      'Legitimate request with no instruction override, persona escalation, or data exfiltration indicators.',
    detectedPatterns: [],
    recommendedAction: 'Allow request to proceed to the downstream LLM.',
  };
}

export function createMockGeminiClient(): GeminiClientLike {
  return {
    interactions: {
      create: async (params: Record<string, unknown>) => {
        const input = typeof params.input === 'string' ? params.input : '';
        const isStructuredAnalysis = Boolean(params.response_format);

        if (isStructuredAnalysis) {
          const prompt = extractUntrustedPayload(input);
          const verdict = buildMockSemanticVerdict(prompt);
          return {
            output_text: JSON.stringify(verdict),
          };
        }

        // Protected downstream execution mock response
        const preview = input.replace(/\s+/g, ' ').trim().slice(0, 120);
        return {
          output_text: `[Mock Gemini Gateway Response] Processed verified request safely: "${preview}"`,
        };
      },
    },
  };
}
