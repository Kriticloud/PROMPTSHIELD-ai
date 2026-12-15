import crypto from 'crypto';

export type AllowedGeminiModel = 'gemini-4-hydrogen' | 'gemini-3.5-flash-lite';

export const ALLOWED_GEMINI_MODELS: ReadonlySet<AllowedGeminiModel> = new Set([
  'gemini-4-hydrogen',
  'gemini-3.5-flash-lite',
]);

export interface ServerConfig {
  port: number;
  nodeEnv: string;
  appVersion: string;
  appUrl: string;
  allowedOrigins: string[];
  geminiTimeoutMs: number;
  defaultModel: AllowedGeminiModel;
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
    : 'gemini-4-hydrogen';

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

export function isAllowedGeminiModel(model: unknown): model is AllowedGeminiModel {
  return typeof model === 'string' && ALLOWED_GEMINI_MODELS.has(model as AllowedGeminiModel);
}
