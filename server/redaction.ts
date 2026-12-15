import type { DetectedPattern, SecurityPolicySettings } from '../src/shared/security.ts';

export interface RedactionOutcome {
  text: string;
  redacted: boolean;
  redactionCount: number;
}

const REDACTION_RULES: Array<{ pattern: RegExp; replacement: string }> = [
  {
    pattern: /-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z0-9 ]*PRIVATE KEY-----/g,
    replacement: '[REDACTED_PRIVATE_KEY]',
  },
  {
    pattern: /\bBearer\s+[A-Za-z0-9\-._~+/]+=*/gi,
    replacement: 'Bearer [REDACTED_TOKEN]',
  },
  {
    pattern: /\bBasic\s+[A-Za-z0-9+/]{8,}={0,2}/gi,
    replacement: 'Basic [REDACTED_CREDENTIALS]',
  },
  {
    pattern: /\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\b/g,
    replacement: '[REDACTED_JWT]',
  },
  {
    pattern: /\b(?:sk|AIza|ghp|gho|xoxb|xoxp|rk_live|sk_live)-[A-Za-z0-9_\-]{10,}\b/g,
    replacement: '[REDACTED_API_KEY]',
  },
  {
    pattern: /\b(?:sk_live_|pk_live_|ghp_|gho_|ghu_|glpat-)[A-Za-z0-9_\-]{10,}\b/g,
    replacement: '[REDACTED_API_KEY]',
  },
  {
    pattern: /\bAKIA[0-9A-Z]{16}\b/g,
    replacement: '[REDACTED_AWS_KEY]',
  },
  {
    pattern: /\b(password|passwd|secret|api_key|apikey|access_token|auth_token)\s*[:=]\s*(['"]?)[^\s'",;]{4,}\2/gi,
    replacement: '$1=[REDACTED_SECRET]',
  },
  {
    pattern: /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g,
    replacement: '[REDACTED_EMAIL]',
  },
];

export function redactSensitiveText(input: string): RedactionOutcome {
  let text = input;
  let redactionCount = 0;

  for (const rule of REDACTION_RULES) {
    const matches = text.match(rule.pattern);
    if (matches && matches.length > 0) {
      redactionCount += matches.length;
      text = text.replace(rule.pattern, rule.replacement);
    }
  }

  return {
    text,
    redacted: redactionCount > 0,
    redactionCount,
  };
}

export function redactForStorage(
  prompt: string,
  patterns: DetectedPattern[],
  policy: Pick<SecurityPolicySettings, 'redactSensitiveLogs'>,
): { storedPrompt: string; storedPatterns: DetectedPattern[]; redacted: boolean } {
  if (!policy.redactSensitiveLogs) {
    return {
      storedPrompt: prompt,
      storedPatterns: patterns,
      redacted: false,
    };
  }

  const promptOutcome = redactSensitiveText(prompt);
  const storedPatterns = patterns.map((p) => {
    const patOutcome = redactSensitiveText(p.text);
    const expOutcome = redactSensitiveText(p.explanation);
    return {
      ...p,
      text: patOutcome.text,
      explanation: expOutcome.text,
    };
  });

  return {
    storedPrompt: promptOutcome.text,
    storedPatterns,
    redacted: promptOutcome.redacted,
  };
}

/**
 * Always redacts sensitive secrets and truncates length for server logs / audit entries.
 */
export function sanitizeForLog(input: string, maxLength = 140): string {
  const { text } = redactSensitiveText(input);
  const singleLine = text.replace(/[\r\n\t]+/g, ' ').replace(/\s+/g, ' ').trim();
  if (singleLine.length <= maxLength) return singleLine;
  return `${singleLine.slice(0, maxLength - 3)}...`;
}
