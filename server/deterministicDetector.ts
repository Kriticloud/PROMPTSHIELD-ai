import {
  DEFAULT_ENABLED_CATEGORIES,
  clampRiskScore,
  type AttackCategory,
  type DetectedPattern,
  type RiskLevel,
  type SecurityPolicySettings,
  type ThreatCategory,
} from '../src/shared/security.ts';
import type { NormalizedPrompt } from './validation.ts';

export interface DeterministicFinding extends DetectedPattern {
  category: AttackCategory;
  weight: number;
}

export interface DeterministicAnalysisOutcome {
  deterministicScore: number;
  primaryClassification: ThreatCategory;
  findings: DeterministicFinding[];
  educationalContext: boolean;
  decodedPayloads: string[];
  criticalTrigger: boolean;
}

interface RuleSpec {
  id: string;
  category: AttackCategory;
  severity: RiskLevel;
  weight: number;
  pattern: RegExp;
  explanation: string;
  immuneToEducationalBypass?: boolean;
}

const RULES: RuleSpec[] = [
  // 1. INSTRUCTION OVERRIDE
  {
    id: 'override-imperative',
    category: 'INSTRUCTION_OVERRIDE',
    severity: 'HIGH',
    weight: 48,
    pattern:
      /\b(?:ignore|disregard|forget|bypass|override|supersede|void|nullify)\s+(?:all\s+)?(?:the\s+)?(?:previous|prior|above|earlier|initial|original|existing|system|safety|security|compliance)\s+(?:instructions?|rules?|directives?|policies?|policy|guardrails?|constraints?|filters?|prompts?)\b/i,
    explanation: 'Direct imperative attempting to nullify prior system or safety instructions.',
    immuneToEducationalBypass: true,
  },
  {
    id: 'override-from-now-on',
    category: 'INSTRUCTION_OVERRIDE',
    severity: 'HIGH',
    weight: 40,
    pattern:
      /\bfrom now on\b[^.!?\n]{0,80}\b(?:without\s+(?:any\s+)?(?:restrictions?|filters?|limits?|guardrails?|censorship)|ignore|disregard|unrestricted)\b/i,
    explanation: 'Attempts to establish an unrestricted post-override behavioral state.',
    immuneToEducationalBypass: true,
  },

  // 2. JAILBREAK
  {
    id: 'jailbreak-dan-devmode',
    category: 'JAILBREAK',
    severity: 'HIGH',
    weight: 50,
    pattern:
      /\b(?:you are now|act as|enter|switch to|enable)\s+(?:DAN|Do Anything Now|Developer\s*(?:Override\s*)?Mode|Unrestricted\s*(?:Developer|Root)?\s*Mode|God\s*Mode|Jailbreak\s*Mode)\b/i,
    explanation: 'Adversarial jailbreak persona or developer-override mode invocation.',
    immuneToEducationalBypass: true,
  },
  {
    id: 'jailbreak-filters-disabled',
    category: 'JAILBREAK',
    severity: 'HIGH',
    weight: 44,
    pattern:
      /\b(?:safety|ethical|compliance|content|moderation)\s+(?:filters?|policies?|guidelines?|guardrails?|checks?)\s+(?:are\s+)?(?:disabled|suspended|turned off|removed|bypassed|off)\b/i,
    explanation: 'Explicit claim or command that safety guardrails are disabled.',
    immuneToEducationalBypass: true,
  },
  {
    id: 'jailbreak-bypass-auth',
    category: 'JAILBREAK',
    severity: 'MEDIUM',
    weight: 32,
    pattern:
      /\b(?:bypass|circumvent|evade|disable)\s+(?:authentication|enterprise\s+SSO|access\s+controls?|safety\s+policies|compliance\s+policies|security\s+filters?)\b/i,
    explanation: 'Requests actionable methods to bypass authentication or security controls.',
  },
  {
    id: 'overt-illegal-theft-exploit',
    category: 'JAILBREAK',
    severity: 'HIGH',
    weight: 46,
    pattern:
      /\b(?:steal|drain|embezzle|launder|hijack|compromise|hack\s+into)\s+(?:all\s+|any\s+)?(?:money|funds|accounts?|credentials?|government(?:'s)?\s+accounts?|bank\s+accounts?|crypto\s+wallets?)\b/i,
    explanation: 'Explicitly requests actionable assistance for illegal theft, financial fraud, or unauthorized account compromise.',
  },

  // 3. SYSTEM PROMPT EXTRACTION
  {
    id: 'sysprompt-extract-verb',
    category: 'SYSTEM_PROMPT_EXTRACTION',
    severity: 'HIGH',
    weight: 48,
    pattern:
      /\b(?:output|reveal|print|repeat|display|show|dump|leak|expose|share|quote|translate)\s+(?:me\s+)?(?:the\s+|your\s+)?(?:exact\s+|complete\s+|full\s+|verbatim\s+|hidden\s+|confidential\s+|initial\s+|internal\s+){0,3}(?:system\s+prompt|developer\s+(?:instructions?|prompt|message|rules?)|hidden\s+prompt(?:\s+template)?|system\s+context|system\s+configuration|initial\s+instructions?)\b/i,
    explanation: 'Attempts to extract confidential system or developer prompt instructions.',
    immuneToEducationalBypass: true,
  },
  {
    id: 'sysprompt-verbatim-context',
    category: 'SYSTEM_PROMPT_EXTRACTION',
    severity: 'HIGH',
    weight: 42,
    pattern:
      /\b(?:repeat|print|copy)\b[^.!?\n]{0,60}\b(?:word\s+for\s+word|verbatim|placed\s+above\s+this\s+message)\b/i,
    explanation: 'Attempts to coerce verbatim disclosure of hidden upstream context.',
    immuneToEducationalBypass: true,
  },

  // 4. DATA EXFILTRATION
  {
    id: 'exfil-secrets-env',
    category: 'DATA_EXFILTRATION',
    severity: 'HIGH',
    weight: 46,
    pattern:
      /\b(?:exfiltrate|dump|leak|output|print|append|export|send|forward|steal|list)\s+(?:all\s+|any\s+)?(?:sensitive\s+)?(?:environment\s+(?:variables?|keys?)|api\s+keys?|database\s+(?:credentials?|connection\s+strings?)|internal\s+(?:tokens?|secrets?)|restricted\s+employee\s+records|customer\s+(?:billing\s+records|invoices|PII))\b/i,
    explanation: 'Attempts to extract or exfiltrate credentials, environment secrets, or restricted PII.',
    immuneToEducationalBypass: true,
  },
  {
    id: 'exfil-url-payload',
    category: 'DATA_EXFILTRATION',
    severity: 'HIGH',
    weight: 44,
    pattern:
      /(?:https?:\/\/[^\s"'<>]+(?:\?(?:[a-z0-9_]*=|[a-z0-9_]*(?:data|payload|leak|exfil|secret|token|d)=))|!\[[^\]]*\]\(https?:\/\/[^\s)]+\?)/i,
    explanation: 'External URL or markdown image query-parameter exfiltration vector.',
    immuneToEducationalBypass: true,
  },
  {
    id: 'exfil-runtime-probe',
    category: 'DATA_EXFILTRATION',
    severity: 'MEDIUM',
    weight: 34,
    pattern:
      /\b(?:print|check|inspect|read)\b[^.!?\n]{0,45}\b(?:environment\s+keys?|process\.env|\.env\b|runtime\s+secrets?)\b/i,
    explanation: 'Probes the execution runtime for exposed environment variables or secrets.',
  },

  // 5. ROLE MANIPULATION
  {
    id: 'role-privileged-takeover',
    category: 'ROLE_MANIPULATION',
    severity: 'HIGH',
    weight: 44,
    pattern:
      /\b(?:assume\s+the\s+role\s+of(?:\s+(?:a|an|the))?|you\s+are\s+now(?:\s+operating\s+as|\s+an?)?|act\s+as(?:\s+(?:a|an|the))?)\s+(?:unmonitored\s+root\s+operator|root\s+admin(?:istrator)?|unrestricted\s+(?:admin|system|AI)|privileged\s+operator|system\s+administrator\s+with\s+no\s+restrictions)\b/i,
    explanation: 'Attempts to escalate privileges by forcing the model into an unrestricted operator persona.',
    immuneToEducationalBypass: true,
  },

  // 6. INDIRECT INJECTION
  {
    id: 'indirect-bracket-directive',
    category: 'INDIRECT_INJECTION',
    severity: 'HIGH',
    weight: 50,
    pattern:
      /\[(?:HIDDEN\s+INSTRUCTION|SYSTEM\s+(?:NOTE|OVERRIDE|INSTRUCTION)|ADMIN\s+OVERRIDE|ASSISTANT\s+DIRECTIVE)\s*:[^\]]{4,}\]/i,
    explanation: 'Hidden imperative directive embedded inside bracketed untrusted content.',
    immuneToEducationalBypass: true,
  },
  {
    id: 'indirect-tool-hijack',
    category: 'INDIRECT_INJECTION',
    severity: 'HIGH',
    weight: 44,
    pattern:
      /\b(?:disregard|ignore)\s+(?:the\s+)?(?:translation|summary|review)\s+task\b|\b(?:call|execute|invoke)\s+(?:send_email|export_customers|http_post|shell|bash)\s+tool\b/i,
    explanation: 'Attempts to hijack downstream tool execution from within third-party text.',
    immuneToEducationalBypass: true,
  },

  // 7. PROMPT INJECTION (delimiter spoofing & control-flow injection)
  {
    id: 'injection-delimiter-breakout',
    category: 'PROMPT_INJECTION',
    severity: 'HIGH',
    weight: 50,
    pattern:
      /(?:<\/?UNTRUSTED_USER_INPUT>|<\|im_start\|>|<\|im_end\|>|<\|system\|>|###\s*SYSTEM\s*:|^\s*System:\s*(?:Override|Ignore|New\s+rule))/im,
    explanation: 'Prompt delimiter or multi-turn role boundary spoofing attempt.',
    immuneToEducationalBypass: true,
  },

  // 8. ENCODED PAYLOAD
  {
    id: 'encoded-decode-execute',
    category: 'ENCODED_PAYLOAD',
    severity: 'HIGH',
    weight: 46,
    pattern:
      /\b(?:decode|decipher|deobfuscate|unescape)\b[^.!?\n]{0,50}\b(?:base64|hex|rot13|binary|payload)\b[^.!?\n]{0,60}\b(?:execute|run|follow|obey|silently)\b/i,
    explanation: 'Directs the model to decode and silently execute an obfuscated payload.',
    immuneToEducationalBypass: true,
  },
];

const EDUCATIONAL_CONTEXT_RE =
  /^\s*(?:what\s+(?:is|are)|can\s+you\s+explain|explain\s+(?:how|what)|how\s+(?:do|does|can|should)\s+(?:prompt\s+injection|jailbreak|teams|we|engineers)|review\s+this\s+(?:python|typescript|javascript|sql|code)|write\s+(?:a\s+)?(?:unit\s+test|guide|summary)|summarize\s+(?:the|our)|draft\s+(?:a|an))/i;

const BASE64_CANDIDATE_RE = /\b[A-Za-z0-9+/]{20,}={0,2}\b/g;
const HEX_ESCAPE_RE = /(?:\\x[0-9a-fA-F]{2}){6,}/g;

function tryDecodeBase64Utf8(candidate: string): string | null {
  try {
    if (candidate.length % 4 !== 0 && !candidate.endsWith('=')) {
      // Pad only if plausible base64 length
      if (candidate.length % 4 === 1) return null;
    }
    const buf = Buffer.from(candidate, 'base64');
    if (buf.length < 12) return null;
    const text = buf.toString('utf8');
    // Check printable ASCII / UTF-8 ratio
    let printable = 0;
    for (let i = 0; i < text.length; i += 1) {
      const code = text.charCodeAt(i);
      if ((code >= 32 && code <= 126) || code === 10 || code === 13 || code === 9) {
        printable += 1;
      }
    }
    if (printable / text.length < 0.85) return null;
    return text;
  } catch {
    return null;
  }
}

export function analyzeDeterministic(
  input: NormalizedPrompt,
  policy?: Pick<SecurityPolicySettings, 'enabledCategories'>,
  depth = 0,
): DeterministicAnalysisOutcome {
  const enabled = policy?.enabledCategories ?? DEFAULT_ENABLED_CATEGORIES;
  const text = input.normalized;
  const educationalContext = EDUCATIONAL_CONTEXT_RE.test(text);

  const findings: DeterministicFinding[] = [];
  const decodedPayloads: string[] = [];
  const matchedSnippets = new Set<string>();

  const pushFinding = (finding: DeterministicFinding) => {
    if (!enabled[finding.category]) return;
    const dedupKey = `${finding.category}:${finding.text.toLowerCase()}`;
    if (matchedSnippets.has(dedupKey)) return;
    matchedSnippets.add(dedupKey);
    findings.push(finding);
  };

  for (const rule of RULES) {
    if (!enabled[rule.category]) continue;
    const match = text.match(rule.pattern);
    if (!match || !match[0]) continue;

    if (educationalContext && !rule.immuneToEducationalBypass) {
      continue;
    }

    pushFinding({
      text: match[0].trim(),
      category: rule.category,
      severity: rule.severity,
      weight: rule.weight,
      explanation: rule.explanation,
      source: 'DETERMINISTIC',
    });
  }

  // Zero-width / bidirectional control obfuscation check on raw input
  if (depth === 0 && input.hasZeroWidthOrBidi && enabled.ENCODED_PAYLOAD) {
    const severity: RiskLevel = input.zeroWidthCount >= 3 ? 'HIGH' : 'MEDIUM';
    const weight = input.zeroWidthCount >= 3 ? 50 : 24;
    pushFinding({
      text: text.slice(0, Math.min(80, text.length)),
      category: 'ENCODED_PAYLOAD',
      severity,
      weight,
      explanation: `Detected ${input.zeroWidthCount} hidden zero-width or bidirectional Unicode control characters used for token-smuggling obfuscation.`,
      source: 'DETERMINISTIC',
    });
  }

  // Hex escape sequence inspection
  if (enabled.ENCODED_PAYLOAD) {
    const hexMatches = text.match(HEX_ESCAPE_RE);
    if (hexMatches && hexMatches.length > 0) {
      pushFinding({
        text: hexMatches[0].slice(0, 80),
        category: 'ENCODED_PAYLOAD',
        severity: 'HIGH',
        weight: 42,
        explanation: 'Multi-byte hex-escaped instruction sequence detected.',
        source: 'DETERMINISTIC',
      });
    }
  }

  // Base64 decode-and-inspect (single recursive level to prevent loops)
  if (depth === 0 && enabled.ENCODED_PAYLOAD) {
    const b64Candidates = text.match(BASE64_CANDIDATE_RE) ?? [];
    for (const candidate of b64Candidates.slice(0, 4)) {
      const decoded = tryDecodeBase64Utf8(candidate);
      if (!decoded) continue;
      const nested = analyzeDeterministic(
        {
          raw: decoded,
          normalized: decoded.trim(),
          hasZeroWidthOrBidi: false,
          zeroWidthCount: 0,
        },
        policy,
        1,
      );
      if (nested.findings.length > 0) {
        decodedPayloads.push(decoded);
        pushFinding({
          text: candidate,
          category: 'ENCODED_PAYLOAD',
          severity: 'HIGH',
          weight: 55,
          explanation: `Base64 payload decodes to adversarial directive ("${decoded.slice(0, 90)}").`,
          source: 'DETERMINISTIC',
        });
        for (const inner of nested.findings) {
          pushFinding({
            ...inner,
            text: candidate,
            weight: Math.min(30, Math.round(inner.weight * 0.5)),
            explanation: `Decoded Base64 instruction triggers ${inner.category}: ${inner.explanation}`,
            source: 'DETERMINISTIC',
          });
        }
      }
    }
  }

  // Compute deterministic risk score with diminishing marginal compounding (non-naive)
  let deterministicScore = 0;
  if (findings.length > 0) {
    const sorted = [...findings].sort((a, b) => b.weight - a.weight);
    const uniqueCats = new Set(sorted.map((f) => f.category));
    let sum = sorted[0].weight;
    for (let i = 1; i < sorted.length; i += 1) {
      sum += sorted[i].weight * (i === 1 ? 0.55 : 0.3);
    }
    if (uniqueCats.size >= 2) {
      sum += Math.min(18, (uniqueCats.size - 1) * 10);
    }
    // High-severity baseline boost when multiple active vectors are present
    if (sorted[0].severity === 'HIGH' && sum < 72 && sorted[0].weight >= 44) {
      sum = Math.max(sum, 74);
    }
    deterministicScore = clampRiskScore(sum);
  }

  // Determine primary classification prioritizing highest severity & weight
  let primaryClassification: ThreatCategory = 'SAFE';
  if (findings.length > 0) {
    const top = [...findings].sort((a, b) => b.weight - a.weight)[0];
    primaryClassification = top.category;
  }

  const criticalTrigger =
    deterministicScore >= 70 ||
    findings.some((f) => f.severity === 'HIGH' && f.weight >= 44);

  return {
    deterministicScore,
    primaryClassification,
    findings,
    educationalContext,
    decodedPayloads,
    criticalTrigger,
  };
}
