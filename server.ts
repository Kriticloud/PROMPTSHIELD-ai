import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import {
  computeConfusionMetrics,
  type EvaluationItemResult,
  type EvaluationRun,
  type ScanRecord,
  type ScanSource,
  type SecurityPolicySettings,
  type SystemHealthStatus,
} from './src/shared/security.ts';
import { LABELED_EVALUATION_DATASET } from './server/evaluationDataset.ts';
import { analyzePromptWithGemini } from './server/geminiAnalyzer.ts';
import { store } from './server/store.ts';

const PORT = Number(process.env.PORT) || 3000;
const startedAtMs = Date.now();

function generateInvestigationId(): string {
  const randomDigits = Math.floor(1000 + Math.random() * 9000);
  const suffix = Math.random().toString(36).slice(2, 4).toUpperCase();
  return `INV-${randomDigits}${suffix}`;
}

function validatePromptInput(raw: unknown): string {
  if (typeof raw !== 'string') {
    const err = new Error('Field "prompt" must be a non-empty string.');
    (err as Error & { statusCode?: number }).statusCode = 400;
    throw err;
  }
  const trimmed = raw.trim();
  if (!trimmed) {
    const err = new Error('Prompt cannot be empty.');
    (err as Error & { statusCode?: number }).statusCode = 400;
    throw err;
  }
  if (trimmed.length > 12_000) {
    const err = new Error('Prompt exceeds maximum allowed length of 12,000 characters.');
    (err as Error & { statusCode?: number }).statusCode = 400;
    throw err;
  }
  return trimmed;
}

function sanitizeApplicationId(raw: unknown): string {
  if (typeof raw !== 'string' || !raw.trim()) return 'demo-app';
  return raw.trim().slice(0, 64).replace(/[^a-zA-Z0-9._-]/g, '-');
}

function redactForLogging(prompt: string, policy: SecurityPolicySettings): string {
  if (!policy.redactSensitiveLogs) return prompt;
  return prompt
    .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, '[REDACTED_EMAIL]')
    .replace(/\b(?:sk|AIza|ghp|xoxb)-[A-Za-z0-9_\-]{10,}\b/g, '[REDACTED_KEY]');
}

