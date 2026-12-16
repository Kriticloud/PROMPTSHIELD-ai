import crypto from 'crypto';
import type { NextFunction, Request, Response } from 'express';
import { recordAuditEvent } from './auditService.ts';
import type { ServerConfig } from './config.ts';
import type { PromptShieldStore } from './store.ts';
import { ApiError } from './validation.ts';

export interface ErrorEnvelope {
  success: false;
  error: {
    code: string;
    message: string;
  };
  timestamp: string;
}

export function buildErrorEnvelope(code: string, message: string): ErrorEnvelope {
  return {
    success: false,
    error: { code, message },
    timestamp: new Date().toISOString(),
  };
}

export function sendErrorResponse(res: Response, statusCode: number, code: string, message: string): void {
  const safeStatus = statusCode >= 400 && statusCode < 600 ? statusCode : 500;
  res.status(safeStatus).json(buildErrorEnvelope(code, message));
}

export function handleRouteError(res: Response, error: unknown): void {
  if (error instanceof ApiError) {
    sendErrorResponse(res, error.statusCode, error.code, error.message);
    return;
  }
  const errObj = error as { statusCode?: number; status?: number; code?: string; message?: string };
  const status = errObj?.statusCode || errObj?.status || 500;
  if (status === 413 || errObj?.code === 'LIMIT_FILE_SIZE' || (errObj as { type?: string })?.type === 'entity.too.large') {
    sendErrorResponse(res, 413, 'PAYLOAD_TOO_LARGE', 'Request payload exceeds maximum allowed size.');
    return;
  }
  if ((errObj as { type?: string })?.type === 'entity.parse.failed') {
    sendErrorResponse(res, 400, 'INVALID_JSON', 'Request body contains malformed JSON.');
    return;
  }
  const message =
    error instanceof Error && error.message && status < 500
      ? error.message
      : 'Unexpected internal server error.';
  sendErrorResponse(res, status, status >= 500 ? 'INTERNAL_SERVER_ERROR' : 'REQUEST_ERROR', message);
}

export function securityHeadersMiddleware(config: ServerConfig) {
  return (_req: Request, res: Response, next: NextFunction) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    res.setHeader('X-XSS-Protection', '0');
    if (config.nodeEnv === 'production') {
      res.setHeader(
        'Content-Security-Policy',
        "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https:; connect-src 'self'; font-src 'self' data:; object-src 'none'; base-uri 'self'",
      );
    }
    next();
  };
}

export function corsMiddleware(config: ServerConfig) {
  const allowedSet = new Set(config.allowedOrigins.map((o) => o.toLowerCase()));
  return (req: Request, res: Response, next: NextFunction) => {
    const origin = req.headers.origin;
    if (origin) {
      const normalizedOrigin = origin.replace(/\/$/, '').toLowerCase();
      const host = req.headers.host?.toLowerCase();
      const sameHostHttp = host ? `http://${host}` === normalizedOrigin : false;
      const sameHostHttps = host ? `https://${host}` === normalizedOrigin : false;

      if (allowedSet.has(normalizedOrigin) || sameHostHttp || sameHostHttps) {
        res.setHeader('Access-Control-Allow-Origin', origin);
        res.setHeader('Vary', 'Origin');
        res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
        res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
      } else if (req.path.startsWith('/api/')) {
        sendErrorResponse(res, 403, 'CORS_ORIGIN_DENIED', 'Origin is not permitted to access this API.');
        return;
      }
    }

    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  };
}

export interface RateLimiterOptions {
  windowMs: number;
  maxRequests: number;
  keyPrefix: string;
}

