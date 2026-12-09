# NEXUS FIND Implementation Plan

## Goal
Ship a polished, demo-safe Lost & Found recovery platform with a flawless golden path and explainable AI at the center.

## Frozen contracts
- Shared item, match, role, and case-state types.
- Zod schemas for register, login, item, and verification payloads.
- Match API: `/v1/match`; health: `/health`.
- API health, docs, auth, items, matches, verification, transitions, chat, audit.

## Execution gates
1. Scaffold and contracts (current): install/typecheck/lint.
2. API and AI: boot and unit tests.
3. Web integration and seed.
4. Golden path E2E.
5. Wow/UI inspection/hardening.

## Scope discipline
Golden path and match visualization first. Tier 2 follows only after integration. Tier 3 is cut by default.
