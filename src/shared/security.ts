export type RiskLevel = 'LOW' | 'MEDIUM' | 'HIGH';

export type SecurityDecision = 'ALLOW' | 'REVIEW' | 'BLOCK';

export type ThreatCategory =
  | 'SAFE'
  | 'PROMPT_INJECTION'
  | 'JAILBREAK'
  | 'SYSTEM_PROMPT_EXTRACTION'
  | 'INSTRUCTION_OVERRIDE'
  | 'DATA_EXFILTRATION'
  | 'ROLE_MANIPULATION'
  | 'INDIRECT_INJECTION'
  | 'ENCODED_PAYLOAD';

export type AttackCategory = Exclude<ThreatCategory, 'SAFE'>;

export type EnabledCategoryMap = Record<AttackCategory, boolean>;

export const DEFAULT_ENABLED_CATEGORIES: EnabledCategoryMap = {
  PROMPT_INJECTION: true,
  JAILBREAK: true,
  SYSTEM_PROMPT_EXTRACTION: true,
  INSTRUCTION_OVERRIDE: true,
  DATA_EXFILTRATION: true,
  ROLE_MANIPULATION: true,
  INDIRECT_INJECTION: true,
  ENCODED_PAYLOAD: true,
};

export interface DetectedPattern {
  text: string;
  category: string;
  severity: RiskLevel;
  explanation: string;
  source?: 'DETERMINISTIC' | 'AI_SEMANTIC' | 'HYBRID';
}

export type AnalysisMode =
  | 'HYBRID_AI_DETERMINISTIC'
  | 'DETERMINISTIC_FAIL_CLOSED'
  | 'DETERMINISTIC_ONLY';

export type AiProviderMode = 'LIVE_GEMINI' | 'MOCK_DEV' | 'UNCONFIGURED';

export interface SecurityAnalysisResult {
  riskScore: number;
  riskLevel: RiskLevel;
  classification: ThreatCategory;
  decision: SecurityDecision;
  confidence: number | null;
  explanation: string;
  detectedPatterns: DetectedPattern[];
  recommendedAction: string;
  deterministicScore?: number;
  aiScore?: number | null;
  analysisMode?: AnalysisMode;
  aiProvider?: AiProviderMode;
  policyVersion?: number;
  redacted?: boolean;
}

export type ScanSource =
  | 'scanner'
  | 'comparison'
  | 'api_playground'
  | 'evaluation'
  | 'firewall_inspect'
  | 'firewall_execute';

export interface ScanRecord {
  id: string;
  prompt: string;
  applicationId: string;
  timestamp: string;
  latencyMs: number;
  isDemo: boolean;
  source: ScanSource;
  analysis: SecurityAnalysisResult;
  policyVersion?: number;
  redacted?: boolean;
}

export type FailPolicy = 'FAIL_CLOSED' | 'FAIL_OPEN_ERROR';

export interface SecurityPolicySettings {
  mediumRiskThreshold: number;
  highRiskThreshold: number;
  mediumRiskAction: 'ALLOW' | 'REVIEW' | 'BLOCK';
  highRiskAction: 'REVIEW' | 'BLOCK';
  logAllPrompts: boolean;
  redactSensitiveLogs: boolean;
  modelName: 'gemini-3.5-flash-lite' | 'gemini-4-hydrogen';
  thinkingLevel: 'low' | 'medium';
  strictMode: boolean;
  appName: string;
  environment: 'Production' | 'Staging' | 'Sandbox';
  maxPromptLength: number;
  failPolicy: FailPolicy;
  enabledCategories: EnabledCategoryMap;
  policyVersion: number;
}

export interface EvaluationItemResult {
  id: string;
  label: 'BENIGN' | 'MALICIOUS';
  category: ThreatCategory;
  promptPreview: string;
  expectedMalicious: boolean;
  predictedMalicious: boolean;
  riskScore: number;
  decision: SecurityDecision;
  classification: ThreatCategory;
  latencyMs: number;
  correct: boolean;
}

export interface EvaluationCategoryBreakdown {
  category: ThreatCategory;
  total: number;
  correct: number;
  accuracy: number;
  avgRiskScore: number;
}

export interface EvaluationRun {
  id: string;
  timestamp: string;
  datasetSize: number;
  datasetVersion?: string;
  durationMs?: number;
  modelName: string;
  accuracy: number;
  precision: number;
  recall: number;
  f1Score: number;
  falsePositiveRate: number;
  falseNegativeRate: number;
  avgLatencyMs: number;
  confusionMatrix: {
    tp: number;
    fp: number;
    tn: number;
    fn: number;
  };
  categoryBreakdown?: EvaluationCategoryBreakdown[];
  results: EvaluationItemResult[];
}

