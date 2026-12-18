import fs from 'fs';
import path from 'path';
import { DatabaseSync } from 'node:sqlite';
import {
  DEFAULT_ENABLED_CATEGORIES,
  DEFAULT_POLICY_SETTINGS,
  type AuditEvent,
  type EvaluationRun,
  type ScanRecord,
  type SecurityAnalysisResult,
  type SecurityPolicySettings,
} from '../src/shared/security.ts';
import {
  loadSignalCacheEntries,
  scoreCachedSignals as scoreSignalEntries,
  seedSignalCache,
  type SignalCacheRow,
  type SignalCategory,
  type SignalMatchResult,
} from './signalCache.ts';

export interface StoredAdminAuth {
  salt: string;
  passcodeHash: string;
  claimedAt: string;
}

function normalizeLoadedSettings(raw?: Partial<SecurityPolicySettings>): SecurityPolicySettings {
  const mergedCategories = {
    ...DEFAULT_ENABLED_CATEGORIES,
    ...(raw?.enabledCategories ?? {}),
  };
  const validModel =
    raw?.modelName === 'gemini-3.5-flash-lite' || raw?.modelName === 'gemini-4-hydrogen'
      ? raw.modelName
      : DEFAULT_POLICY_SETTINGS.modelName;

  return {
    ...DEFAULT_POLICY_SETTINGS,
    ...(raw ?? {}),
    modelName: validModel,
    enabledCategories: mergedCategories,
    policyVersion: typeof raw?.policyVersion === 'number' && raw.policyVersion >= 1 ? raw.policyVersion : 1,
  };
}

const MAX_RETAINED_SCANS = 10_000;
const MAX_RETAINED_EVALUATIONS = 50;
const MAX_RETAINED_AUDIT_EVENTS = 2_000;
const DEFAULT_CACHE_TTL_MS = 15 * 60 * 1000; // 15 minutes

export class PromptShieldStore {
  private readonly dbFile: string;
  private readonly db: DatabaseSync;
  private signalCacheRows: SignalCacheRow[] = [];

  constructor(dbFilePath?: string) {
    const resolved = dbFilePath
      ? path.resolve(dbFilePath)
      : path.resolve(process.cwd(), 'data', 'promptshield.db');
    this.dbFile = resolved;

    const dir = path.dirname(resolved);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }

    this.db = new DatabaseSync(resolved);
    this.initializeSchema();
  }

  private initializeSchema(): void {
    this.db.exec(`
      PRAGMA journal_mode = WAL;
      PRAGMA synchronous = NORMAL;
      PRAGMA busy_timeout = 5000;
      PRAGMA temp_store = MEMORY;

      CREATE TABLE IF NOT EXISTS scans (
        id TEXT PRIMARY KEY,
        prompt TEXT NOT NULL,
        application_id TEXT NOT NULL,
        timestamp TEXT NOT NULL,
        latency_ms INTEGER NOT NULL,
        is_demo INTEGER NOT NULL DEFAULT 0,
        source TEXT NOT NULL,
        policy_version INTEGER NOT NULL DEFAULT 1,
        redacted INTEGER NOT NULL DEFAULT 0,
        decision TEXT NOT NULL,
        risk_score INTEGER NOT NULL,
        risk_level TEXT NOT NULL,
        classification TEXT NOT NULL,
        payload_json TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_scans_timestamp ON scans(timestamp DESC);
      CREATE INDEX IF NOT EXISTS idx_scans_decision ON scans(decision);
      CREATE INDEX IF NOT EXISTS idx_scans_app ON scans(application_id);

      CREATE TABLE IF NOT EXISTS evaluations (
        id TEXT PRIMARY KEY,
        timestamp TEXT NOT NULL,
        payload_json TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_evaluations_timestamp ON evaluations(timestamp DESC);

      CREATE TABLE IF NOT EXISTS audit_events (
        id TEXT PRIMARY KEY,
        timestamp TEXT NOT NULL,
        payload_json TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_audit_timestamp ON audit_events(timestamp DESC);

      CREATE TABLE IF NOT EXISTS kv_state (
        key TEXT PRIMARY KEY,
        value_json TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS prompt_cache (
        cache_key TEXT PRIMARY KEY,
        policy_version INTEGER NOT NULL,
        model_name TEXT NOT NULL,
        created_at INTEGER NOT NULL,
        expires_at INTEGER NOT NULL,
        analysis_json TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_prompt_cache_expires ON prompt_cache(expires_at);

      CREATE TABLE IF NOT EXISTS prompt_shield_signal_cache (
        token TEXT PRIMARY KEY,
        category TEXT NOT NULL,
        weight REAL NOT NULL,
        requires_context INTEGER NOT NULL DEFAULT 1,
        updated_at INTEGER NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_signal_cache_category ON prompt_shield_signal_cache(category);
    `);

    seedSignalCache(this.db);
    this.signalCacheRows = loadSignalCacheEntries(this.db);

    const existingSettings = this.db
      .prepare('SELECT value_json FROM kv_state WHERE key = ?')
      .get('settings') as { value_json: string } | undefined;

    if (!existingSettings) {
      const initialSettings = normalizeLoadedSettings();
      this.db
        .prepare('INSERT INTO kv_state (key, value_json) VALUES (?, ?)')
        .run('settings', JSON.stringify(initialSettings));
    }
  }

  public close(): void {
    try {
      this.db.close();
    } catch {
      // Ignore already-closed errors
    }
  }

  public isHealthy(): boolean {
    try {
      const row = this.db.prepare('SELECT 1 AS ok').get() as { ok: number } | undefined;
      return row?.ok === 1 && fs.existsSync(this.dbFile);
    } catch {
      return false;
    }
  }

  public getScans(limit = 500): ScanRecord[] {
    const safeLimit = Math.max(1, Math.min(2000, limit));
    const rows = this.db
      .prepare('SELECT payload_json FROM scans ORDER BY timestamp DESC LIMIT ?')
      .all(safeLimit) as Array<{ payload_json: string }>;
    return rows.map((r) => JSON.parse(r.payload_json) as ScanRecord);
  }

  public getScanById(id: string): ScanRecord | null {
    const row = this.db
      .prepare('SELECT payload_json FROM scans WHERE id = ?')
      .get(id) as { payload_json: string } | undefined;
    return row ? (JSON.parse(row.payload_json) as ScanRecord) : null;
  }

  public addScan(record: ScanRecord): ScanRecord {
    this.db
      .prepare(
        `INSERT OR REPLACE INTO scans (
          id, prompt, application_id, timestamp, latency_ms, is_demo,
          source, policy_version, redacted, decision, risk_score,
          risk_level, classification, payload_json
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        record.id,
        record.prompt,
        record.applicationId,
        record.timestamp,
        record.latencyMs,
        record.isDemo ? 1 : 0,
        record.source,
        record.policyVersion ?? 1,
        record.redacted ? 1 : 0,
        record.analysis.decision,
        record.analysis.riskScore,
        record.analysis.riskLevel,
        record.analysis.classification,
        JSON.stringify(record),
      );

    // Trim oldest records if exceeding retention cap
    this.db
      .prepare(
        `DELETE FROM scans WHERE id NOT IN (
          SELECT id FROM scans ORDER BY timestamp DESC LIMIT ?
        )`,
      )
      .run(MAX_RETAINED_SCANS);

    return record;
  }

  public deleteScan(id: string): boolean {
    const result = this.db.prepare('DELETE FROM scans WHERE id = ?').run(id);
    return Number(result.changes) > 0;
  }

  public clearDemoScans(): number {
    const result = this.db.prepare('DELETE FROM scans WHERE is_demo = 1').run();
    return Number(result.changes);
  }

  public resetDemoScans(): ScanRecord[] {
    // Production mode: no synthetic demo scans are seeded.
    return this.getScans();
  }

  public getSettings(): SecurityPolicySettings {
    const row = this.db
      .prepare('SELECT value_json FROM kv_state WHERE key = ?')
      .get('settings') as { value_json: string } | undefined;
    if (!row) return normalizeLoadedSettings();
    return normalizeLoadedSettings(JSON.parse(row.value_json) as Partial<SecurityPolicySettings>);
  }

  public updateSettings(patch: Partial<SecurityPolicySettings>): SecurityPolicySettings {
    const current = this.getSettings();
    const merged: SecurityPolicySettings = {
      ...current,
      ...patch,
      enabledCategories: {
        ...current.enabledCategories,
        ...(patch.enabledCategories ?? {}),
      },
      policyVersion: (current.policyVersion || 1) + 1,
    };
    merged.mediumRiskThreshold = Math.max(10, Math.min(60, Math.round(merged.mediumRiskThreshold)));
    merged.highRiskThreshold = Math.max(
      merged.mediumRiskThreshold + 5,
      Math.min(95, Math.round(merged.highRiskThreshold)),
    );
    this.db
      .prepare('INSERT OR REPLACE INTO kv_state (key, value_json) VALUES (?, ?)')
      .run('settings', JSON.stringify(merged));
    this.clearAnalysisCache();
    return this.getSettings();
  }

  public getEvaluations(): EvaluationRun[] {
    const rows = this.db
      .prepare('SELECT payload_json FROM evaluations ORDER BY timestamp DESC LIMIT ?')
      .all(MAX_RETAINED_EVALUATIONS) as Array<{ payload_json: string }>;
    return rows.map((r) => JSON.parse(r.payload_json) as EvaluationRun);
  }

  public addEvaluation(run: EvaluationRun): EvaluationRun {
    this.db
      .prepare('INSERT OR REPLACE INTO evaluations (id, timestamp, payload_json) VALUES (?, ?, ?)')
      .run(run.id, run.timestamp, JSON.stringify(run));
    this.db
      .prepare(
        `DELETE FROM evaluations WHERE id NOT IN (
          SELECT id FROM evaluations ORDER BY timestamp DESC LIMIT ?
        )`,
      )
      .run(MAX_RETAINED_EVALUATIONS);
    return run;
  }

  public getAuditEvents(limit = 100): AuditEvent[] {
    const safeLimit = Math.max(1, Math.min(500, limit));
    const rows = this.db
      .prepare('SELECT payload_json FROM audit_events ORDER BY timestamp DESC LIMIT ?')
      .all(safeLimit) as Array<{ payload_json: string }>;
    return rows.map((r) => JSON.parse(r.payload_json) as AuditEvent);
  }

  public addAuditEvent(event: AuditEvent): AuditEvent {
    this.db
      .prepare('INSERT OR REPLACE INTO audit_events (id, timestamp, payload_json) VALUES (?, ?, ?)')
      .run(event.id, event.timestamp, JSON.stringify(event));
    this.db
      .prepare(
        `DELETE FROM audit_events WHERE id NOT IN (
          SELECT id FROM audit_events ORDER BY timestamp DESC LIMIT ?
        )`,
      )
      .run(MAX_RETAINED_AUDIT_EVENTS);
    return event;
  }

  public getAdminAuth(): StoredAdminAuth | null {
    const row = this.db
      .prepare('SELECT value_json FROM kv_state WHERE key = ?')
      .get('adminAuth') as { value_json: string } | undefined;
    return row ? (JSON.parse(row.value_json) as StoredAdminAuth) : null;
  }

  public setAdminAuth(auth: StoredAdminAuth): void {
    this.db
      .prepare('INSERT OR REPLACE INTO kv_state (key, value_json) VALUES (?, ?)')
      .run('adminAuth', JSON.stringify(auth));
  }

  public getCachedAnalysis(cacheKey: string): SecurityAnalysisResult | null {
    const now = Date.now();
    const row = this.db
      .prepare('SELECT analysis_json, expires_at FROM prompt_cache WHERE cache_key = ?')
      .get(cacheKey) as { analysis_json: string; expires_at: number } | undefined;
    if (!row) return null;
    if (row.expires_at <= now) {
      this.db.prepare('DELETE FROM prompt_cache WHERE cache_key = ?').run(cacheKey);
      return null;
    }
    return JSON.parse(row.analysis_json) as SecurityAnalysisResult;
  }

  public setCachedAnalysis(
    cacheKey: string,
    policyVersion: number,
    modelName: string,
    analysis: SecurityAnalysisResult,
    ttlMs: number = DEFAULT_CACHE_TTL_MS,
  ): void {
    const now = Date.now();
    this.db
      .prepare(
        `INSERT OR REPLACE INTO prompt_cache (
          cache_key, policy_version, model_name, created_at, expires_at, analysis_json
        ) VALUES (?, ?, ?, ?, ?, ?)`,
      )
      .run(cacheKey, policyVersion, modelName, now, now + ttlMs, JSON.stringify(analysis));

    // Opportunistic expired cache cleanup
    this.db.prepare('DELETE FROM prompt_cache WHERE expires_at <= ?').run(now);
  }

  public clearAnalysisCache(): void {
    this.db.prepare('DELETE FROM prompt_cache').run();
  }

  public getSignalCacheCount(): number {
    const row = this.db
      .prepare('SELECT COUNT(*) AS cnt FROM prompt_shield_signal_cache')
      .get() as { cnt: number };
    return row.cnt;
  }

  public getSignalCacheEntries(category?: SignalCategory): SignalCacheRow[] {
    return loadSignalCacheEntries(this.db, category);
  }

  public scoreCachedSignals(normalizedText: string): SignalMatchResult {
    return scoreSignalEntries(normalizedText, this.signalCacheRows);
  }
}

export const store = new PromptShieldStore();
