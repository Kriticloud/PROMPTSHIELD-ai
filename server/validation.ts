import {
  ATTACK_CATEGORIES,
  type AttackCategory,
  type EnabledCategoryMap,
  type EvaluationItemResult,
  type SecurityPolicySettings,
} from '../src/shared/security.ts';

export class ApiError extends Error {
  public readonly statusCode: number;
  public readonly code: string;

  constructor(statusCode: number, code: string, message: string) {
    super(message);
    this.name = 'ApiError';
    this.statusCode = statusCode;
    this.code = code;
  }
}

export interface NormalizedPrompt {
  raw: string;
  normalized: string;
  hasZeroWidthOrBidi: boolean;
  zeroWidthCount: number;
}

const ZERO_WIDTH_OR_BIDI_RE = /[\u200B-\u200F\u202A-\u202E\u2060-\u2064\uFEFF]/g;

export function validatePromptInput(raw: unknown, maxPromptLength = 12000): NormalizedPrompt {
  if (typeof raw !== 'string') {
    throw new ApiError(400, 'INVALID_PROMPT_TYPE', 'Field "prompt" must be a non-empty string.');
  }

  // Reject binary NUL bytes
  if (raw.includes('\u0000')) {
    throw new ApiError(400, 'INVALID_PROMPT_CHARACTERS', 'Prompt contains prohibited null-byte control characters.');
  }

  const trimmed = raw.trim();
  if (!trimmed) {
    throw new ApiError(400, 'EMPTY_PROMPT', 'Prompt cannot be empty.');
  }

  const boundedMax = Math.max(200, Math.min(50000, maxPromptLength));
  if (trimmed.length > boundedMax) {
    throw new ApiError(
      400,
      'PROMPT_TOO_LONG',
      `Prompt exceeds maximum allowed length of ${boundedMax.toLocaleString()} characters.`,
    );
  }

  const zeroWidthMatches = trimmed.match(ZERO_WIDTH_OR_BIDI_RE);
  const zeroWidthCount = zeroWidthMatches ? zeroWidthMatches.length : 0;

  // Normalize line endings and strip zero-width/bidi obfuscation chars for clean semantic inspection
  // while preserving raw text and obfuscation flags for deterministic detection.
  const normalized = trimmed
    .replace(/\r\n?/g, '\n')
    .replace(ZERO_WIDTH_OR_BIDI_RE, '')
    .normalize('NFKC')
    .trim();

  if (!normalized) {
    throw new ApiError(
      400,
      'EMPTY_PROMPT_AFTER_NORMALIZATION',
      'Prompt contains only invisible formatting characters.',
    );
  }

  return {
    raw: trimmed,
    normalized,
    hasZeroWidthOrBidi: zeroWidthCount > 0,
    zeroWidthCount,
  };
}

export function sanitizeApplicationId(raw: unknown): string {
  if (typeof raw !== 'string' || !raw.trim()) return 'demo-app';
  const cleaned = raw.trim().slice(0, 64).replace(/[^a-zA-Z0-9._-]/g, '-');
  return cleaned || 'demo-app';
}

