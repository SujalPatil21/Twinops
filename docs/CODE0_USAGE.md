# TwinOps — Code0 Usage Log

This document tracks genuine **Code0 (`frigga.code0`)** development checkpoints completed during the TwinOps build, clearly distinguishing Code0 recommendations from actual implemented changes and verified tests.

---

## Checkpoint 1 — Architecture Review

- **Date:** 2026-12-18
- **Phase:** Pre-Phase 1 (Architecture Baseline)
- **Relevant Files Reviewed:**
  - `Implementation.md`
  - `Design.md`
- **Prompt Used:**
  > Review `Implementation.md` and `Design.md` for TwinOps (a MERN + React Three Fiber data centre digital twin). Identify any architectural risks, race conditions, or edge cases in: (1) the single-process simulation scheduler + Socket.IO event ordering after DB writes, (2) sustained anomaly detection + partial unique index incident deduplication, (3) cycle-safe BFS/DFS dependency impact traversal, and (4) HttpOnly cookie vs. in-memory JWT auth across REST and Socket.IO. Recommend concrete guardrails before we scaffold Phase 1.

### Key Recommendations Received from Code0
1. Enforce atomic incident deduplication via a partial unique compound index on `(assetId, anomalyKey)`, atomic upserts, and duplicate-key handling.
2. Serialize simulation `start`, `stop`, and `reset`; prevent overlapping ticks and stale callbacks with a `generation` ID; await active work before completing `stop` or `reset`.
3. Use MongoDB transactions for related telemetry, asset health, and incident writes; run local Docker MongoDB as a single-node replica set (`rs0`); publish Socket.IO events only after commit.
4. Persist `recoveryEligible` separately from lifecycle `status` and revalidate recovery atomically before resolving.
5. Treat REST as authoritative; use entity revisions / selective query invalidation to prevent stale socket updates from overwriting newer state.
6. Enforce `HttpOnly` cookie auth, CSRF protection, exact origin validation, and socket disconnection on logout/expiration.
7. Serialize dependency graph edits, reject cycles, and preserve initial incident impact snapshots.
8. Make the `shared/` workspace mandatory for domain types, API contracts, metric definitions, socket events, and the facility manifest.
9. Treat the facility manifest as authoritative for coordinates/rotation, store slot assignments in MongoDB, and reserve expansion slots.
10. Implement a deterministic `COOL-01` failure demo producing one qualifying incident and flagging `RACK-01` through `RACK-04`.
11. Add concurrency, recovery, database consistency, and auth tests alongside each feature.

### Status: Implemented & Verified
- **Applied & Verified across Phases 1–7:**
  - Created `docs/ARCHITECTURE.md`, `docker-compose.yml` (MongoDB 7 `rs0`), and `@twinops/shared` (`domain.ts`, `api.ts`, `socket.ts`, `ASSET_METRIC_SPECS`, `FACILITY_SLOTS`).
  - Implemented `IncidentModel` partial unique index, Mongoose ACID transactions in `simulationScheduler.ts`, post-commit Socket.IO broadcasts in `socketGateway.ts`, `HttpOnly` JWT + CSRF + origin checks, and serialized cycle-safe dependency checks.
  - Verified via automated unit and MongoDB Atlas integration tests (`npm test`).

---

## Checkpoint 2 — Database Schema & Validation Review *(Pending Manual Code0 Execution)*
- **Target Files:** `backend/src/modules/assets/asset.model.ts`, `backend/src/modules/incidents/incident.model.ts`, `backend/src/modules/telemetry/telemetry.model.ts`, `backend/src/modules/assets/asset.schema.ts`
- **Suggested Prompt:**
  > Review the Mongoose schemas and Zod validation in `asset.model.ts`, `incident.model.ts`, `telemetry.model.ts`, and `asset.schema.ts`. Verify partial unique index behavior, threshold ordering validation, and multi-document transaction safety.

## Checkpoint 3 — Auth & Asset API Review *(Pending Manual Code0 Execution)*
- **Target Files:** `backend/src/middleware/auth.middleware.ts`, `backend/src/modules/auth/auth.controller.ts`, `backend/src/modules/assets/asset.service.ts`, `backend/src/modules/assets/dependencyGraph.ts`
- **Suggested Prompt:**
  > Review `auth.middleware.ts`, `auth.controller.ts`, `asset.service.ts`, and `dependencyGraph.ts` for CSRF/origin gaps, dependency cycle races, and consistent API error handling.

## Checkpoint 4 — Simulation & 3D Rendering Review *(Pending Manual Code0 Execution)*
- **Target Files:** `backend/src/jobs/simulationScheduler.ts`, `backend/src/modules/incidents/incident.service.ts`, `frontend/src/features/digital-twin/FacilityScene.tsx`, `frontend/src/features/simulation/EquipmentInspectionScene.tsx`
- **Suggested Prompt:**
  > Review `simulationScheduler.ts`, `incident.service.ts`, `FacilityScene.tsx`, and `EquipmentInspectionScene.tsx` for stale generation races, transaction rollback safety, atomic recovery revalidation, and persistent React Three Fiber `<Canvas>` lifecycle / cloned material disposal.

## Checkpoint 5 — Test Coverage Review *(Pending Manual Code0 Execution)*
- **Target Files:** `backend/tests/unit/healthAndAnomaly.test.ts`, `backend/tests/integration/simulationAndIncidents.test.ts`, `frontend/tests/ProviderAndResilience.test.tsx`
- **Suggested Prompt:**
  > Review our unit, integration, and UI resilience tests for TwinOps. Identify any missing edge cases in threshold boundaries, sustained anomaly suppression, incident resolution blocking, `/app/settings` redirect, or WebGL fallback states.