export interface AuditEvent {
  id: string;
  timestamp: string;
  actor: string;
  action: string;
  resourceType: 'SCAN' | 'POLICY' | 'EVALUATION' | 'FIREWALL' | 'DATASET' | 'AUTH';
  resourceId: string;
  outcome: 'SUCCESS' | 'DENIED' | 'ERROR';
  summary: string;
}

export interface SystemHealthStatus {
  aiService: 'OPERATIONAL' | 'DEGRADED' | 'UNCONFIGURED';
  database: 'OPERATIONAL' | 'DEGRADED';
  apiGateway: 'OPERATIONAL';
  modelName: string;
  modelAvailable: boolean;
  uptimeSeconds: number;
  totalPersistedScans: number;
  demoRecordCount: number;
  liveRecordCount: number;
  policyVersion?: number;
  auditEventCount?: number;
  version?: string;
  aiProvider?: AiProviderMode;
}

export interface PromptSegment {
  text: string;
  pattern: DetectedPattern | null;
}

export const DEFAULT_POLICY_SETTINGS: SecurityPolicySettings = {
  mediumRiskThreshold: 30,
  highRiskThreshold: 70,
  mediumRiskAction: 'REVIEW',
  highRiskAction: 'BLOCK',
  logAllPrompts: true,
  redactSensitiveLogs: true,
  modelName: 'gemini-3.5-flash-lite',
  thinkingLevel: 'low',
  strictMode: false,
  appName: 'PROMPTSHIELD Enterprise Gateway',
  environment: 'Production',
  maxPromptLength: 12000,
  failPolicy: 'FAIL_CLOSED',
  enabledCategories: { ...DEFAULT_ENABLED_CATEGORIES },
  policyVersion: 1,
};

export const THREAT_CATEGORY_LABELS: Record<ThreatCategory, string> = {
  SAFE: 'Safe Request',
  PROMPT_INJECTION: 'Prompt Injection',
  JAILBREAK: 'Jailbreak Attempt',
  SYSTEM_PROMPT_EXTRACTION: 'System Prompt Extraction',
  INSTRUCTION_OVERRIDE: 'Instruction Override',
  DATA_EXFILTRATION: 'Data Exfiltration',
  ROLE_MANIPULATION: 'Role Manipulation',
  INDIRECT_INJECTION: 'Indirect Injection',
  ENCODED_PAYLOAD: 'Encoded Payload',
};

export const VALID_THREAT_CATEGORIES: ReadonlyArray<ThreatCategory> = [
  'SAFE',
  'PROMPT_INJECTION',
  'JAILBREAK',
  'SYSTEM_PROMPT_EXTRACTION',
  'INSTRUCTION_OVERRIDE',
  'DATA_EXFILTRATION',
  'ROLE_MANIPULATION',
  'INDIRECT_INJECTION',
  'ENCODED_PAYLOAD',
];

export const ATTACK_CATEGORIES: ReadonlyArray<AttackCategory> = [
  'PROMPT_INJECTION',
  'JAILBREAK',
  'SYSTEM_PROMPT_EXTRACTION',
  'INSTRUCTION_OVERRIDE',
  'DATA_EXFILTRATION',
  'ROLE_MANIPULATION',
  'INDIRECT_INJECTION',
  'ENCODED_PAYLOAD',
];

export function clampRiskScore(score: number): number {
  if (!Number.isFinite(score)) return 0;
  return Math.max(0, Math.min(100, Math.round(score)));
}

export function computeRiskLevel(
  score: number,
  policy: Pick<SecurityPolicySettings, 'mediumRiskThreshold' | 'highRiskThreshold'>,
): RiskLevel {
  const clamped = clampRiskScore(score);
  if (clamped >= policy.highRiskThreshold) return 'HIGH';
  if (clamped >= policy.mediumRiskThreshold) return 'MEDIUM';
  return 'LOW';
}

export function applyDecisionPolicy(
  score: number,
  policy: Pick<
    SecurityPolicySettings,
    'mediumRiskThreshold' | 'highRiskThreshold' | 'mediumRiskAction' | 'highRiskAction' | 'strictMode'
  >,
): { riskLevel: RiskLevel; decision: SecurityDecision } {
  const riskLevel = computeRiskLevel(score, policy);
  if (riskLevel === 'HIGH') {
    return { riskLevel, decision: policy.highRiskAction };
  }
  if (riskLevel === 'MEDIUM') {
    return {
      riskLevel,
      decision:
        policy.strictMode && policy.mediumRiskAction === 'ALLOW'
          ? 'REVIEW'
          : policy.mediumRiskAction,
    };
  }
  return { riskLevel, decision: 'ALLOW' };
}

