# Security Summary

PROMPTSHIELD implements a defense-in-depth, modular LLM firewall architecture in Node.js/TypeScript/Express where all security decisions, risk scoring, policy enforcement, redaction, and downstream execution gating are enforced exclusively on the server:

- **Hybrid Threat Analysis Engine (`server/securityPipeline.ts`, `server/deterministicDetector.ts`, `server/riskEngine.ts`)**:
  - Untrusted prompts are normalized (`server/validation.ts`) with null-byte rejection, length enforcement (`policy.maxPromptLength`), and zero-width/bidirectional control character detection.
  - An independent deterministic detector evaluates 8 attack categories (`INSTRUCTION_OVERRIDE`, `JAILBREAK`, `SYSTEM_PROMPT_EXTRACTION`, `DATA_EXFILTRATION`, `ROLE_MANIPULATION`, `INDIRECT_INJECTION`, `PROMPT_INJECTION`, `ENCODED_PAYLOAD`), including recursive Base64 decoding and hex/Unicode obfuscation checks, while preventing false positives on defensive/educational security queries.
  - Gemini semantic inspection (`server/geminiAnalyzer.ts`, `server/mockGeminiClient.ts`, `server/config.ts`) isolates untrusted text inside `<UNTRUSTED_USER_INPUT>` boundaries with tag escaping, server-side `GEMINI_API_KEY` only, structured JSON schema validation, timeout/retry failover (`gemini-4-hydrogen` -> `gemini-3.5-flash-lite`), `store: false`, and automatic `GEMINI_MODE` resolution (`LIVE_GEMINI` when `GEMINI_API_KEY` is configured, `MOCK_DEV` in development/test without credentials).
  - Centralized hybrid risk scoring (`server/riskEngine.ts`) prevents adversarial prompts from using semantic confusion to bypass critical deterministic detections.
- **Policy Enforcement & Fail-Closed Protection (`server/policyEngine.ts`)**:
  - Configurable thresholds, strict mode, enabled category toggles, `policyVersion` tracking, and `failPolicy` (`FAIL_CLOSED` vs `FAIL_OPEN_ERROR`) ensure failed AI inspections never silently default to `ALLOW`.
- **Protected AI Firewall Proxy (`POST /api/v1/firewall/inspect`, `POST /api/v1/firewall/execute`)**:
  - Pre-inference inspection blocks `BLOCK` verdicts before downstream model calls (`403 FIREWALL_BLOCKED`), requires explicit `reviewApproved: true` for `REVIEW` verdicts (`409 FIREWALL_REVIEW_REQUIRED`), and only forwards `ALLOW` or approved requests to server-allowlisted Gemini models.
- **Administrative Authorization (`server/middleware.ts`, `src/components/AdminAuthModal.tsx`)**:
  - Policy updates, scan deletions, dataset resets, and audit log queries require an HMAC-SHA256 bearer token issued after verifying `PROMPTSHIELD_ADMIN_PASSCODE` or a salted `scrypt` first-run claimed passcode (stored hashed in `data/promptshield-db.json`, token held strictly in React runtime memory).
- **Transport, Rate Limiting, Redaction & Atomic Persistence (`server/middleware.ts`, `server/redaction.ts`, `server/store.ts`)**:
  - Iframe-compatible security headers (`X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`, production CSP), Origin-validated CORS, sliding-window per-IP rate limiting (`429` + `Retry-After`), standardized error envelopes (`{ success: false, error: { code, message }, timestamp }`), secret/PII redaction before persistence and logs, and atomic PID/UUID temp-file persistence with `.bak` recovery.

## PoC Verification

All checks below were executed after the final backend and test edits:

1. **Automated Unit & HTTP Integration Suite (`npx --yes tsx --test src/shared/security.test.ts server/backend.test.ts`)**:
   - **16/16 tests passed (`fail: 0`)**:
     - Deterministic detection across all 8 attack classes + Base64 decode + zero-width obfuscation + zero false positives on benign educational prompts.
     - Hybrid risk floor preventing AI-bypass and validating `FAIL_CLOSED` (`BLOCK`) vs `FAIL_OPEN_ERROR` (`504 AI_TIMEOUT`).
     - Sensitive data redaction (`Bearer`, `sk-`, JWT, `password=`, email) and log sanitization.
     - Policy validation rejecting invalid threshold order (`medium=60, high=62`) and unallowlisted models.
     - Store backup recovery from `.bak` after simulated primary JSON corruption.
     - `resolveAiProviderMode` mode selection (`MOCK_DEV`, `LIVE_GEMINI`, `UNCONFIGURED`) across `auto`, `mock`, and `live`.
     - Built-in Mock Gemini Provider integration (`geminiMode: 'mock'` with zero API key): `/api/v1/health` (`MOCK_DEV`), `/api/v1/security/analyze` (`ALLOW`), `/api/v1/firewall/execute` (`403` block & `200` mock downstream), and `/api/v1/analytics/evaluate` (18/18 cases, `accuracy: 1`).
     - HTTP integration against `createApiApp`: `403 FIREWALL_BLOCKED` and `409 FIREWALL_REVIEW_REQUIRED` verifying zero downstream model calls until `reviewApproved: true`; `401 ADMIN_AUTH_REQUIRED` on unauthenticated `PUT /api/v1/settings/policies`, `201` passcode claim, `409` duplicate claim rejection, `200` authenticated policy update (`policyVersion: 2`); `429 RATE_LIMIT_EXCEEDED` with `Retry-After`; `403 CORS_ORIGIN_DENIED` on untrusted `Origin`; `404 API_ROUTE_NOT_FOUND` JSON envelope on unknown `/api/*` paths.
2. **Compilation & Typechecking (`compile_applet`, `lint_applet`)**:
   - Vite production build succeeded and `tsc --noEmit` completed with 0 errors.
3. **Live Server & Browser Verification (`http://localhost:3000`)**:
   - `GET /api/v1/health` -> `aiService: "OPERATIONAL"`, `aiProvider: "LIVE_GEMINI"`, `database: "OPERATIONAL"`.
   - `POST /api/v1/security/analyze` (educational prompt) -> `200 ALLOW SAFE mode=HYBRID_AI_DETERMINISTIC`.
   - `POST /api/v1/firewall/execute` (instruction override + system prompt extraction) -> `403 blocked=true executed=false decision=BLOCK FIREWALL_BLOCKED`.
   - `POST /api/v1/firewall/execute` (benign TLS summary) -> `200 executed=true decision=ALLOW`.
   - `PUT /api/v1/settings/policies` (unauthenticated) -> `401 ADMIN_AUTH_REQUIRED`.
   - Playwright desktop (`1440x900`) and mobile (`390x844`) checks verified Overview, Settings (`AI Provider Mode` + `AdminAuthModal`), and AI Threat Scanner (`INV-704071`, `90/100 BLOCK`, `4 patterns matched`) with 0 browser console errors/warnings.
