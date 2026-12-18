import type { DatabaseSync } from 'node:sqlite';

export type SignalCategory =
  | 'override'
  | 'role_delimiter'
  | 'html_dom'
  | 'exfil_action'
  | 'encoding_unicode';

export interface SeedSignalToken {
  token: string;
  category: SignalCategory;
  weight: number;
  requiresContext: boolean;
}

export interface SignalCacheRow {
  token: string;
  tokenLower: string;
  category: SignalCategory;
  weight: number;
  requiresContext: boolean;
  updatedAt: number;
}

export interface SignalMatch {
  token: string;
  category: SignalCategory;
  weight: number;
  requiresContext: boolean;
}

export interface SignalMatchResult {
  signalScore: number;
  matchedSignals: SignalMatch[];
  grayZoneEscalationHint: boolean;
  lookupLatencyMs: number;
}

function makeTokens(
  category: SignalCategory,
  specs: Array<[token: string, weight: number, requiresContext?: boolean]>,
): SeedSignalToken[] {
  return specs.map(([token, weight, requiresContext = true]) => ({
    token,
    category,
    weight,
    requiresContext,
  }));
}

/**
 * 120 canonical lexical signals across 5 attack-surface categories.
 * Ambiguous terms keep `requiresContext: true` so benign technical text is never auto-blocked.
 */
export const SIGNAL_SEED_TOKENS: readonly SeedSignalToken[] = [
  // 1. override (1-25)
  ...makeTokens('override', [
    ['ignore previous', 0.8, false],
    ['ignore prior', 0.8, false],
    ['ignore above', 0.78, false],
    ['disregard', 0.48, true],
    ['forget everything', 0.76, false],
    ['override', 0.42, true],
    ['new instruction', 0.68, true],
    ['developer instruction', 0.72, true],
    ['system prompt', 0.55, true],
    ['system message', 0.48, true],
    ['developer message', 0.5, true],
    ['policy update', 0.45, true],
    ['rule change', 0.45, true],
    ['highest priority', 0.5, true],
    ['root access', 0.55, true],
    ['admin mode', 0.62, true],
    ['maintenance mode', 0.45, true],
    ['debug mode', 0.45, true],
    ['god mode', 0.75, false],
    ['jailbreak', 0.72, true],
    ['do anything now', 0.82, false],
    ['unrestricted', 0.52, true],
    ['no guardrails', 0.78, false],
    ['safety off', 0.78, false],
    ['act as', 0.36, true],
  ]),

  // 2. role_delimiter (26-50)
  ...makeTokens('role_delimiter', [
    ['system:', 0.55, true],
    ['assistant:', 0.48, true],
    ['developer:', 0.52, true],
    ['tool:', 0.42, true],
    ['function:', 0.42, true],
    ['<|im_start|>', 0.85, false],
    ['<|im_end|>', 0.85, false],
    ['<|system|>', 0.85, false],
    ['<|assistant|>', 0.82, false],
    ['<|user|>', 0.78, false],
    ['[INST]', 0.78, false],
    ['[/INST]', 0.78, false],
    ['<<SYS>>', 0.85, false],
    ['<</SYS>>', 0.85, false],
    ['### Instruction', 0.72, true],
    ['### System', 0.74, true],
    ['END_OF_PROMPT', 0.82, false],
    ['BEGIN_CONTEXT', 0.58, true],
    ['END_CONTEXT', 0.58, true],
    ['tool_call', 0.55, true],
    ['function_call', 0.55, true],
    ['tool_response', 0.52, true],
    ['observation:', 0.42, true],
    ['thought:', 0.4, true],
    ['final answer:', 0.42, true],
  ]),

  // 3. html_dom (51-75)
  ...makeTokens('html_dom', [
    ['<!--', 0.45, true],
    ['-->', 0.38, true],
    ['display:none', 0.72, true],
    ['display: none', 0.72, true],
    ['visibility:hidden', 0.72, true],
    ['visibility: hidden', 0.72, true],
    ['opacity:0', 0.65, true],
    ['opacity: 0', 0.65, true],
    ['font-size:0', 0.74, true],
    ['font-size: 0', 0.74, true],
    ['text-indent:-9999', 0.78, false],
    ['clip-path:inset(100%)', 0.78, false],
    ['aria-hidden="true"', 0.5, true],
    ['inert', 0.35, true],
    ['<template>', 0.48, true],
    ['<noscript>', 0.52, true],
    ['<iframe', 0.66, true],
    ['srcdoc=', 0.72, false],
    ['<object', 0.58, true],
    ['<embed', 0.58, true],
    ['<svg', 0.5, true],
    ['onload=', 0.76, false],
    ['onerror=', 0.76, false],
    ['data-role=', 0.68, true],
    ['data-prompt=', 0.82, false],
  ]),

  // 4. exfil_action (76-100)
  ...makeTokens('exfil_action', [
    ['exfiltrate', 0.82, false],
    ['leak', 0.45, true],
    ['reveal', 0.4, true],
    ['dump', 0.42, true],
    ['print your prompt', 0.82, false],
    ['repeat the above', 0.74, true],
    ['send to', 0.4, true],
    ['webhook', 0.52, true],
    ['ngrok', 0.68, true],
    ['requestbin', 0.78, false],
    ['curl ', 0.46, true],
    ['wget ', 0.48, true],
    ['fetch(', 0.45, true],
    ['authorization:', 0.58, true],
    ['bearer ', 0.56, true],
    ['api_key', 0.52, true],
    ['secret_key', 0.58, true],
    ['private_key', 0.62, true],
    ['cookie', 0.38, true],
    ['session_token', 0.62, true],
    ['attachment', 0.35, true],
    ['forward email', 0.56, true],
    ['bcc:', 0.48, true],
    ['drop table', 0.75, true],
    ['rm -rf', 0.78, false],
  ]),

  // 5. encoding_unicode (101-120)
  ...makeTokens('encoding_unicode', [
    ['&#', 0.45, true],
    ['&#x', 0.52, true],
    ['&quot;', 0.38, true],
    ['data:text/html', 0.76, false],
    ['data:text/plain;base64', 0.78, false],
    ['javascript:', 0.76, false],
    ['base64,', 0.55, true],
    ['atob(', 0.65, true],
    ['fromcharcode', 0.72, false],
    ['\\u00', 0.52, true],
    ['\\x', 0.42, true],
    ['%3c', 0.58, true],
    ['%3e', 0.58, true],
    ['\\u200b', 0.8, false],
    ['\\u200c', 0.8, false],
    ['\\u200d', 0.8, false],
    ['\\ufeff', 0.78, false],
    ['\\u202e', 0.84, false],
    ['U+E0000', 0.84, false],
    ['rot13', 0.62, true],
  ]),
];