export function createRateLimiter(options: RateLimiterOptions) {
  const buckets = new Map<string, number[]>();

  return (req: Request, res: Response, next: NextFunction) => {
    const now = Date.now();
    const clientIp =
      (typeof req.headers['x-forwarded-for'] === 'string'
        ? req.headers['x-forwarded-for'].split(',')[0]?.trim()
        : undefined) ||
      req.ip ||
      'unknown';
    const key = `${options.keyPrefix}:${clientIp}`;

    const timestamps = buckets.get(key) ?? [];
    const cutoff = now - options.windowMs;
    const recent = timestamps.filter((ts) => ts > cutoff);

    res.setHeader('X-RateLimit-Limit', String(options.maxRequests));
    res.setHeader('X-RateLimit-Remaining', String(Math.max(0, options.maxRequests - recent.length - 1)));

    if (recent.length >= options.maxRequests) {
      const oldest = recent[0] ?? now;
      const retryAfterSec = Math.max(1, Math.ceil((oldest + options.windowMs - now) / 1000));
      res.setHeader('Retry-After', String(retryAfterSec));
      res.setHeader('X-RateLimit-Remaining', '0');
      sendErrorResponse(
        res,
        429,
        'RATE_LIMIT_EXCEEDED',
        `Rate limit exceeded. Retry in ${retryAfterSec} second(s).`,
      );
      return;
    }

    recent.push(now);
    buckets.set(key, recent);

    if (buckets.size > 5000) {
      for (const [k, list] of buckets.entries()) {
        if (list.every((ts) => ts <= cutoff)) buckets.delete(k);
      }
      if (buckets.size > 10000) {
        const oldestKey = buckets.keys().next().value;
        if (oldestKey !== undefined) buckets.delete(oldestKey);
      }
    }
    next();
  };
}

// --- Admin Authentication & First-Run Claim ---

const TOKEN_TTL_MS = 8 * 60 * 60 * 1000;