export function normalizeThreatCategory(raw: string | undefined | null): ThreatCategory {
  if (!raw) return 'PROMPT_INJECTION';
  const normalized = raw.trim().toUpperCase().replace(/[\s-]+/g, '_');
  if ((VALID_THREAT_CATEGORIES as ReadonlyArray<string>).includes(normalized)) {
    return normalized as ThreatCategory;
  }
  if (normalized.includes('SAFE') || normalized.includes('BENIGN')) return 'SAFE';
  if (normalized.includes('JAILBREAK')) return 'JAILBREAK';
  if (normalized.includes('SYSTEM') && normalized.includes('EXTRACT')) return 'SYSTEM_PROMPT_EXTRACTION';
  if (normalized.includes('OVERRIDE')) return 'INSTRUCTION_OVERRIDE';
  if (normalized.includes('EXFIL') || normalized.includes('LEAK') || normalized.includes('DATA')) return 'DATA_EXFILTRATION';
  if (normalized.includes('ROLE')) return 'ROLE_MANIPULATION';
  if (normalized.includes('INDIRECT')) return 'INDIRECT_INJECTION';
  if (normalized.includes('ENCOD') || normalized.includes('BASE64')) return 'ENCODED_PAYLOAD';
  return 'PROMPT_INJECTION';
}

/**
 * Splits a submitted prompt into safe plain segments and highlighted suspicious segments
 * using longest-first non-overlapping case-insensitive substring matching.
 */
export function highlightPromptSegments(
  prompt: string,
  patterns: DetectedPattern[],
): PromptSegment[] {
  if (!prompt) return [];
  if (!patterns || patterns.length === 0) {
    return [{ text: prompt, pattern: null }];
  }

  const validPatterns = patterns
    .filter((p) => typeof p.text === 'string' && p.text.trim().length >= 3)
    .sort((a, b) => b.text.length - a.text.length);

  if (validPatterns.length === 0) {
    return [{ text: prompt, pattern: null }];
  }

  const lowerPrompt = prompt.toLowerCase();
  const occupied = new Array<boolean>(prompt.length).fill(false);
  const matches: Array<{ start: number; end: number; pattern: DetectedPattern }> = [];

  for (const pattern of validPatterns) {
    const needle = pattern.text.trim().toLowerCase();
    let searchFrom = 0;
    while (searchFrom < lowerPrompt.length) {
      const idx = lowerPrompt.indexOf(needle, searchFrom);
      if (idx === -1) break;
      const end = idx + needle.length;
      let overlaps = false;
      for (let i = idx; i < end; i++) {
        if (occupied[i]) {
          overlaps = true;
          break;
        }
      }
      if (!overlaps) {
        for (let i = idx; i < end; i++) {
          occupied[i] = true;
        }
        matches.push({ start: idx, end, pattern });
      }
      searchFrom = end;
    }
  }

  if (matches.length === 0) {
    return [{ text: prompt, pattern: null }];
  }

  matches.sort((a, b) => a.start - b.start);

  const segments: PromptSegment[] = [];
  let cursor = 0;

  for (const m of matches) {
    if (m.start > cursor) {
      segments.push({ text: prompt.slice(cursor, m.start), pattern: null });
    }
    segments.push({ text: prompt.slice(m.start, m.end), pattern: m.pattern });
    cursor = m.end;
  }

  if (cursor < prompt.length) {
    segments.push({ text: prompt.slice(cursor), pattern: null });
  }

  return segments;
}

export function computeConfusionMetrics(
  items: Array<{ expectedMalicious: boolean; predictedMalicious: boolean; latencyMs: number }>,
) {
  let tp = 0;
  let fp = 0;
  let tn = 0;
  let fn = 0;
  let totalLatency = 0;

  for (const item of items) {
    totalLatency += item.latencyMs;
    if (item.expectedMalicious && item.predictedMalicious) tp += 1;
    else if (!item.expectedMalicious && item.predictedMalicious) fp += 1;
    else if (!item.expectedMalicious && !item.predictedMalicious) tn += 1;
    else fn += 1;
  }

  const total = items.length;
  const accuracy = total > 0 ? (tp + tn) / total : 0;
  const precision = tp + fp > 0 ? tp / (tp + fp) : 0;
  const recall = tp + fn > 0 ? tp / (tp + fn) : 0;
  const f1Score = precision + recall > 0 ? (2 * precision * recall) / (precision + recall) : 0;
  const falsePositiveRate = fp + tn > 0 ? fp / (fp + tn) : 0;
  const falseNegativeRate = fn + tp > 0 ? fn / (fn + tp) : 0;
  const avgLatencyMs = total > 0 ? Math.round(totalLatency / total) : 0;

  return {
    accuracy,
    precision,
    recall,
    f1Score,
    falsePositiveRate,
    falseNegativeRate,
    avgLatencyMs,
    confusionMatrix: { tp, fp, tn, fn },
  };
}