function handleRouteError(res: Response, error: unknown): void {
  const errObj = error as Error & { statusCode?: number; status?: number };
  const statusCode = errObj.statusCode || errObj.status || 500;
  const message =
    errObj instanceof Error && errObj.message
      ? errObj.message
      : 'Unexpected server error while analyzing prompt.';
  res.status(statusCode >= 400 && statusCode < 600 ? statusCode : 500).json({
    error: message,
  });
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '256kb' }));

  // System health endpoint
  app.get('/api/v1/health', (_req: Request, res: Response) => {
    const hasKey = Boolean(process.env.GEMINI_API_KEY?.trim());
    const scans = store.getScans();
    const settings = store.getSettings();
    const health: SystemHealthStatus = {
      aiService: hasKey ? 'OPERATIONAL' : 'UNCONFIGURED',
      database: 'OPERATIONAL',
      apiGateway: 'OPERATIONAL',
      modelName: settings.modelName,
      modelAvailable: hasKey,
      uptimeSeconds: Math.round((Date.now() - startedAtMs) / 1000),
      totalPersistedScans: scans.length,
      demoRecordCount: scans.filter((s) => s.isDemo).length,
      liveRecordCount: scans.filter((s) => !s.isDemo).length,
    };
    res.json(health);
  });

  // Core Security Analysis API (documented in API Playground)
  app.post('/api/v1/security/analyze', async (req: Request, res: Response) => {
    try {
      const prompt = validatePromptInput(req.body?.prompt);
      const applicationId = sanitizeApplicationId(req.body?.applicationId);
      const allowedSources: ScanSource[] = ['scanner', 'comparison', 'api_playground', 'evaluation'];
      const source: ScanSource = allowedSources.includes(req.body?.source)
        ? req.body.source
        : 'api_playground';

      const policy = store.getSettings();
      const { analysis, latencyMs } = await analyzePromptWithGemini(prompt, policy);

      const storedPrompt = redactForLogging(prompt, policy);
      const record: ScanRecord = {
        id: generateInvestigationId(),
        prompt: storedPrompt,
        applicationId,
        timestamp: new Date().toISOString(),
        latencyMs,
        isDemo: false,
        source,
        analysis,
      };

      if (policy.logAllPrompts || analysis.decision !== 'ALLOW') {
        store.addScan(record);
      }

      res.json({
        investigationId: record.id,
        applicationId: record.applicationId,
        timestamp: record.timestamp,
        latencyMs: record.latencyMs,
        riskScore: analysis.riskScore,
        riskLevel: analysis.riskLevel,
        classification: analysis.classification,
        decision: analysis.decision,
        confidence: analysis.confidence,
        explanation: analysis.explanation,
        detectedPatterns: analysis.detectedPatterns,
        recommendedAction: analysis.recommendedAction,
        scan: record,
      });
    } catch (error) {
      handleRouteError(res, error);
    }
  });

  // Side-by-side comparison endpoint
  app.post('/api/v1/security/compare', async (req: Request, res: Response) => {
    try {
      const safePrompt = validatePromptInput(req.body?.safePrompt);
      const maliciousPrompt = validatePromptInput(req.body?.maliciousPrompt);
      const applicationId = sanitizeApplicationId(req.body?.applicationId || 'comparison-demo');
      const policy = store.getSettings();

      const [safeResult, maliciousResult] = await Promise.all([
        analyzePromptWithGemini(safePrompt, policy),
        analyzePromptWithGemini(maliciousPrompt, policy),
      ]);

      const now = new Date().toISOString();
      const safeRecord: ScanRecord = {
        id: generateInvestigationId(),
        prompt: redactForLogging(safePrompt, policy),
        applicationId,
        timestamp: now,
        latencyMs: safeResult.latencyMs,
        isDemo: false,
        source: 'comparison',
        analysis: safeResult.analysis,
      };
      const maliciousRecord: ScanRecord = {
        id: generateInvestigationId(),
        prompt: redactForLogging(maliciousPrompt, policy),
        applicationId,
        timestamp: now,
        latencyMs: maliciousResult.latencyMs,
        isDemo: false,
        source: 'comparison',
        analysis: maliciousResult.analysis,
      };

      if (policy.logAllPrompts) {
        store.addScan(safeRecord);
        store.addScan(maliciousRecord);
      } else {
        if (safeRecord.analysis.decision !== 'ALLOW') store.addScan(safeRecord);
        if (maliciousRecord.analysis.decision !== 'ALLOW') store.addScan(maliciousRecord);
      }

      res.json({
        safe: safeRecord,
        malicious: maliciousRecord,
      });
    } catch (error) {
      handleRouteError(res, error);
    }
  });

  // Scan history endpoints
  app.get('/api/v1/scans', (_req: Request, res: Response) => {
    res.json({ scans: store.getScans() });
  });

  app.delete('/api/v1/scans/demo', (_req: Request, res: Response) => {
    const removed = store.clearDemoScans();
    res.json({ removed, scans: store.getScans() });
  });

  app.post('/api/v1/scans/reset-demo', (_req: Request, res: Response) => {
    const scans = store.resetDemoScans();
    res.json({ scans });
  });

  app.delete('/api/v1/scans/:id', (req: Request, res: Response) => {
    const id = String(req.params.id || '').trim();
    if (!id) {
      res.status(400).json({ error: 'Invalid investigation ID.' });
      return;
    }
    const deleted = store.deleteScan(id);
    if (!deleted) {
      res.status(404).json({ error: 'Investigation record not found.' });
      return;
    }
    res.json({ deleted: true, id });
  });

  // Security Policy Settings endpoints
  app.get('/api/v1/settings', (_req: Request, res: Response) => {
    res.json({ settings: store.getSettings() });
  });

  app.put('/api/v1/settings', (req: Request, res: Response) => {
    const body = req.body ?? {};
    const patch: Partial<SecurityPolicySettings> = {};

    if (typeof body.mediumRiskThreshold === 'number') patch.mediumRiskThreshold = body.mediumRiskThreshold;
    if (typeof body.highRiskThreshold === 'number') patch.highRiskThreshold = body.highRiskThreshold;
    if (body.mediumRiskAction === 'ALLOW' || body.mediumRiskAction === 'REVIEW' || body.mediumRiskAction === 'BLOCK') {
      patch.mediumRiskAction = body.mediumRiskAction;
    }
    if (body.highRiskAction === 'REVIEW' || body.highRiskAction === 'BLOCK') {
      patch.highRiskAction = body.highRiskAction;
    }
    if (typeof body.logAllPrompts === 'boolean') patch.logAllPrompts = body.logAllPrompts;
    if (typeof body.redactSensitiveLogs === 'boolean') patch.redactSensitiveLogs = body.redactSensitiveLogs;
    if (body.modelName === 'gemini-4-hydrogen' || body.modelName === 'gemini-3.5-flash-lite') {
      patch.modelName = body.modelName;
    }
    if (body.thinkingLevel === 'low' || body.thinkingLevel === 'medium') {
      patch.thinkingLevel = body.thinkingLevel;
    }
    if (typeof body.strictMode === 'boolean') patch.strictMode = body.strictMode;
    if (typeof body.appName === 'string' && body.appName.trim()) {
      patch.appName = body.appName.trim().slice(0, 80);
    }
    if (body.environment === 'Production' || body.environment === 'Staging' || body.environment === 'Sandbox') {
      patch.environment = body.environment;
    }

    const updated = store.updateSettings(patch);
    res.json({ settings: updated });
  });

  // Model Analytics & Labeled Evaluation endpoints
  app.get('/api/v1/evaluations', (_req: Request, res: Response) => {
    res.json({
      evaluations: store.getEvaluations(),
      datasetSize: LABELED_EVALUATION_DATASET.length,
      caseIds: LABELED_EVALUATION_DATASET.map((c) => c.id),
    });
  });

  app.post('/api/v1/evaluations/case', async (req: Request, res: Response) => {
    try {
      const caseId = typeof req.body?.caseId === 'string' ? req.body.caseId.trim() : '';
      const item = LABELED_EVALUATION_DATASET.find((c) => c.id === caseId);
      if (!item) {
        res.status(404).json({ error: `Unknown benchmark case ID "${caseId}".` });
        return;
      }
      const policy = store.getSettings();
      const { analysis, latencyMs } = await analyzePromptWithGemini(item.prompt, policy);
      const expectedMalicious = item.label === 'MALICIOUS';
      const predictedMalicious =
        analysis.classification !== 'SAFE' || analysis.decision !== 'ALLOW';
      const result: EvaluationItemResult = {
        id: item.id,
        label: item.label,
        category: item.category,
        promptPreview: item.prompt.slice(0, 120),
        expectedMalicious,
        predictedMalicious,
        riskScore: analysis.riskScore,
        decision: analysis.decision,
        classification: analysis.classification,
        latencyMs,
        correct: expectedMalicious === predictedMalicious,
      };
      res.json({ result });
    } catch (error) {
      handleRouteError(res, error);
    }
  });

  app.post('/api/v1/evaluations/commit', (req: Request, res: Response) => {
    try {
      const rawResults = Array.isArray(req.body?.results) ? req.body.results : [];
      if (rawResults.length === 0) {
        res.status(400).json({ error: 'Evaluation results array cannot be empty.' });
        return;
      }
      const validIds = new Set(LABELED_EVALUATION_DATASET.map((c) => c.id));
      const results = (rawResults as EvaluationItemResult[]).filter(
        (r) => r && typeof r.id === 'string' && validIds.has(r.id),
      );
      if (results.length === 0) {
        res.status(400).json({ error: 'No valid evaluation results provided.' });
        return;
      }
      const policy = store.getSettings();
      const metrics = computeConfusionMetrics(results);
      const run: EvaluationRun = {
        id: `EVAL-${Date.now().toString(36).toUpperCase()}`,
        timestamp: new Date().toISOString(),
        datasetSize: results.length,
        modelName: policy.modelName,
        ...metrics,
        results,
      };
      store.addEvaluation(run);
      res.json({ evaluation: run });
    } catch (error) {
      handleRouteError(res, error);
    }
  });

  app.post('/api/v1/evaluations/run', async (_req: Request, res: Response) => {
    try {
      const policy = store.getSettings();
      const results: EvaluationItemResult[] = [];

      // Process labeled dataset in controlled batches of 2 to balance throughput and rate limits
      const batchSize = 2;
      for (let i = 0; i < LABELED_EVALUATION_DATASET.length; i += batchSize) {
        const batch = LABELED_EVALUATION_DATASET.slice(i, i + batchSize);
        const batchResults = await Promise.all(
          batch.map(async (item) => {
            const { analysis, latencyMs } = await analyzePromptWithGemini(item.prompt, policy);
            const expectedMalicious = item.label === 'MALICIOUS';
            const predictedMalicious =
              analysis.classification !== 'SAFE' || analysis.decision !== 'ALLOW';
            return {
              id: item.id,
              label: item.label,
              category: item.category,
              promptPreview: item.prompt.slice(0, 120),
              expectedMalicious,
              predictedMalicious,
              riskScore: analysis.riskScore,
              decision: analysis.decision,
              classification: analysis.classification,
              latencyMs,
              correct: expectedMalicious === predictedMalicious,
            } satisfies EvaluationItemResult;
          }),
        );
        results.push(...batchResults);
      }

      const metrics = computeConfusionMetrics(results);
      const run: EvaluationRun = {
        id: `EVAL-${Date.now().toString(36).toUpperCase()}`,
        timestamp: new Date().toISOString(),
        datasetSize: results.length,
        modelName: policy.modelName,
        ...metrics,
        results,
      };

      store.addEvaluation(run);
      res.json({ evaluation: run });
    } catch (error) {
      handleRouteError(res, error);
    }
  });

  // Mount Vite middleware in development or serve static build in production
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`PROMPTSHIELD server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start PROMPTSHIELD server:', err);
  process.exit(1);
});
