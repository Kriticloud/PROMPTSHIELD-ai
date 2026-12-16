import crypto from 'crypto';
import type { AiProviderMode } from '../src/shared/security.ts';

export type AllowedGeminiModel = 'gemini-3.5-flash-lite' | 'gemini-4-hydrogen';
export type GeminiModeConfig = 'auto' | 'mock' | 'live';

export const ALLOWED_GEMINI_MODELS: ReadonlySet<AllowedGeminiModel> = new Set([
  'gemini-3.5-flash-lite',
  'gemini-4-hydrogen',
]);

export interface ServerConfig {
  port: number;
  nodeEnv: string;
  appVersion: string;
  appUrl: string;
  allowedOrigins: string[];
  geminiTimeoutMs: number;
  defaultModel: AllowedGeminiModel;
  geminiMode: GeminiModeConfig;
  adminPasscodeFromEnv: string | null;
  sessionSecret: string;
  maxBodyBytes: string;
}

const runtimeEphemeralSessionSecret = crypto.randomBytes(32).toString('hex');

export function loadServerConfig(): ServerConfig {
  const port = Number(process.env.PORT) || 3000;
  const nodeEnv = process.env.NODE_ENV || 'development';
  const appUrl = (process.env.APP_URL || '').trim();
  const extraOrigins = (process.env.ALLOWED_ORIGINS || '')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);

  const allowedOrigins = Array.from(
    new Set([
      `http://localhost:${port}`,
      `http://127.0.0.1:${port}`,
      ...(appUrl && appUrl !== 'MY_APP_URL' ? [appUrl.replace(/\/$/, '')] : []),
      ...extraOrigins,
    ]),
  );

  const rawTimeout = Number(process.env.GEMINI_TIMEOUT_MS);
  const geminiTimeoutMs =
    Number.isFinite(rawTimeout) && rawTimeout >= 3000 && rawTimeout <= 90000
      ? Math.round(rawTimeout)
      : 35000;

  const envModel = (process.env.GEMINI_MODEL || '').trim();
  const defaultModel: AllowedGeminiModel = ALLOWED_GEMINI_MODELS.has(
    envModel as AllowedGeminiModel,
  )
    ? (envModel as AllowedGeminiModel)
    : 'gemini-3.5-flash-lite';

  const rawMode = (process.env.GEMINI_MODE || 'auto').trim().toLowerCase();
  const geminiMode: GeminiModeConfig =
    rawMode === 'mock' || rawMode === 'live' ? rawMode : 'auto';

  const rawPasscode = (process.env.PROMPTSHIELD_ADMIN_PASSCODE || '').trim();
  const envSessionSecret = (process.env.SESSION_SECRET || '').trim();

  return {
    port,
    nodeEnv,
    appVersion: '1.1.0',
    appUrl,
    allowedOrigins,
    geminiTimeoutMs,
    defaultModel,
    geminiMode,
    adminPasscodeFromEnv: rawPasscode.length > 0 ? rawPasscode : null,
    sessionSecret: envSessionSecret.length >= 16 ? envSessionSecret : runtimeEphemeralSessionSecret,
    maxBodyBytes: '256kb',
  };
}

export function getGeminiApiKey(): string | null {
  const key = (process.env.GEMINI_API_KEY || '').trim();
  if (!key || key === 'MY_GEMINI_API_KEY') return null;
  return key;
}

export function resolveAiProviderMode(config: ServerConfig = loadServerConfig()): AiProviderMode {
  if (config.geminiMode === 'mock') return 'MOCK_DEV';
  const hasKey = Boolean(getGeminiApiKey());
  if (config.geminiMode === 'live') {
    return hasKey ? 'LIVE_GEMINI' : 'UNCONFIGURED';
  }
  // auto mode: use live Gemini whenever GEMINI_API_KEY is present;
  // automatically use mock provider in development/test without requiring credentials.
  if (hasKey) return 'LIVE_GEMINI';
  return config.nodeEnv !== 'production' ? 'MOCK_DEV' : 'UNCONFIGURED';
}

export function isAllowedGeminiModel(model: unknown): model is AllowedGeminiModel {
  return typeof model === 'string' && ALLOWED_GEMINI_MODELS.has(model as AllowedGeminiModel);
}