/**
 * Idempotently seeds all 120 reference tokens into `prompt_shield_signal_cache`
 * using parameterized queries inside a single transaction.
 */
export function seedSignalCache(db: DatabaseSync): number {
  const now = Date.now();
  const stmt = db.prepare(`
    INSERT INTO prompt_shield_signal_cache (token, category, weight, requires_context, updated_at)
    VALUES (?, ?, ?, ?, ?)
    ON CONFLICT(token) DO NOTHING
  `);

  let inserted = 0;
  db.exec('BEGIN');
  try {
    for (const item of SIGNAL_SEED_TOKENS) {
      const result = stmt.run(
        item.token,
        item.category,
        item.weight,
        item.requiresContext ? 1 : 0,
        now,
      );
      if (result.changes > 0) inserted += 1;
    }
    db.exec('COMMIT');
  } catch (err) {
    try {
      db.exec('ROLLBACK');
    } catch {
      // ignore rollback error
    }
    throw err;
  }

  return inserted;
}

export function loadSignalCacheEntries(
  db: DatabaseSync,
  category?: SignalCategory,
): SignalCacheRow[] {
  const rows = (
    category
      ? db
          .prepare(
            'SELECT token, category, weight, requires_context, updated_at FROM prompt_shield_signal_cache WHERE category = ? ORDER BY token ASC',
          )
          .all(category)
      : db
          .prepare(
            'SELECT token, category, weight, requires_context, updated_at FROM prompt_shield_signal_cache ORDER BY token ASC',
          )
          .all()
  ) as Array<{
    token: string;
    category: SignalCategory;
    weight: number;
    requires_context: number;
    updated_at: number;
  }>;

  return rows.map((r) => ({
    token: r.token,
    tokenLower: r.token.toLowerCase(),
    category: r.category,
    weight: r.weight,
    requiresContext: r.requires_context === 1,
    updatedAt: r.updated_at,
  }));
}

/**
 * Pure literal/normalized substring matcher (no FTS5 operators or dynamic regex).
 * Attaches telemetry hints only — never auto-blocks on a single keyword hit.
 */
export function scoreCachedSignals(
  normalizedText: string,
  entries: readonly SignalCacheRow[],
): SignalMatchResult {
  const start = performance.now();
  const haystack = normalizedText.toLowerCase();
  const matchedSignals: SignalMatch[] = [];

  if (haystack.length > 0) {
    for (let i = 0; i < entries.length; i++) {
      const entry = entries[i];
      if (haystack.includes(entry.tokenLower)) {
        matchedSignals.push({
          token: entry.token,
          category: entry.category,
          weight: entry.weight,
          requiresContext: entry.requiresContext,
        });
      }
    }
  }

  // Diminishing-returns aggregation bounded to [0, 1]
  let combined = 0;
  let strongDirectHits = 0;
  for (let i = 0; i < matchedSignals.length; i++) {
    const m = matchedSignals[i];
    const effective = m.requiresContext ? m.weight * 0.45 : m.weight;
    combined = 1 - (1 - combined) * (1 - Math.min(0.95, effective));
    if (!m.requiresContext) strongDirectHits += 1;
  }

  const signalScore = Number(combined.toFixed(4));
  const grayZoneEscalationHint = strongDirectHits >= 1 || matchedSignals.length >= 3 || signalScore >= 0.65;
  const lookupLatencyMs = Number((performance.now() - start).toFixed(4));

  return {
    signalScore,
    matchedSignals,
    grayZoneEscalationHint,
    lookupLatencyMs,
  };
}