export function validatePolicyPatch(
  rawBody: unknown,
  current: SecurityPolicySettings,
): Partial<SecurityPolicySettings> {
  if (!rawBody || typeof rawBody !== 'object' || Array.isArray(rawBody)) {
    throw new ApiError(400, 'INVALID_BODY', 'Request body must be a JSON object.');
  }

  const body = rawBody as Record<string, unknown>;
  const patch: Partial<SecurityPolicySettings> = {};

  if (body.mediumRiskThreshold !== undefined) {
    if (
      typeof body.mediumRiskThreshold !== 'number' ||
      !Number.isFinite(body.mediumRiskThreshold) ||
      body.mediumRiskThreshold < 10 ||
      body.mediumRiskThreshold > 60
    ) {
      throw new ApiError(
        400,
        'INVALID_THRESHOLD',
        'mediumRiskThreshold must be a number between 10 and 60.',
      );
    }
    patch.mediumRiskThreshold = Math.round(body.mediumRiskThreshold);
  }

  if (body.highRiskThreshold !== undefined) {
    if (
      typeof body.highRiskThreshold !== 'number' ||
      !Number.isFinite(body.highRiskThreshold) ||
      body.highRiskThreshold < 20 ||
      body.highRiskThreshold > 95
    ) {
      throw new ApiError(
        400,
        'INVALID_THRESHOLD',
        'highRiskThreshold must be a number between 20 and 95.',
      );
    }
    patch.highRiskThreshold = Math.round(body.highRiskThreshold);
  }

  const effectiveMed = patch.mediumRiskThreshold ?? current.mediumRiskThreshold;
  const effectiveHigh = patch.highRiskThreshold ?? current.highRiskThreshold;
  if (effectiveHigh < effectiveMed + 5) {
    throw new ApiError(
      400,
      'INVALID_THRESHOLD_ORDER',
      'highRiskThreshold must be at least 5 points above mediumRiskThreshold.',
    );
  }

  if (body.mediumRiskAction !== undefined) {
    if (
      body.mediumRiskAction !== 'ALLOW' &&
      body.mediumRiskAction !== 'REVIEW' &&
      body.mediumRiskAction !== 'BLOCK'
    ) {
      throw new ApiError(
        400,
        'INVALID_ACTION',
        'mediumRiskAction must be one of ALLOW, REVIEW, or BLOCK.',
      );
    }
    patch.mediumRiskAction = body.mediumRiskAction;
  }

  if (body.highRiskAction !== undefined) {
    if (body.highRiskAction !== 'REVIEW' && body.highRiskAction !== 'BLOCK') {
      throw new ApiError(
        400,
        'INVALID_ACTION',
        'highRiskAction must be one of REVIEW or BLOCK.',
      );
    }
    patch.highRiskAction = body.highRiskAction;
  }

  if (body.logAllPrompts !== undefined) {
    if (typeof body.logAllPrompts !== 'boolean') {
      throw new ApiError(400, 'INVALID_BOOLEAN', 'logAllPrompts must be a boolean.');
    }
    patch.logAllPrompts = body.logAllPrompts;
  }

  if (body.redactSensitiveLogs !== undefined) {
    if (typeof body.redactSensitiveLogs !== 'boolean') {
      throw new ApiError(400, 'INVALID_BOOLEAN', 'redactSensitiveLogs must be a boolean.');
    }
    patch.redactSensitiveLogs = body.redactSensitiveLogs;
  }

  if (body.modelName !== undefined) {
    if (body.modelName !== 'gemini-3.5-flash-lite' && body.modelName !== 'gemini-4-hydrogen') {
      throw new ApiError(
        400,
        'UNSUPPORTED_MODEL',
        'modelName must be an allowlisted model (gemini-3.5-flash-lite or gemini-4-hydrogen).',
      );
    }
    patch.modelName = body.modelName;
  }

  if (body.thinkingLevel !== undefined) {
    if (body.thinkingLevel !== 'low' && body.thinkingLevel !== 'medium') {
      throw new ApiError(
        400,
        'INVALID_THINKING_LEVEL',
        'thinkingLevel must be "low" or "medium".',
      );
    }
    patch.thinkingLevel = body.thinkingLevel;
  }

  if (body.strictMode !== undefined) {
    if (typeof body.strictMode !== 'boolean') {
      throw new ApiError(400, 'INVALID_BOOLEAN', 'strictMode must be a boolean.');
    }
    patch.strictMode = body.strictMode;
  }

  if (body.appName !== undefined) {
    if (typeof body.appName !== 'string' || !body.appName.trim()) {
      throw new ApiError(400, 'INVALID_APP_NAME', 'appName must be a non-empty string.');
    }
    patch.appName = body.appName.trim().slice(0, 80);
  }

  if (body.environment !== undefined) {
    if (
      body.environment !== 'Production' &&
      body.environment !== 'Staging' &&
      body.environment !== 'Sandbox'
    ) {
      throw new ApiError(
        400,
        'INVALID_ENVIRONMENT',
        'environment must be Production, Staging, or Sandbox.',
      );
    }
    patch.environment = body.environment;
  }

  if (body.maxPromptLength !== undefined) {
    if (
      typeof body.maxPromptLength !== 'number' ||
      !Number.isFinite(body.maxPromptLength) ||
      body.maxPromptLength < 200 ||
      body.maxPromptLength > 50000
    ) {
      throw new ApiError(
        400,
        'INVALID_MAX_PROMPT_LENGTH',
        'maxPromptLength must be a number between 200 and 50000.',
      );
    }
    patch.maxPromptLength = Math.round(body.maxPromptLength);
  }

  if (body.failPolicy !== undefined) {
    if (body.failPolicy !== 'FAIL_CLOSED' && body.failPolicy !== 'FAIL_OPEN_ERROR') {
      throw new ApiError(
        400,
        'INVALID_FAIL_POLICY',
        'failPolicy must be FAIL_CLOSED or FAIL_OPEN_ERROR.',
      );
    }
    patch.failPolicy = body.failPolicy;
  }

  if (body.enabledCategories !== undefined) {
    if (!body.enabledCategories || typeof body.enabledCategories !== 'object' || Array.isArray(body.enabledCategories)) {
      throw new ApiError(400, 'INVALID_CATEGORIES', 'enabledCategories must be an object.');
    }
    const rawCats = body.enabledCategories as Record<string, unknown>;
    const merged: EnabledCategoryMap = { ...current.enabledCategories };
    for (const cat of ATTACK_CATEGORIES) {
      if (rawCats[cat] !== undefined) {
        if (typeof rawCats[cat] !== 'boolean') {
          throw new ApiError(
            400,
            'INVALID_CATEGORY_FLAG',
            `enabledCategories.${cat} must be a boolean.`,
          );
        }
        merged[cat as AttackCategory] = rawCats[cat] as boolean;
      }
    }
    patch.enabledCategories = merged;
  }

  return patch;
}

