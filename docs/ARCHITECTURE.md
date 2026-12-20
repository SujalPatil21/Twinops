# TwinOps architecture

Operators can locate an abnormal reading in the facility, distinguish equipment with a measured fault from downstream equipment at risk, and leave an incident history. All operational measurements are synthetic. The public landing sequence is illustrative and does not control the scheduler.

[Mermaid source](architecture.mmd) · [Review](#activity-1) · [Original baseline](development/Implementation.md)

```mermaid
flowchart LR
  subgraph Client["React browser application"]
    Lab["SimulationLabPage / operator"]
    Api["services/api.ts"]
    Cache["TanStack Query / REST snapshots"]
    Events["SocketProvider"]
    Metrics["latestTelemetry / inspectors"]
    Twin["DigitalTwinPage / FacilityScene"]
    LabScene["EquipmentInspectionScene"]
    Landing["LandingPreviewScene / illustrative"]
    Lab --> Api
    Api --> Cache
    Cache --> Twin
    Cache --> LabScene
    Events -->|invalidate queries or set status| Cache
    Events --> Metrics
  end
  subgraph Server["One Node.js process"]
    Http["createApp / Express / auth / CSRF / Zod"]
    Routes["Auth, assets, incidents, analytics and settings"]
    Controls["createSimulationRouter"]
    Job["SimulationScheduler / in-memory timer and faults"]
    Eval["generateSimulatedMetrics / evaluateAssetHealth / advanceMetricStreak"]
    Inc["computeDownstreamImpact / incident.service"]
    Gateway["socketGateway / authenticated connections"]
    Http --> Routes
    Http --> Controls
    Controls --> Job
    Job -->|scheduled tick| Eval
    Eval -->|sustained or recovered| Inc
    Job -->|control status| Gateway
    Routes -->|operator incident update| Gateway
  end
  DB[("MongoDB via Mongoose")]
  Contracts["shared/src / DTOs, events, metrics, facility slots"]
  Models["facility.glb and four equipment templates"]
  Preview["facility_preview.glb"]
  Api <-->|HTTP JSON and cookies| Http
  Routes <--> DB
  Job -->|read active assets| DB
  Eval -->|asset and telemetry writes in tick transaction| DB
  Inc -->|incident writes in same transaction| DB
  Job -->|after tick commit and generation check| Gateway
  Gateway -->|Socket.IO| Events
  Contracts -.-> Api
  Contracts -.-> Eval
  Contracts -.-> Twin
  Models --> Twin
  Models --> LabScene
  Preview --> Landing
```

## Runtime boundaries

| Boundary | Entry points and ownership |
|---|---|
| Node process | `backend/src/server.ts` connects MongoDB, builds an Express app and attaches Socket.IO to the same HTTP server. Shutdown awaits the scheduler. `backend/src/app.ts` constructs an app without listening, so Supertest can exercise it. |
| HTTP | Helmet, configured credentialed CORS, 256 KB JSON parsing, cookies and Pino precede routers. `backend/src/middleware/` handles auth, CSRF, rate limits and structured errors. Each route selects its middleware and Zod schema. |
| Domain | `backend/src/modules/` separates auth, assets and incidents into controllers, services, models and mappers where needed. Analytics and settings query Mongoose in route handlers. Simulation routes invoke the scheduler. The audit service writes separate audit documents. |
| State | MongoDB persists six collections. `backend/src/jobs/simulationScheduler.ts` owns one process-local timer, run generation, fault map and streak map. Settings persist the interval. Restart loses active runs, faults and counters. |
| Browser | `frontend/src/main.tsx` mounts React StrictMode. `App.tsx` supplies the error boundary, QueryClient, AuthProvider, BrowserRouter and protected AppShell under SocketProvider. `/app/settings` redirects to `/app/simulation`. |
| Shared package | `shared/src/types/{domain,api,socket}.ts` defines DTOs, JSON envelopes and event payloads. `shared/src/constants/{metrics,facilityManifest}.ts` supplies metric definitions and placements. Both apps consume `@twinops/shared` built from TypeScript. Types alone do not validate received JSON. |

## From operator action to an illuminated rack

1. `frontend/src/features/simulation/SimulationLabPage.tsx` calls `api.simulation.injectFault`. `frontend/src/services/api.ts` sends the cookie-authenticated JSON request with the CSRF header. Vite proxies `/api` and `/socket.io` to the backend locally.
2. `backend/src/modules/simulation/simulation.routes.ts` checks auth, mutation limits, CSRF and request shape. `injectFault` checks active equipment and fault compatibility, stores one override per asset and records an audit action. A successful response describes scheduler state. A stopped scheduler needs Start before it produces readings.
3. On a scheduled tick, `executeTick` reads active assets and builds graph nodes. `modules/telemetry/telemetryGenerator.ts` generates bounded jitter plus overrides. `healthEvaluator.ts` applies each asset's thresholds to compute score and worst status. `anomalyService.ts` advances the current asset-level streak.
4. The tick saves health, updates qualifying incidents with an initial downstream snapshot and inserts samples in a MongoDB transaction. It requires a transaction-capable database. Configuration and graph reads start outside that transaction. Ordinary operator changes have their own persistence paths.
5. After commit and a generation check, `backend/src/sockets/socketGateway.ts` broadcasts telemetry, asset changes and incident changes. Scheduler control status follows a separate path. REST remains available for inspection and reconnect.
6. `frontend/src/app/SocketContext.tsx` stores telemetry by asset ID. Asset events invalidate assets and overview. Incident events invalidate incident and analytics queries. Simulation status updates its cache directly. On connection it invalidates snapshots. The handlers remove listeners on cleanup.
7. `DigitalTwinPage.tsx` consumes refreshed asset DTOs for the scene and prioritizes cached live metrics in the inspector. `FacilityScene.tsx` clones equipment materials and maps status and downstream risk onto indicators using `useStatusBreathing.ts`. A telemetry payload alone does not recolor the mesh. Selection and dependency overlays remain distinct.

## Decisions and operational limits

- One process fits a shared assessment workspace. Two replicas would maintain different timers and fault maps. Keep one scheduler owner.
- The incident partial unique index scopes open incidents per asset and metric. The detector currently tracks only the asset's worst metric. Interrupted samples, transaction retries and concurrent resolution need the fixes in the [engine review](code0/03_BACKEND_AND_SIMULATION_REVIEW.md).
- The socket verifies a JWT at connection and disconnects all sockets for the operator on logout. Active expiry is not enforced by a timer. Payloads include some revisions, but the React handlers do not compare them. Reconnect invalidation does not clear older live metrics.
- The shared manifest supplies seed placements. The database also stores coordinates and rotation. The browser uses saved asset data with reusable GLB templates. The static preview and baked routes cannot automatically follow every inventory change.
- `backend/src/config/env.ts` parses configuration once. The frontend reads Vite-prefixed public settings. Use explicit production settings and review credential fallbacks before public hosting.

[Database](DATABASE_SCHEMA.md) · [API](API_REFERENCE.md) · [Simulation](SIMULATION_ENGINE.md) · [3D](3D_INTEGRATION.md)

---

<a id="activity-1"></a>

# Activity 1 — Application architecture review

TwinOps · Frigga Cloud Software Developer Intern Assessment · Working-tree review in this session.

## 2. Actual task requested

Trace the implemented MERN application and compare the existing architecture claims with source. Explain the design for an operator investigating a failure.

## 3. Actual prompt used

Verbatim excerpt from the single combined request. This activity was part of that request.

> Analyze the complete project architecture.

## 4. Files inspected

Paths are relative to the repository root. `package.json`, `package-lock.json`, the three workspace manifests, `frontend/vite.config.ts`, `frontend/src/{main.tsx,App.tsx,app/AuthContext.tsx,app/SocketContext.tsx,services/api.ts,services/socket.ts}`, the simulation and digital-twin pages, `backend/src/{app.ts,server.ts,config/env.ts,jobs/simulationScheduler.ts,sockets/socketGateway.ts}`, `shared/src/types/socket.ts`, `docs/ARCHITECTURE.md` and `docs/architecture.mmd`.

## 5. Relevant functions and modules

`createApp` mounts six domain routers. `bootstrap` owns network startup. `SimulationScheduler` coordinates the job. `initSocketGateway` broadcasts. `SocketProvider` and `DigitalTwinPage` bridge React state and the facility scene.

## 6. Implemented behavior

Three npm workspaces share TypeScript contracts. A simulation command changes an in-memory override. Subsequent ticks produce persistent readings and incidents, then broadcast events. The client displays telemetry and refetches asset status so an operator can see both physical location and downstream impact. [Detailed trace and diagram](ARCHITECTURE.md).

## 7. Code0 findings

The app factory and pure metric evaluators support focused testing. REST plus socket invalidation avoids rebuilding an entire database replica in the browser. Analytics and settings handlers perform database work inline. The scheduler also owns persistence orchestration and event buffering.

## 8. Code0 recommendations

Keep the modular monolith and a single scheduler. Extract a repeatable per-tick calculation and isolate the transaction result. Move complex queries behind small services when tests require it.

## 9. Issues and severity

- **High** — A reconnect can leave older inspector values in front of newer REST data. The previous documentation promised revision ordering.
- **Important** — Each asset update invalidates a broad query family, potentially restarting requests many times per tick.
- **Important** — Multiple processes would each own independent control state.

## 10. Suggested improvements and applied changes

**Pending engineering changes** — Compare recorded times before preferring streamed metrics, clear or reconcile on connect, group invalidations per tick and enforce one scheduler owner.

**Applied in this activity** — Created this report and updated [architecture](ARCHITECTURE.md) and [Mermaid](architecture.mmd). Application source, tests and configuration remain unchanged.

## 11. Source evidence

`frontend/src/app/SocketContext.tsx:43` invalidates snapshots. At line 78 it replaces telemetry without comparing timestamps. `frontend/src/features/digital-twin/DigitalTwinPage.tsx:176` prioritizes that value. `backend/src/jobs/simulationScheduler.ts:511` controls publication.

## 12. Expected outcome

After reconciliation, the mesh, inspector and REST response should agree following a disconnect and restore.

## 13. Verification commands and manual checks

Run `npm run typecheck`. In two browser tabs, disconnect one before a fault, restore in the other and reconnect while the simulation is stopped. Compare status, value and timestamp.

## 14. Actual verification results

The baseline root typecheck passed. Traced handlers from route to scene and compared the Mermaid labels with source. No live browser or diagram rendering result is claimed.

## 15. Known limitations

The source trace establishes control flow. It cannot establish latency, deployment topology or visuals.

### Developer verification pending

Repeat the reconnect check and explain why the public preview is isolated. No independent verification by Sujal is claimed.

[Session evidence](CODE0_USAGE.md) · [Verification log](TESTING.md)