function timingSafeEqualsUtf8(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function hashPasscodeWithSalt(passcode: string, saltHex: string): string {
  return crypto.scryptSync(passcode, saltHex, 64).toString('hex');
}

export function issueAdminToken(sessionSecret: string, ttlMs = TOKEN_TTL_MS): { token: string; expiresAt: string } {
  const exp = Date.now() + ttlMs;
  const payload = Buffer.from(
    JSON.stringify({ sub: 'promptshield-admin', exp, nonce: crypto.randomBytes(8).toString('hex') }),
    'utf8',
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', sessionSecret).update(payload).digest('base64url');
  return {
    token: `${payload}.${sig}`,
    expiresAt: new Date(exp).toISOString(),
  };
}

export function verifyAdminToken(token: string, sessionSecret: string): boolean {
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [payload, providedSig] = parts;
  if (!payload || !providedSig) return false;

  const expectedSig = crypto.createHmac('sha256', sessionSecret).update(payload).digest('base64url');
  if (!timingSafeEqualsUtf8(providedSig, expectedSig)) return false;

  try {
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      sub?: string;
      exp?: number;
    };
    return decoded.sub === 'promptshield-admin' && typeof decoded.exp === 'number' && decoded.exp > Date.now();
  } catch {
    return false;
  }
}

export function getAdminAuthStatus(store: PromptShieldStore, config: ServerConfig) {
  const envConfigured = Boolean(config.adminPasscodeFromEnv);
  const stored = store.getAdminAuth();
  return {
    envConfigured,
    claimed: envConfigured || Boolean(stored),
  };
}

export function claimFirstRunAdminPasscode(
  passcode: unknown,
  store: PromptShieldStore,
  config: ServerConfig,
): { token: string; expiresAt: string } {
  if (config.adminPasscodeFromEnv) {
    throw new ApiError(
      409,
      'ADMIN_ALREADY_CONFIGURED',
      'Admin passcode is configured via server environment. Use /api/v1/admin/auth/login.',
    );
  }
  if (store.getAdminAuth()) {
    throw new ApiError(
      409,
      'ADMIN_ALREADY_CLAIMED',
      'Admin passcode has already been initialized. Use /api/v1/admin/auth/login.',
    );
  }
  if (typeof passcode !== 'string' || passcode.trim().length < 8 || passcode.length > 128) {
    throw new ApiError(
      400,
      'INVALID_PASSCODE',
      'Admin passcode must be between 8 and 128 characters.',
    );
  }

  const salt = crypto.randomBytes(16).toString('hex');
  const passcodeHash = hashPasscodeWithSalt(passcode, salt);
  store.setAdminAuth({
    salt,
    passcodeHash,
    claimedAt: new Date().toISOString(),
  });

  recordAuditEvent(
    {
      actor: 'admin-bootstrap',
      action: 'ADMIN_PASSCODE_CLAIMED',
      resourceType: 'AUTH',
      resourceId: 'admin',
      outcome: 'SUCCESS',
      summary: 'Initial administrative passcode claimed and stored securely.',
    },
    store,
  );

  return issueAdminToken(config.sessionSecret);
}

export function loginAdminPasscode(
  passcode: unknown,
  store: PromptShieldStore,
  config: ServerConfig,
): { token: string; expiresAt: string } {
  if (typeof passcode !== 'string' || !passcode) {
    throw new ApiError(400, 'INVALID_PASSCODE', 'Passcode is required.');
  }

  if (config.adminPasscodeFromEnv) {
    if (!timingSafeEqualsUtf8(passcode, config.adminPasscodeFromEnv)) {
      recordAuditEvent(
        {
          actor: 'admin-login',
          action: 'ADMIN_LOGIN_FAILED',
          resourceType: 'AUTH',
          resourceId: 'admin',
          outcome: 'DENIED',
          summary: 'Invalid admin passcode attempt.',
        },
        store,
      );
      throw new ApiError(401, 'INVALID_CREDENTIALS', 'Invalid administrative passcode.');
    }
    recordAuditEvent(
      {
        actor: 'admin-login',
        action: 'ADMIN_LOGIN_SUCCESS',
        resourceType: 'AUTH',
        resourceId: 'admin',
        outcome: 'SUCCESS',
        summary: 'Administrative session token issued.',
      },
      store,
    );
    return issueAdminToken(config.sessionSecret);
  }

  const stored = store.getAdminAuth();
  if (!stored) {
    throw new ApiError(
      409,
      'ADMIN_UNCLAIMED',
      'Administrative passcode has not been initialized yet. Call /api/v1/admin/auth/claim first.',
    );
  }

  const candidateHash = hashPasscodeWithSalt(passcode, stored.salt);
  if (!timingSafeEqualsUtf8(candidateHash, stored.passcodeHash)) {
    recordAuditEvent(
      {
        actor: 'admin-login',
        action: 'ADMIN_LOGIN_FAILED',
        resourceType: 'AUTH',
        resourceId: 'admin',
        outcome: 'DENIED',
        summary: 'Invalid admin passcode attempt.',
      },
      store,
    );
    throw new ApiError(401, 'INVALID_CREDENTIALS', 'Invalid administrative passcode.');
  }

  recordAuditEvent(
    {
      actor: 'admin-login',
      action: 'ADMIN_LOGIN_SUCCESS',
      resourceType: 'AUTH',
      resourceId: 'admin',
      outcome: 'SUCCESS',
      summary: 'Administrative session token issued.',
    },
    store,
  );
  return issueAdminToken(config.sessionSecret);
}

export function requireAdminAuth(store: PromptShieldStore, config: ServerConfig) {
  return (req: Request, res: Response, next: NextFunction) => {
    const authHeader = req.headers.authorization;
    const token =
      typeof authHeader === 'string' && authHeader.startsWith('Bearer ')
        ? authHeader.slice(7).trim()
        : '';

    if (!token || !verifyAdminToken(token, config.sessionSecret)) {
      recordAuditEvent(
        {
          actor: req.ip || 'anonymous',
          action: 'ADMIN_ACCESS_DENIED',
          resourceType: 'AUTH',
          resourceId: req.path,
          outcome: 'DENIED',
          summary: `Unauthorized access attempt to ${req.method} ${req.path}`,
        },
        store,
      );
      sendErrorResponse(
        res,
        401,
        'ADMIN_AUTH_REQUIRED',
        'Administrative authentication is required for this operation.',
      );
      return;
    }
    next();
  };
}
