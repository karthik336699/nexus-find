# BUG TRACKER

| ID | Severity | Reproduction | Status | Resolution |
|---|---|---|---|---|
| BUG-001 | Critical | Item POST returned private serial and challenge fields | Fixed | Public DTO now destructures and redacts private fields |
| BUG-002 | High | Protected routes accepted unauthenticated requests | Fixed | Bearer-token authentication middleware added |
| BUG-003 | High | Invalid coordinates were accepted | Fixed | Zod and AI coordinate boundary validation added |
| BUG-004 | Medium | Missing AI data could produce unsupported scores | Fixed | Missing evidence receives low/zero dimensions and fallback label |
| BUG-005 | Medium | Frontend protected calls did not send auth | Fixed | Central API client attaches bearer tokens |
| BUG-006 | Medium | Demo launcher started the old API module | Fixed | Launcher points to hardened start module |
| BUG-007 | Medium | Workspace package-local tsc was unavailable | Fixed | TypeScript added to package dev dependencies |
| BUG-008 | Medium | Demo launcher failed on Node.js 24 due to invalid WriteStream stdio | Fixed | Launcher now opens file descriptors for child process logs |
| BUG-009 | Medium | Vitest collected Playwright `.spec.ts` files | Fixed | Web unit-test script is now scoped to `src` |
