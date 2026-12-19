# TwinOps — Architecture Decisions & System Overview

![TwinOps System Architecture](./architecture.png)

*Editable sources: [architecture.mmd](./architecture.mmd) · Scalable vector: [architecture.svg](./architecture.svg)*

This document records the implemented system architecture and core architectural decisions for TwinOps, incorporating the approved baseline from [Implementation.md](./development/Implementation.md) and the findings from **Code0 Checkpoint 1 (Architecture Review)**.

## 0. End-to-End Operational Data Flow

```mermaid
flowchart LR
  subgraph ASSETS["3D ASSETS (frontend/public/models/)"]
    GLB["Blender V5.1 GLBs<br/>facility.glb · facility_preview.glb<br/>server_rack · cooling_unit · ups_unit · network_switch"]
    MANIFEST["layout.json (19 Assets · 37 Edges · 152 Markers)"]
  end

  subgraph SHARED["SHARED WORKSPACE (@twinops/shared)"]
    CONTRACTS["domain.ts · api.ts · socket.ts<br/>ASSET_METRIC_SPECS · FACILITY_SLOTS"]
  end

  subgraph FRONTEND["FRONTEND (@twinops/frontend)"]
    ROUTES["Routes: / · /login · /app/overview · /app/twin<br/>/app/assets · /app/incidents · /app/analytics · /app/simulation"]
    STATE["TanStack Query · AuthContext · SocketContext<br/>REST Client (api.ts) · Socket.IO Client (socket.ts)"]
    R3F["Three.js + R3F: FacilityScene · EquipmentInspectionScene<br/>LandingPreviewScene · useStatusBreathing · dependencyRoutes"]
  end

  subgraph BACKEND["BACKEND (@twinops/backend)"]
    MW["Middleware: requireAuth · requireCsrfAndOrigin · Zod · RateLimit"]
    API["Routes: /auth · /assets · /incidents · /analytics · /simulation · /settings"]
    SIM["Simulation &amp; Intelligence:<br/>simulationScheduler -> telemetryGenerator &amp; healthEvaluator<br/>-> anomalyService -> dependencyGraph (BFS) -> incident.service"]
    SOCKET["Socket.IO Server (socketGateway): Post-Commit Broadcasts"]
  end

  subgraph DB["DATABASE (MongoDB Atlas)"]
    MONGO["Mongoose ACID Transactions<br/>Users · Assets · Telemetry (7d TTL) · Incidents · Settings · AuditLogs"]
  end

  GLB --> R3F
  MANIFEST -.-> CONTRACTS
  CONTRACTS -.-> FRONTEND
  CONTRACTS -.-> BACKEND
  STATE <-->|REST HTTPS| MW --> API --> SIM
  SIM -->|ACID Tx| MONGO
  SIM -.->|Post-Commit| SOCKET -->|WebSocket| STATE --> R3F
  ROUTES <--> STATE
```

1. **Simulation Engine (`backend/src/jobs/simulationScheduler.ts`):** Serialized run-generation scheduler executes periodic ticks (`2000–30000 ms`), applying active fault overrides and demonstration presets (`NORMAL_OPERATIONS`, `DEGRADED_INFRASTRUCTURE`, `MULTI_SYSTEM_FAILURE`, `RECOVERY`).
2. **Synthetic Telemetry (`telemetryGenerator.ts` & `healthEvaluator.ts`):** Generates seeded/jittered readings per `AssetType` and computes `0–100` health scores and `NORMAL` / `WARNING` / `CRITICAL` status against `ASSET_METRIC_SPECS` thresholds.
3. **Anomaly Detection (`anomalyService.ts`):** Evaluates sustained streaks (`3` consecutive `WARNING` samples, `2` consecutive `CRITICAL` samples, `3` consecutive `NORMAL` recovery samples) to suppress transient noise.
4. **Dependency Impact Analysis (`dependencyGraph.ts`):** Traverses the cycle-checked asset dependency graph via BFS (`computeDownstreamImpact`) to identify potentially affected downstream equipment without falsely marking them as confirmed failures.
5. **Incident Management (`incident.service.ts`):** Atomically upserts/escalates active incidents using a partial unique index on `(assetId, anomalyKey)` where `isOpen: true`, and tracks `recoveryEligible` separately from lifecycle `status`.
6. **MongoDB Persistence:** All telemetry inserts, asset status/health updates, and incident mutations commit together inside a single Mongoose ACID transaction (`rs0` / MongoDB Atlas).
7. **Socket.IO Broadcast (`socketGateway.ts`):** Only after transaction commit, publishes `telemetry:update`, `asset:updated`, `incident:created`, and `incident:updated` to cookie-authenticated clients.
8. **React State (`SocketContext.tsx` & TanStack Query):** Updates `latestTelemetry` and selectively invalidates authoritative REST queries (`['assets']`, `['incidents']`, `['analytics']`).
9. **Live 3D Visualization (`FacilityScene.tsx`, `EquipmentInspectionScene.tsx`, `useStatusBreathing.ts`, `dependencyRoutes.ts`):** Renders 19 independent V5.1 `.glb` equipment instances over `facility.glb`, updating cloned per-asset materials, breathing beacons, and 37 named dependency cable paths.

