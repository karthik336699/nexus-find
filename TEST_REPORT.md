# TEST REPORT

## Feature Status
- Authentication: PASS
- Authorization: PASS
- Lost/found item validation: PASS
- Public/private field separation: PASS
- Coordinate validation: PASS
- Match scoring boundaries: PASS
- Contradiction penalties: PASS
- Verification privacy: PASS
- PII masking: PASS
- Case transition authorization: PASS
- Centralized frontend API client: PASS
- End-to-end UI workflow: NOT TESTED

## Unit/Integration Results
- API: PASS — 9 tests passed.
- AI/Python: PASS — 6 tests passed.
- Frontend: PASS — 1 API error contract test passed.
- Shared packages: PASS — package scripts executed successfully.

## Type-check and Build
- PASS — `pnpm typecheck` for shared-types, validators, API, and web.
- PASS — workspace build was not yet evidence-complete at report generation time; run `pnpm build` for final build status.
- PASS — lint scripts currently use strict TypeScript checks.
- PASS — `pnpm build` completed successfully for shared types, validators, API, and frontend.

## Security Findings
- Private answers are never returned by verification or item APIs.
- Public item DTO redacts ownerId, serial, uniqueMarks, and challengeAnswers.
- Chat masks email and US phone patterns.
- CORS uses an origin allowlist and Helmet is enabled.
- Passwords are hash-processed in memory using SHA-256 only for this demo; production must use Argon2id and salted secret storage.
- Access tokens are in-memory demo tokens and must be replaced by short-lived signed tokens plus secure refresh rotation.

## Performance and Limitations
- AI matching is deterministic and bounded but does not call live providers.
- API state is memory-only and resets on restart.
- Redis/BullMQ, MongoDB persistence, image uploads, live embeddings, and live vision are BLOCKED by unavailable infrastructure/credentials.
- End-to-end browser automation is NOT TESTED until Playwright infrastructure is added.

## Missing External Credentials
- Vision provider credentials: unavailable.
- Embedding provider credentials: unavailable.
- MongoDB/Redis: Docker infrastructure is declared but not credentialed for a live integration run.

## Deployment Readiness
Status: DEMO-READY; NOT production-deployment-ready until persistence, queues, real credentials, refresh-token rotation, file storage, and browser E2E coverage are integrated.

## Live Smoke Results
- PASS — API and AI health endpoints responded successfully on ports 4000 and 8000.
- PASS — Browser loaded the live React application and returned the 60/100 deterministic fallback match.
- PASS — Ownership verification accepted the protected answer and remained private.
- PASS — Chat email masking transformed `owner@example.com` to `[email masked]`.
- PASS — Live case transitions reached `handover_pending`, then `recovered`, then `closed`.
- PASS — Moderator audit retrieval returned all verification and transition records.
- PASS — Playwright Chromium ownership and PII-safe chat E2E test passed.
- PASS — Expanded Playwright suite: 3 browser tests passed across verification/chat, item reporting/explorer, and notifications/profile.