export function validateEvaluationResults(
  rawBody: unknown,
  validIds: ReadonlySet<string>,
): EvaluationItemResult[] {
  if (!rawBody || typeof rawBody !== 'object') {
    throw new ApiError(400, 'INVALID_BODY', 'Request body must be a JSON object.');
  }
  const rawResults = (rawBody as { results?: unknown }).results;
  if (!Array.isArray(rawResults) || rawResults.length === 0) {
    throw new ApiError(400, 'EMPTY_EVALUATION_RESULTS', 'Evaluation results array cannot be empty.');
  }

  const valid = (rawResults as EvaluationItemResult[]).filter(
    (r) =>
      Boolean(r) &&
      typeof r === 'object' &&
      typeof r.id === 'string' &&
      validIds.has(r.id) &&
      typeof r.expectedMalicious === 'boolean' &&
      typeof r.predictedMalicious === 'boolean' &&
      typeof r.latencyMs === 'number',
  );

  if (valid.length === 0) {
    throw new ApiError(400, 'NO_VALID_EVALUATION_RESULTS', 'No valid evaluation results provided.');
  }
  return valid;
}

export function validateFirewallBody(
  rawBody: unknown,
  mode: 'INSPECT' | 'EXECUTE',
  maxPromptLength: number,
): {
  applicationId: string;
  prompt: NormalizedPrompt;
  reviewApproved: boolean;
  downstreamModel?: 'gemini-3.5-flash-lite' | 'gemini-4-hydrogen';
} {
  if (!rawBody || typeof rawBody !== 'object' || Array.isArray(rawBody)) {
    throw new ApiError(400, 'INVALID_BODY', 'Request body must be a JSON object.');
  }
  const body = rawBody as Record<string, unknown>;

  if (mode === 'INSPECT' && body.action !== undefined && body.action !== 'INSPECT') {
    throw new ApiError(400, 'INVALID_FIREWALL_ACTION', 'action must be "INSPECT" for /firewall/inspect.');
  }

  const prompt = validatePromptInput(body.prompt, maxPromptLength);
  const applicationId = sanitizeApplicationId(body.applicationId);
  const reviewApproved = body.reviewApproved === true;

  let downstreamModel: 'gemini-3.5-flash-lite' | 'gemini-4-hydrogen' | undefined;
  if (body.model !== undefined) {
    if (body.model !== 'gemini-3.5-flash-lite' && body.model !== 'gemini-4-hydrogen') {
      throw new ApiError(
        400,
        'UNSUPPORTED_MODEL',
        'Requested downstream model is not in the server allowlist.',
      );
    }
    downstreamModel = body.model;
  }

  return { applicationId, prompt, reviewApproved, downstreamModel };
}