## 1. Modular Monolith & Shared Workspace

- **Workspaces:** `shared/` (`@twinops/shared`), `backend/` (`@twinops/backend`), and `frontend/` (`@twinops/frontend`).
- **Mandatory Shared Contract:** Domain types, API response envelopes, metric definitions (`ASSET_METRIC_SPECS`), Socket.IO event names/payloads, and the facility layout manifest (`FACILITY_SLOTS`) live in `@twinops/shared` so frontend and backend stay synchronized.
- **Facility Manifest Authority:** `FACILITY_SLOTS` in `shared/src/constants/facilityManifest.ts` is the authoritative source of 3D placement coordinates (`x, y, z` across Level 01 `y=0`, Level 02 `y=2.9`, Level 03 `y=5.55`), `rotationY`, `zone`, and `modelKey` for all 19 V5.1 assets and 37 dependency edges. MongoDB stores asset-to-slot assignments (`slot`), including reserved non-colliding expansion slots (`A-RACK-11`, `B-COOL-04`).

## 2. Database Consistency & Transactions

- **Replica Set Requirement:** Local Docker MongoDB (`docker-compose.yml`) is configured as a single-node replica set (`rs0`) so Mongoose can execute multi-document ACID transactions.
- **Transactional Writes:** Related telemetry sample persistence, asset health/status updates, and incident creation/escalation/recovery updates execute inside a MongoDB transaction.
- **Post-Commit Event Emission:** Socket.IO events (`telemetry:update`, `asset:updated`, `incident:created`, `incident:updated`) are published **only after** the database transaction commits successfully.

## 3. Atomic Incident Deduplication & Recovery

- **Partial Unique Index:** Active incidents are deduplicated at the database level via a partial unique compound index on `(assetId, anomalyKey)` where `isOpen: true`.
- **Atomic Upserts & Conflict Handling:** Repeated abnormal samples atomically update `lastSeenAt`, `count`, and `peakSeverity` without creating duplicate active incidents; duplicate-key races are handled cleanly.
- **Separated Recovery Eligibility:** `recoveryEligible` is persisted independently of lifecycle `status` (`DETECTED -> ACKNOWLEDGED -> INVESTIGATING -> RESOLVED`). Before resolving an incident, the server atomically revalidates that the triggering condition has recovered.

## 4. Single-Process Simulation Scheduler Concurrency

- **Run-Generation Identifier:** The simulation scheduler assigns a monotonic `generation` ID to each active run. Stale timer callbacks or in-flight ticks from a prior generation are ignored.
- **Serialized Lifecycle:** `start`, `stop`, and `reset` operations are serialized. `stop` and `reset` await any active in-flight tick before completing, preventing overlapping cycles or race conditions.

## 5. Authoritative REST & Revision-Safe Real-Time Updates

- **REST Authority:** REST endpoints are the source of truth. On Socket.IO connect/reconnect, the client refetches authoritative snapshots via TanStack Query.
- **Revision Guard:** Assets and incidents carry a monotonic `revision` counter to prevent stale Socket.IO events or out-of-order responses from overwriting newer state.

## 6. Authentication, CSRF & Origin Security

- **HttpOnly Cookie JWT:** Authentication issues a short-lived signed JWT stored in an `HttpOnly` cookie, using same-origin Vite proxy in local development.
- **CSRF & Origin Validation:** Mutating cookie-authenticated requests enforce CSRF protection and exact origin validation.
- **Socket.IO Auth Lifecycle:** Socket.IO handshakes verify the authenticated session and disconnect active sockets on logout or session expiration.

## 7. Dependency Graph & Deterministic Demo

- **Serialized Graph Edits:** Dependency modifications are serialized and validated to reject self-dependencies, unknown IDs, and cycles.
- **Cycle-Safe Traversal & Snapshots:** Impact analysis uses BFS/DFS with a `visited` set (`O(V + E)`). Incidents store an initial `impactedAssetIds` snapshot for auditability, while live impact is derived dynamically.
- **Deterministic COOL-01 Scenario:** Injecting `COOLING_FAILURE` on `COOL-01` deterministically produces one qualifying incident and flags `RACK-01` through `RACK-04` as potentially affected without falsely marking them as confirmed failures.

## 8. Known Limitations

- **Single-Process Scheduler:** `SimulationScheduler` runs in-memory within one Node.js process (`running`, `generation`, `activeFaults`, `streaks`), which is intentional for the modular monolith scope but would require external coordination if horizontally scaled across multiple backend instances.
- **Synthetic Telemetry:** All sensor readings are synthetically generated from `ASSET_METRIC_SPECS` and clearly distinguished from physical infrastructure telemetry.
- **Shared Demo State:** In a single-tenant hosted deployment, authenticated operators share the same 19-asset MongoDB inventory and simulation state.
- **Rule-Based Detection:** Anomaly detection is strictly deterministic threshold + consecutive-sample streak logic (not machine learning).
