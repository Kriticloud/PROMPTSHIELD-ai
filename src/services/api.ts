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
  deterministicScore?: number;
  aiScore?: number | null;
  analysisMode?: SecurityAnalysisResult['analysisMode'];
  policyVersion?: number;
  redacted?: boolean;
  scan: ScanRecord;
}

export interface AdminAuthStatus {
  envConfigured: boolean;
  claimed: boolean;
  authenticated: boolean;
}

export class ApiClientError extends Error {
  public readonly status: number;
  public readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = 'ApiClientError';
    this.status = status;
    this.code = code;
  }
}

// Held strictly in JS runtime memory (never localStorage/sessionStorage)
let inMemoryAdminToken: string | null = null;

export function setAdminSessionToken(token: string | null): void {
  inMemoryAdminToken = token;
}

export function hasAdminSessionToken(): boolean {
  return Boolean(inMemoryAdminToken);
}

function buildAuthHeaders(extra?: Record<string, string>): Record<string, string> {
  const headers: Record<string, string> = { ...(extra ?? {}) };
  if (inMemoryAdminToken) {
    headers.Authorization = `Bearer ${inMemoryAdminToken}`;
  }
  return headers;
}

async function parseJsonOrThrow<T>(res: Response): Promise<T> {
  const data = (await res.json().catch(() => null)) as
    | { error?: string | { code?: string; message?: string } }
    | T
    | null;

  if (!res.ok) {
    let code = `HTTP_${res.status}`;
    let message = `Request failed with HTTP ${res.status}`;

    if (data && typeof data === 'object' && 'error' in data) {
      const errField = (data as { error?: unknown }).error;
      if (typeof errField === 'string') {
        message = errField;
      } else if (errField && typeof errField === 'object') {
        const obj = errField as { code?: unknown; message?: unknown };
        if (typeof obj.code === 'string') code = obj.code;
        if (typeof obj.message === 'string') message = obj.message;
      }
    }

    if (res.status === 401 && code === 'ADMIN_AUTH_REQUIRED') {
      inMemoryAdminToken = null;
    }

    throw new ApiClientError(res.status, code, message);
  }

  if (!data) {
    throw new ApiClientError(res.status, 'EMPTY_RESPONSE', 'Server returned an empty response.');
  }
  return data as T;
}

export async function fetchHealth(): Promise<SystemHealthStatus> {
  const res = await fetch('/api/v1/health');
  return parseJsonOrThrow<SystemHealthStatus>(res);
}

export async function fetchAdminAuthStatus(): Promise<AdminAuthStatus> {
  const res = await fetch('/api/v1/admin/auth/status', {
    headers: buildAuthHeaders(),
  });
  return parseJsonOrThrow<AdminAuthStatus>(res);
}

export async function claimAdminPasscodeRequest(passcode: string): Promise<{ token: string; expiresAt: string }> {
  const res = await fetch('/api/v1/admin/auth/claim', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ passcode }),
  });
  const data = await parseJsonOrThrow<{ token: string; expiresAt: string }>(res);
  inMemoryAdminToken = data.token;
  return data;
}

export async function loginAdminPasscodeRequest(passcode: string): Promise<{ token: string; expiresAt: string }> {
  const res = await fetch('/api/v1/admin/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ passcode }),
  });
  const data = await parseJsonOrThrow<{ token: string; expiresAt: string }>(res);
  inMemoryAdminToken = data.token;
  return data;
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
    headers: buildAuthHeaders(),
  });
  await parseJsonOrThrow<{ deleted: boolean }>(res);
}

export async function clearDemoScansRequest(): Promise<ScanRecord[]> {
  const res = await fetch('/api/v1/scans/demo', {
    method: 'DELETE',
    headers: buildAuthHeaders(),
  });
  const data = await parseJsonOrThrow<{ scans: ScanRecord[] }>(res);
  return data.scans;
}

export async function resetDemoScansRequest(): Promise<ScanRecord[]> {
  const res = await fetch('/api/v1/scans/reset-demo', {
    method: 'POST',
    headers: buildAuthHeaders(),
  });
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
    headers: buildAuthHeaders({ 'Content-Type': 'application/json' }),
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
