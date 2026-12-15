import type {
  EvaluationItemResult,
  EvaluationRun,
  ScanRecord,
  ScanSource,
  SecurityAnalysisResult,
  SecurityPolicySettings,
  SystemHealthStatus,
} from '../shared/security';

export interface AnalyzeApiResponse {
  investigationId: string;
  applicationId: string;
  timestamp: string;
  latencyMs: number;
  riskScore: number;
  riskLevel: SecurityAnalysisResult['riskLevel'];
  classification: SecurityAnalysisResult['classification'];
  decision: SecurityAnalysisResult['decision'];
  confidence: number | null;
  explanation: string;
  detectedPatterns: SecurityAnalysisResult['detectedPatterns'];
  recommendedAction: string;
  scan: ScanRecord;
}

async function parseJsonOrThrow<T>(res: Response): Promise<T> {
  const data = (await res.json().catch(() => null)) as { error?: string } | T | null;
  if (!res.ok) {
    const errMsg =
      data && typeof data === 'object' && 'error' in data && typeof data.error === 'string'
        ? data.error
        : `Request failed with HTTP ${res.status}`;
    throw new Error(errMsg);
  }
  if (!data) {
    throw new Error('Server returned an empty response.');
  }
  return data as T;
}

export async function fetchHealth(): Promise<SystemHealthStatus> {
  const res = await fetch('/api/v1/health');
  return parseJsonOrThrow<SystemHealthStatus>(res);
}

export async function fetchScans(): Promise<ScanRecord[]> {
  const res = await fetch('/api/v1/scans');
  const data = await parseJsonOrThrow<{ scans: ScanRecord[] }>(res);
  return data.scans;
}

export async function analyzePromptRequest(payload: {
  prompt: string;
  applicationId?: string;
  source?: ScanSource;
}): Promise<AnalyzeApiResponse> {
  const res = await fetch('/api/v1/security/analyze', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return parseJsonOrThrow<AnalyzeApiResponse>(res);
}

export async function comparePromptsRequest(payload: {
  safePrompt: string;
  maliciousPrompt: string;
  applicationId?: string;
}): Promise<{ safe: ScanRecord; malicious: ScanRecord }> {
  const res = await fetch('/api/v1/security/compare', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return parseJsonOrThrow<{ safe: ScanRecord; malicious: ScanRecord }>(res);
}

export async function deleteScanRecord(id: string): Promise<void> {
  const res = await fetch(`/api/v1/scans/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
  await parseJsonOrThrow<{ deleted: boolean }>(res);
}

export async function clearDemoScansRequest(): Promise<ScanRecord[]> {
  const res = await fetch('/api/v1/scans/demo', { method: 'DELETE' });
  const data = await parseJsonOrThrow<{ scans: ScanRecord[] }>(res);
  return data.scans;
}

export async function resetDemoScansRequest(): Promise<ScanRecord[]> {
  const res = await fetch('/api/v1/scans/reset-demo', { method: 'POST' });
  const data = await parseJsonOrThrow<{ scans: ScanRecord[] }>(res);
  return data.scans;
}

export async function fetchSettings(): Promise<SecurityPolicySettings> {
  const res = await fetch('/api/v1/settings');
  const data = await parseJsonOrThrow<{ settings: SecurityPolicySettings }>(res);
  return data.settings;
}

export async function updateSettingsRequest(
  patch: Partial<SecurityPolicySettings>,
): Promise<SecurityPolicySettings> {
  const res = await fetch('/api/v1/settings', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(patch),
  });
  const data = await parseJsonOrThrow<{ settings: SecurityPolicySettings }>(res);
  return data.settings;
}

export async function fetchEvaluations(): Promise<{
  evaluations: EvaluationRun[];
  datasetSize: number;
  caseIds: string[];
}> {
  const res = await fetch('/api/v1/evaluations');
  return parseJsonOrThrow<{ evaluations: EvaluationRun[]; datasetSize: number; caseIds: string[] }>(
    res,
  );
}

export async function runEvaluationRequest(
  caseIds?: string[],
  onProgress?: (completed: number, total: number) => void,
): Promise<EvaluationRun> {
  if (!caseIds || caseIds.length === 0) {
    const res = await fetch('/api/v1/evaluations/run', { method: 'POST' });
    const data = await parseJsonOrThrow<{ evaluation: EvaluationRun }>(res);
    return data.evaluation;
  }

  const results: EvaluationItemResult[] = [];
  const batchSize = 2;
  onProgress?.(0, caseIds.length);

  for (let i = 0; i < caseIds.length; i += batchSize) {
    const batch = caseIds.slice(i, i + batchSize);
    const batchResults = await Promise.all(
      batch.map(async (caseId) => {
        const res = await fetch('/api/v1/evaluations/case', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ caseId }),
        });
        const data = await parseJsonOrThrow<{ result: EvaluationItemResult }>(res);
        return data.result;
      }),
    );
    results.push(...batchResults);
    onProgress?.(results.length, caseIds.length);
  }

  const commitRes = await fetch('/api/v1/evaluations/commit', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ results }),
  });
  const commitData = await parseJsonOrThrow<{ evaluation: EvaluationRun }>(commitRes);
  return commitData.evaluation;
}
