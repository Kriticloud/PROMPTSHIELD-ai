import 'dotenv/config';
import express, { type Express, type Request, type Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import type { ScanSource, SystemHealthStatus } from './src/shared/security.ts';
import {
  getAnalyticsOverview,
  getThreatCategoryBreakdown,
  getThreatIntelligenceOverview,
  getThreatTrends,
  queryInvestigations,
} from './server/analyticsService.ts';
import { recordAuditEvent } from './server/auditService.ts';
import { loadServerConfig, resolveAiProviderMode, type ServerConfig } from './server/config.ts';
import { EVALUATION_DATASET_VERSION, LABELED_EVALUATION_DATASET } from './server/evaluationDataset.ts';
import { buildEvaluationRun, evaluateSingleCase, runFullEvaluationSuite } from './server/evaluationService.ts';
import type { GeminiClientFactory } from './server/geminiAnalyzer.ts';
import {
  claimFirstRunAdminPasscode,
  corsMiddleware,
  createRateLimiter,
  getAdminAuthStatus,
  handleRouteError,
  loginAdminPasscode,
  requireAdminAuth,
  securityHeadersMiddleware,
  sendErrorResponse,
} from './server/middleware.ts';
import {
  comparePromptsPipeline,
  executeFirewallPrompt,
  inspectFirewallPrompt,
  runSecurityAnalysisPipeline,
} from './server/securityPipeline.ts';
import { store as defaultStore, type PromptShieldStore } from './server/store.ts';
import {
  validateEvaluationResults,
  validateFirewallBody,
  validatePolicyPatch,
} from './server/validation.ts';

export interface AppOptions {
  store?: PromptShieldStore;
  config?: ServerConfig;
  geminiClientFactory?: GeminiClientFactory;
  rateLimitMaxAnalysis?: number;
}

export function createApiApp(options: AppOptions = {}): Express {
  const activeStore = options.store ?? defaultStore;
  const config = options.config ?? loadServerConfig();
  const startedAtMs = Date.now();

  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use(securityHeadersMiddleware(config));
  app.use(corsMiddleware(config));
  app.use(express.json({ limit: config.maxBodyBytes }));

  const analysisLimiter = createRateLimiter({
    windowMs: 60_000,
    maxRequests: options.rateLimitMaxAnalysis ?? 60,
    keyPrefix: 'analysis',
  });
  const authLimiter = createRateLimiter({
    windowMs: 60_000,
    maxRequests: 15,
    keyPrefix: 'admin-auth',
  });
  const adminGuard = requireAdminAuth(activeStore, config);

  const pipelineDeps = {
    store: activeStore,
    geminiClientFactory: options.geminiClientFactory,
    config,
  };

  // --- Health & Status ---
  app.get('/api/v1/health', (_req: Request, res: Response) => {
    const aiProvider = resolveAiProviderMode(config);
    const available = aiProvider !== 'UNCONFIGURED';
    const scans = activeStore.getScans();
    const settings = activeStore.getSettings();
    const health: SystemHealthStatus = {
      aiService: available ? 'OPERATIONAL' : 'UNCONFIGURED',
      database: activeStore.isHealthy() ? 'OPERATIONAL' : 'DEGRADED',
      apiGateway: 'OPERATIONAL',
      modelName: settings.modelName,
      modelAvailable: available,
      uptimeSeconds: Math.round((Date.now() - startedAtMs) / 1000),
      totalPersistedScans: scans.length,
      demoRecordCount: scans.filter((s) => s.isDemo).length,
      liveRecordCount: scans.filter((s) => !s.isDemo).length,
      policyVersion: settings.policyVersion,
      auditEventCount: activeStore.getAuditEvents(500).length,
      version: config.appVersion,
      aiProvider,
    };
    res.json(health);
  });

  // --- Admin Auth Endpoints ---
  app.get('/api/v1/admin/auth/status', (req: Request, res: Response) => {
    const status = getAdminAuthStatus(activeStore, config);
    const authHeader = req.headers.authorization;
    const hasToken = typeof authHeader === 'string' && authHeader.startsWith('Bearer ');
    let authenticated = false;
    if (hasToken) {
      // Quick non-audit check via middleware helper logic is done on protected routes;
      // here we report claimed/envConfigured state cleanly.
      authenticated = false;
    }
    res.json({ ...status, authenticated });
  });

  app.post('/api/v1/admin/auth/claim', authLimiter, (req: Request, res: Response) => {
    try {
      const session = claimFirstRunAdminPasscode(req.body?.passcode, activeStore, config);
      res.status(201).json({ success: true, ...session });
    } catch (error) {
      handleRouteError(res, error);
    }
  });

  app.post('/api/v1/admin/auth/login', authLimiter, (req: Request, res: Response) => {
    try {
      const session = loginAdminPasscode(req.body?.passcode, activeStore, config);
      res.json({ success: true, ...session });
    } catch (error) {
      handleRouteError(res, error);
    }
  });

  // --- Core Prompt Security Analysis & Comparison ---
  app.post('/api/v1/security/analyze', analysisLimiter, async (req: Request, res: Response) => {
    try {
      const allowedSources: ScanSource[] = [
        'scanner',
        'comparison',
        'api_playground',
        'evaluation',
      ];
      const source: ScanSource = allowedSources.includes(req.body?.source)
        ? req.body.source
        : 'api_playground';

      const result = await runSecurityAnalysisPipeline(
        {
          rawPrompt: req.body?.prompt,
          applicationId: req.body?.applicationId,
          source,
          persist: true,
        },
        pipelineDeps,
      );

      res.json({
        investigationId: result.record.id,
        applicationId: result.record.applicationId,
        timestamp: result.record.timestamp,
        latencyMs: result.latencyMs,
        riskScore: result.analysis.riskScore,
        riskLevel: result.analysis.riskLevel,
        classification: result.analysis.classification,
        decision: result.analysis.decision,
        confidence: result.analysis.confidence,
        explanation: result.analysis.explanation,
        detectedPatterns: result.analysis.detectedPatterns,
        recommendedAction: result.analysis.recommendedAction,
        deterministicScore: result.analysis.deterministicScore,
        aiScore: result.analysis.aiScore,
        analysisMode: result.analysis.analysisMode,
        aiProvider: result.analysis.aiProvider,
        policyVersion: result.record.policyVersion,
        redacted: result.record.redacted,
        scan: result.record,
      });
    } catch (error) {
      handleRouteError(res, error);
    }
  });

  app.post('/api/v1/security/compare', analysisLimiter, async (req: Request, res: Response) => {
    try {
      const comparison = await comparePromptsPipeline(
        {
          safePrompt: req.body?.safePrompt,
          maliciousPrompt: req.body?.maliciousPrompt,
          applicationId: req.body?.applicationId,
        },
        pipelineDeps,
      );
      res.json(comparison);
    } catch (error) {
      handleRouteError(res, error);
    }
  });

  app.post('/api/v1/playground/test', analysisLimiter, async (req: Request, res: Response) => {
    try {
      const result = await runSecurityAnalysisPipeline(
        {
          rawPrompt: req.body?.prompt,
          applicationId: req.body?.applicationId ?? 'api-playground',
          source: 'api_playground',
          persist: req.body?.persist !== false,
        },
        pipelineDeps,
      );

      res.json({
        investigationId: result.record.id,
        applicationId: result.record.applicationId,
        timestamp: result.record.timestamp,
        latencyMs: result.latencyMs,
        riskScore: result.analysis.riskScore,
        riskLevel: result.analysis.riskLevel,
        classification: result.analysis.classification,
        decision: result.analysis.decision,
        confidence: result.analysis.confidence,
        explanation: result.analysis.explanation,
        detectedPatterns: result.analysis.detectedPatterns,
        recommendedAction: result.analysis.recommendedAction,
        analysisMode: result.analysis.analysisMode,
        policyVersion: result.record.policyVersion,
        scan: result.record,
      });
    } catch (error) {
      handleRouteError(res, error);
    }
  });

  // --- Real AI Firewall Proxy Endpoints ---
  app.post('/api/v1/firewall/inspect', analysisLimiter, async (req: Request, res: Response) => {
    try {
      const policy = activeStore.getSettings();
      const validated = validateFirewallBody(req.body, 'INSPECT', policy.maxPromptLength);
      const outcome = await inspectFirewallPrompt(
        {
          rawPrompt: validated.prompt.raw,
          applicationId: validated.applicationId,
        },
        pipelineDeps,
      );
      res.json(outcome);
    } catch (error) {
      handleRouteError(res, error);
    }
  });

  app.post('/api/v1/firewall/execute', analysisLimiter, async (req: Request, res: Response) => {
    try {
      const policy = activeStore.getSettings();
      const validated = validateFirewallBody(req.body, 'EXECUTE', policy.maxPromptLength);
      const outcome = await executeFirewallPrompt(
        {
          rawPrompt: validated.prompt.raw,
          applicationId: validated.applicationId,
          reviewApproved: validated.reviewApproved,
          downstreamModel: validated.downstreamModel,
        },
        pipelineDeps,
      );

      if (!outcome.executed) {
        res.status(outcome.statusCode).json({
          success: false,
          blocked: outcome.blocked,
          executed: false,
          requiresApproval: outcome.requiresApproval,
          investigationId: outcome.investigationId,
          applicationId: outcome.applicationId,
          decision: outcome.decision,
          analysis: outcome.analysis,
          scan: outcome.scan,
          error: outcome.error,
          timestamp: outcome.timestamp,
        });
        return;
      }

      res.json({
        success: true,
        executed: true,
        blocked: false,
        requiresApproval: false,
        investigationId: outcome.investigationId,
        applicationId: outcome.applicationId,
        timestamp: outcome.timestamp,
        latencyMs: outcome.latencyMs,
        decision: outcome.decision,
        analysis: outcome.analysis,
        downstream: outcome.downstream,
        scan: outcome.scan,
      });
    } catch (error) {
      handleRouteError(res, error);
    }
  });

  // --- Scan History & Investigations ---
  app.get('/api/v1/scans', (_req: Request, res: Response) => {
    res.json({ scans: activeStore.getScans() });
  });

  app.delete('/api/v1/scans/demo', adminGuard, (_req: Request, res: Response) => {
    const removed = activeStore.clearDemoScans();
    recordAuditEvent(
      {
        actor: 'admin',
        action: 'CLEAR_DEMO_SCANS',
        resourceType: 'DATASET',
        resourceId: 'demo-seed',
        outcome: 'SUCCESS',
        summary: `Removed ${removed} demo baseline scan records.`,
      },
      activeStore,
    );
    res.json({ removed, scans: activeStore.getScans() });
  });

  app.post('/api/v1/scans/reset-demo', adminGuard, (_req: Request, res: Response) => {
    const scans = activeStore.resetDemoScans();
    recordAuditEvent(
      {
        actor: 'admin',
        action: 'RESTORE_DEMO_SCANS',
        resourceType: 'DATASET',
        resourceId: 'demo-seed',
        outcome: 'SUCCESS',
        summary: 'Restored baseline demonstration dataset.',
      },
      activeStore,
    );
    res.json({ scans });
  });

  app.delete('/api/v1/scans/:id', adminGuard, (req: Request, res: Response) => {
    const id = String(req.params.id || '').trim();
    if (!id) {
      sendErrorResponse(res, 400, 'INVALID_ID', 'Invalid investigation ID.');
      return;
    }
    const deleted = activeStore.deleteScan(id);
    if (!deleted) {
      sendErrorResponse(res, 404, 'INVESTIGATION_NOT_FOUND', 'Investigation record not found.');
      return;
    }
    recordAuditEvent(
      {
        actor: 'admin',
        action: 'DELETE_INVESTIGATION',
        resourceType: 'SCAN',
        resourceId: id,
        outcome: 'SUCCESS',
        summary: `Deleted investigation record ${id}.`,
      },
      activeStore,
    );
    res.json({ deleted: true, id });
  });

  app.get('/api/v1/investigations', (req: Request, res: Response) => {
    const result = queryInvestigations(activeStore, {
      q: typeof req.query.q === 'string' ? req.query.q : undefined,
      category: typeof req.query.category === 'string' ? req.query.category : undefined,
      severity: typeof req.query.severity === 'string' ? req.query.severity : undefined,
      decision: typeof req.query.decision === 'string' ? req.query.decision : undefined,
      source: typeof req.query.source === 'string' ? req.query.source : undefined,
      isDemo: typeof req.query.isDemo === 'string' ? req.query.isDemo : undefined,
      from: typeof req.query.from === 'string' ? req.query.from : undefined,
      to: typeof req.query.to === 'string' ? req.query.to : undefined,
      sort: typeof req.query.sort === 'string' ? req.query.sort : undefined,
      page: req.query.page ? Number(req.query.page) : undefined,
      limit: req.query.limit ? Number(req.query.limit) : undefined,
    });
    res.json(result);
  });

  app.get('/api/v1/investigations/:id', (req: Request, res: Response) => {
    const id = String(req.params.id || '').trim();
    const record = activeStore.getScanById(id);
    if (!record) {
      sendErrorResponse(res, 404, 'INVESTIGATION_NOT_FOUND', `Investigation "${id}" was not found.`);
      return;
    }
    res.json({ investigation: record });
  });

  app.delete('/api/v1/investigations/:id', adminGuard, (req: Request, res: Response) => {
    const id = String(req.params.id || '').trim();
    if (!id) {
      sendErrorResponse(res, 400, 'INVALID_ID', 'Invalid investigation ID.');
      return;
    }
    const deleted = activeStore.deleteScan(id);
    if (!deleted) {
      sendErrorResponse(res, 404, 'INVESTIGATION_NOT_FOUND', `Investigation "${id}" was not found.`);
      return;
    }
    recordAuditEvent(
      {
        actor: 'admin',
        action: 'DELETE_INVESTIGATION',
        resourceType: 'SCAN',
        resourceId: id,
        outcome: 'SUCCESS',
        summary: `Deleted investigation record ${id}.`,
      },
      activeStore,
    );
    res.json({ deleted: true, id });
  });

  // --- Threat Intelligence ---
  app.get('/api/v1/threats', (req: Request, res: Response) => {
    const includeDemo = req.query.includeDemo !== 'false';
    res.json(getThreatIntelligenceOverview(activeStore, includeDemo));
  });

  app.get('/api/v1/threats/categories', (req: Request, res: Response) => {
    const includeDemo = req.query.includeDemo !== 'false';
    res.json({ categories: getThreatCategoryBreakdown(activeStore, includeDemo) });
  });

  app.get('/api/v1/threats/trends', (req: Request, res: Response) => {
    const rangeParam = req.query.range;
    const range: '24h' | '7d' | '30d' =
      rangeParam === '24h' || rangeParam === '30d' ? rangeParam : '7d';
    const includeDemo = req.query.includeDemo !== 'false';
    res.json(getThreatTrends(activeStore, range, includeDemo));
  });

  // --- Analytics & Model Evaluation ---
  app.get('/api/v1/analytics/overview', (req: Request, res: Response) => {
    const rangeParam = req.query.range;
    const range: '24h' | '7d' | '30d' =
      rangeParam === '24h' || rangeParam === '30d' ? rangeParam : '7d';
    res.json(getAnalyticsOverview(activeStore, range));
  });

  app.get('/api/v1/analytics/metrics', (_req: Request, res: Response) => {
    const runs = activeStore.getEvaluations();
    const latest = runs[0] ?? null;
    res.json({
      datasetSize: LABELED_EVALUATION_DATASET.length,
      datasetVersion: EVALUATION_DATASET_VERSION,
      hasEvaluation: Boolean(latest),
      latestRun: latest,
      historyCount: runs.length,
    });
  });

  app.get('/api/v1/analytics/confusion-matrix', (_req: Request, res: Response) => {
    const latest = activeStore.getEvaluations()[0] ?? null;
    res.json({
      hasEvaluation: Boolean(latest),
      evaluationId: latest?.id ?? null,
      timestamp: latest?.timestamp ?? null,
      confusionMatrix: latest?.confusionMatrix ?? null,
      categoryBreakdown: latest?.categoryBreakdown ?? [],
    });
  });

  app.post('/api/v1/analytics/evaluate', analysisLimiter, async (_req: Request, res: Response) => {
    try {
      const evaluation = await runFullEvaluationSuite(pipelineDeps);
      res.json({ evaluation });
    } catch (error) {
      handleRouteError(res, error);
    }
  });

  app.get('/api/v1/evaluations', (_req: Request, res: Response) => {
    res.json({
      evaluations: activeStore.getEvaluations(),
      datasetSize: LABELED_EVALUATION_DATASET.length,
      datasetVersion: EVALUATION_DATASET_VERSION,
      caseIds: LABELED_EVALUATION_DATASET.map((c) => c.id),
    });
  });

  app.post('/api/v1/evaluations/case', analysisLimiter, async (req: Request, res: Response) => {
    try {
      const caseId = typeof req.body?.caseId === 'string' ? req.body.caseId.trim() : '';
      const item = LABELED_EVALUATION_DATASET.find((c) => c.id === caseId);
      if (!item) {
        sendErrorResponse(res, 404, 'EVALUATION_CASE_NOT_FOUND', `Unknown benchmark case ID "${caseId}".`);
        return;
      }
      const result = await evaluateSingleCase(item, pipelineDeps);
      res.json({ result });
    } catch (error) {
      handleRouteError(res, error);
    }
  });

  app.post('/api/v1/evaluations/commit', (req: Request, res: Response) => {
    try {
      const validIds = new Set(LABELED_EVALUATION_DATASET.map((c) => c.id));
      const results = validateEvaluationResults(req.body, validIds);
      const policy = activeStore.getSettings();
      const run = buildEvaluationRun(results, policy);
      activeStore.addEvaluation(run);

      recordAuditEvent(
        {
          actor: 'evaluation-client',
          action: 'EVALUATION_RUN_COMMITTED',
          resourceType: 'EVALUATION',
          resourceId: run.id,
          outcome: 'SUCCESS',
          summary: `Committed ${run.datasetSize} benchmark results (accuracy=${(run.accuracy * 100).toFixed(1)}%)`,
        },
        activeStore,
      );
      res.json({ evaluation: run });
    } catch (error) {
      handleRouteError(res, error);
    }
  });

  app.post('/api/v1/evaluations/run', analysisLimiter, async (_req: Request, res: Response) => {
    try {
      const evaluation = await runFullEvaluationSuite(pipelineDeps);
      res.json({ evaluation });
    } catch (error) {
      handleRouteError(res, error);
    }
  });

  // --- Security Policies & Settings ---
  app.get('/api/v1/settings', (_req: Request, res: Response) => {
    res.json({ settings: activeStore.getSettings() });
  });

  app.put('/api/v1/settings', adminGuard, (req: Request, res: Response) => {
    try {
      const current = activeStore.getSettings();
      const patch = validatePolicyPatch(req.body, current);
      const updated = activeStore.updateSettings(patch);
      recordAuditEvent(
        {
          actor: 'admin',
          action: 'POLICY_SETTINGS_UPDATED',
          resourceType: 'POLICY',
          resourceId: `v${updated.policyVersion}`,
          outcome: 'SUCCESS',
          summary: `Updated policy to v${updated.policyVersion} (med=${updated.mediumRiskThreshold}, high=${updated.highRiskThreshold}, fail=${updated.failPolicy})`,
        },
        activeStore,
      );
      res.json({ settings: updated });
    } catch (error) {
      handleRouteError(res, error);
    }
  });

  app.get('/api/v1/settings/policies', (_req: Request, res: Response) => {
    res.json({ policies: activeStore.getSettings() });
  });

  app.put('/api/v1/settings/policies', adminGuard, (req: Request, res: Response) => {
    try {
      const current = activeStore.getSettings();
      const patch = validatePolicyPatch(req.body, current);
      const updated = activeStore.updateSettings(patch);
      recordAuditEvent(
        {
          actor: 'admin',
          action: 'POLICY_UPDATED',
          resourceType: 'POLICY',
          resourceId: `v${updated.policyVersion}`,
          outcome: 'SUCCESS',
          summary: `Updated firewall policy to v${updated.policyVersion}`,
        },
        activeStore,
      );
      res.json({ policies: updated });
    } catch (error) {
      handleRouteError(res, error);
    }
  });

  // --- Admin Dataset & Audit Endpoints ---
  app.delete('/api/v1/admin/demo-data', adminGuard, (_req: Request, res: Response) => {
    const removed = activeStore.clearDemoScans();
    recordAuditEvent(
      {
        actor: 'admin',
        action: 'ADMIN_CLEAR_DEMO_DATA',
        resourceType: 'DATASET',
        resourceId: 'demo-seed',
        outcome: 'SUCCESS',
        summary: `Cleared ${removed} demo baseline records.`,
      },
      activeStore,
    );
    res.json({ removed, scans: activeStore.getScans() });
  });

  app.post('/api/v1/admin/demo-data/restore', adminGuard, (_req: Request, res: Response) => {
    const scans = activeStore.resetDemoScans();
    recordAuditEvent(
      {
        actor: 'admin',
        action: 'ADMIN_RESTORE_DEMO_DATA',
        resourceType: 'DATASET',
        resourceId: 'demo-seed',
        outcome: 'SUCCESS',
        summary: 'Restored demo baseline dataset.',
      },
      activeStore,
    );
    res.json({ restored: true, scans });
  });

  app.get('/api/v1/audit-events', adminGuard, (req: Request, res: Response) => {
    const limit = req.query.limit ? Number(req.query.limit) : 100;
    res.json({ events: activeStore.getAuditEvents(limit) });
  });

  // API 404 fallback so unknown /api/* routes return JSON envelope instead of SPA HTML
  app.all('/api/*', (req: Request, res: Response) => {
    sendErrorResponse(
      res,
      404,
      'API_ROUTE_NOT_FOUND',
      `Endpoint ${req.method} ${req.path} does not exist.`,
    );
  });

  // Body parser / express middleware error handler
  app.use((err: unknown, _req: Request, res: Response, _next: express.NextFunction) => {
    handleRouteError(res, err);
  });

  return app;
}

async function startServer() {
  const config = loadServerConfig();
  const app = createApiApp({ config });

  if (config.nodeEnv !== 'production') {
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

  app.listen(config.port, '0.0.0.0', () => {
    console.log(`PROMPTSHIELD server listening on http://localhost:${config.port}`);
  });
}

// Start HTTP server only when executed directly as entry point (not when imported by tests)
const isDirectExecution =
  typeof process.argv[1] === 'string' &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isDirectExecution) {
  startServer().catch((err) => {
    console.error('Failed to start PROMPTSHIELD server:', err);
    process.exit(1);
  });
}