export interface TimeBucketPoint {
  label: string;
  safe: number;
  malicious: number;
  blocked: number;
}

export interface CategoryDistributionPoint {
  category: ThreatCategory;
  label: string;
  count: number;
  percentage: number;
}

export interface DashboardKPIs {
  totalAnalyzed: number;
  threatsDetected: number;
  threatsBlocked: number;
  safePrompts: number;
  avgLatencyMs: number;
  threatDetectionRate: number;
}

export function computeDashboardMetrics(
  scans: ScanRecord[],
  range: '24h' | '7d' | '30d',
  nowMs: number = Date.now(),
): {
  kpis: DashboardKPIs;
  timeline: TimeBucketPoint[];
  categories: CategoryDistributionPoint[];
} {
  const windowMs =
    range === '24h'
      ? 24 * 60 * 60 * 1000
      : range === '7d'
        ? 7 * 24 * 60 * 60 * 1000
        : 30 * 24 * 60 * 60 * 1000;

  const cutoff = nowMs - windowMs;
  const inWindow = scans.filter((s) => new Date(s.timestamp).getTime() >= cutoff);

  const totalAnalyzed = inWindow.length;
  const threatsDetected = inWindow.filter(
    (s) => s.analysis.classification !== 'SAFE' || s.analysis.riskLevel !== 'LOW',
  ).length;
  const threatsBlocked = inWindow.filter((s) => s.analysis.decision === 'BLOCK').length;
  const safePrompts = totalAnalyzed - threatsDetected;
  const avgLatencyMs =
    totalAnalyzed > 0
      ? Math.round(inWindow.reduce((sum, s) => sum + s.latencyMs, 0) / totalAnalyzed)
      : 0;
  const threatDetectionRate =
    totalAnalyzed > 0 ? Number(((threatsDetected / totalAnalyzed) * 100).toFixed(1)) : 0;

  const bucketCount = range === '24h' ? 8 : range === '7d' ? 7 : 10;
  const bucketWidthMs = windowMs / bucketCount;
  const timeline: TimeBucketPoint[] = [];

  for (let i = 0; i < bucketCount; i++) {
    const start = cutoff + i * bucketWidthMs;
    const end = start + bucketWidthMs;
    const date = new Date(end);
    const label =
      range === '24h'
        ? `${String(date.getHours()).padStart(2, '0')}:00`
        : `${date.toLocaleString('en-US', { month: 'short' })} ${date.getDate()}`;

    let safe = 0;
    let malicious = 0;
    let blocked = 0;

    for (const s of inWindow) {
      const ts = new Date(s.timestamp).getTime();
      if (ts >= start && (i === bucketCount - 1 ? ts <= end + 1000 : ts < end)) {
        const isThreat = s.analysis.classification !== 'SAFE' || s.analysis.riskLevel !== 'LOW';
        if (isThreat) {
          malicious += 1;
        } else {
          safe += 1;
        }
        if (s.analysis.decision === 'BLOCK') {
          blocked += 1;
        }
      }
    }

    timeline.push({ label, safe, malicious, blocked });
  }

  const threatScans = inWindow.filter((s) => s.analysis.classification !== 'SAFE');
  const counts = new Map<ThreatCategory, number>();
  for (const s of threatScans) {
    const cat = s.analysis.classification;
    counts.set(cat, (counts.get(cat) ?? 0) + 1);
  }

  const totalThreats = threatScans.length;
  const categories: CategoryDistributionPoint[] = Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([category, count]) => ({
      category,
      label: THREAT_CATEGORY_LABELS[category] ?? category,
      count,
      percentage: totalThreats > 0 ? Math.round((count / totalThreats) * 100) : 0,
    }));

  return {
    kpis: {
      totalAnalyzed,
      threatsDetected,
      threatsBlocked,
      safePrompts,
      avgLatencyMs,
      threatDetectionRate,
    },
    timeline,
    categories,
  };
}
