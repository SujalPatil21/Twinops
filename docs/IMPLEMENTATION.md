# TwinOps — Project Implementation Specification

**Version:** 1.0  
**Status:** Approved concept; implementation baseline  
**Project type:** Full-stack MERN software development assessment for Frigga Cloud Private Limited  
**Owner:** Sujal Patil  
**Primary development tool:** Antigravity  
**Required AI-assisted development tool:** Code0 (frigga.code0)  
**Companion documents:** Design.md (visual system and motion), master development prompt, Blender asset-generation script (to be prepared separately)

This document defines the product, application behavior, technical architecture, data contracts, testing expectations and delivery criteria. It is the implementation source of truth. Do not add unrelated features or claim work is complete without verification. Design.md governs the visual expression of this specification.

## 1. Product definition

TwinOps is a data centre infrastructure monitoring and incident-management application with an interactive 3D digital twin. Operators use one interface to understand equipment health, see the physical location of failures, investigate telemetry, identify potentially affected dependent assets and record incident resolution.

**Problem:** Conventional lists of equipment and independent monitoring tools make it difficult to relate an anomaly to physical infrastructure and interconnected services.

**Solution:** A synchronized 3D representation, persistent equipment records, live simulated telemetry, explainable rule-based anomaly detection and dependency-aware incident workflows.

The idea is inspired by SIH 2026 problem statements SIH26060 (remote infrastructure digital twins) and SIH26073 (weather-station anomaly detection), adapted to a data centre. It is an independent assessment project, not a complete SIH submission. Reference: https://sih.gov.in/sih2026PS.

### Boundaries

- One demonstration facility with fourteen initial assets. No physical IoT sensors are required.
- All equipment readings and failure scenarios are explicitly simulated; health scores are illustrative, not operational safety certifications.
- The 3D model is interactive, not a pre-rendered screenshot. It reflects actual application state.
- Rule-based and statistical detection is not trained AI. Do not market the detection algorithm as machine learning.
- No microservices, paid AI APIs, payments, chatbot, mobile application, Kubernetes, physical control commands, enterprise multi-tenancy or complex physics.
- A working complete application takes priority over optional presentation effects.

## 2. Assessment alignment

The assessment email requires a functional MERN application, clean architecture, suitable API and database handling, validation, error management, testing, a public GitHub repository, a README and genuine Code0 use across 3–5 activities. It also requires the applicant to understand and explain the code.

| Evaluation category | Weight | Evidence to deliver |
|---|---:|---|
| Technical skills and implementation | 25% | Working React/Express/MongoDB system, real-time telemetry, dependency traversal |
| Code quality and maintainability | 20% | Typed modular code, validation, clear responsibilities, consistent conventions |
| Problem-solving | 15% | Incident deduplication, sustained threshold logic, explainable impact analysis |
| AI tool usage | 15% | 3–5 genuine Code0 activities with independent verification |
| Functionality and testing | 10% | Tested business rules, APIs and end-to-end scenario |
| GitHub and documentation | 10% | Public repository, reproducible setup, screenshots/demo, limitations |
| Independent understanding | 5% | Clear architecture and ability to explain algorithms and decisions |

The email permits an application of the candidate's choice and does not mandate TypeScript, sockets, 3D, JWT, CI or particular deployment services. These are implementation decisions, not company-mandated requirements.

## 3. Scope, navigation and users

### Users and access

- Public guest: may explore the landing page and sign in.
- Operator: may access operational pages, inspect/manage equipment, run simulation, acknowledge and resolve incidents, and view analytics.
- A seeded demo operator is provided; no signup, password recovery, SSO or user-management page.
- Demo data is synthetic. For the simplest public deployment, the demo is a shared workspace with authenticated write actions and a clearly disclosed shared-state limitation; no private or real operational data is accepted. Local reviewers can run an isolated instance. Do not expose destructive database reset operations publicly.

### Routes and pages

| Route | Purpose | Primary content |
|---|---|---|
| / | Public landing | Animated facility and entry into app |
| /login | Authentication | Login and demo access |
| /app/overview | Operational summary | Facility health summary and one main visual or incident summary |
| /app/twin | Digital twin | Large interactive 3D canvas and contextual inspector |
| /app/assets | Inventory | Searchable equipment table and details on selection |
| /app/assets/:id | Asset inspection | Configuration, relevant telemetry and incident history |
| /app/incidents | Incident handling | Incident list and contextual details on selection |
| /app/analytics | Historical analysis | One selected metric visualization and its controls |
| /app/simulation | Simulation lab | Scenario controls and execution state |
| /app/settings | Preferences | Account and validated simulation settings, if implemented |

All application routes require authentication. Keep a consistent navigation shell. Pages must have one main purpose and at most two major visual sections per view; use contextual drawers, tabs or dedicated detail routes instead of cramming every metric on one screen. A smaller screen must retain access to all core workflows through the asset list and responsive layout. No non-functional placeholder buttons or invented values.

## 4. Functional requirements and interactions

### 4.1 Landing page

A focused public experience introduces the digital twin without presenting a generic marketing dashboard. Four sections: hero/assembly, infrastructure/exploded view, an illustrative dependency-impact demonstration, and a final entry CTA. Reuse models from the authenticated application.

- On entry, assemble the facility foundation and equipment; keep the first meaningful content visible even before WebGL loads.
- Animate subtle fan rotation, indicator pulses and restrained camera movement.
- On scroll, reveal compute, cooling, power and networking layers in order; later reassemble the facility.
- An illustrative fault demonstrates a highlighted asset and downstream impact. Label it as a demonstration and keep it independent of actual persisted operator incidents.
- Navigation: logo returns to top; platform link scrolls to the relevant section; sign-in opens /login; explore/launch demo uses the authenticated app or login flow.
- No forced delays, scroll trapping, autoplay audio or blocked navigation. Reduced-motion preference and static fallback are required.
- If advanced animation threatens delivery, ship a reusable model with lightweight assembly and normal scrolling rather than sacrifice functional modules. Exact styling, copy placement and transitions belong in Design.md.

### 4.2 Authentication

- Login validates email/password on server and never exposes hashes. Reject invalid credentials with generic errors.
- Demo access uses a documented seeded operator or a dedicated authenticated demo entry; do not embed a production secret in frontend code.
- Issue short-lived signed JWT; prefer an HttpOnly cookie with appropriate SameSite/Secure settings, explicit allowed origins and CSRF protection for mutating cookie-authenticated requests. Use same-site deployment or a reverse proxy if feasible; otherwise use clearly documented short-lived in-memory bearer tokens for the demo rather than insecure token persistence.
- Logout invalidates the client session; document token expiration and any limitations of stateless revocation.
- Expired sessions return to login. Apply authentication to REST and Socket.IO handshakes. Preserve clear loading and failure states.

### 4.3 Overview

- Fetch computed operational totals: asset counts by health status, active incidents and aggregate health score.
- Show only a small set of high-signal metrics and one main overview visual. Recent critical issues link to the incident or asset.
- Metrics derive from actual persistent data/current state, never hardcoded chart values.
- When disconnected, display stale/last-updated state and offer retry.

### 4.4 Digital twin

- Render the data-centre facility, selectable equipment, zone filters, reset camera, zoom/pan/orbit, optional full-screen, and dependency highlighting.
- Every interactive equipment mesh has a stable asset identifier; initial model/scene positions correspond to the seeded database. Selection opens the inspector with name, type, health score, latest metrics, timestamp and active incident links.
- Clicking outside or closing clears selection. Filtering hides or dims unrelated equipment without changing database state.
- Status changes update the mesh and inspector without a page reload. Use labels/icons as well as colour for accessibility.
- Selecting an incident's affected asset highlights the relevant equipment. Dependent assets at risk are distinct from confirmed failed assets.
- Use instancing/reused geometry/materials where useful; destroy scene resources and socket listeners on unmount.
- If WebGL is unavailable, show a static view and functional equipment list/inspector; this is not a dead end.

### 4.5 Assets

- List assets with name, stable code, type, zone, latest status and last update. Search by name/code and filter by category, zone or health.
- Add form: name, asset type, zone, available placement slot, valid thresholds and dependency IDs. On success persist and render the new asset in the correct position.
- Edit form: permitted name, zone/slot, thresholds and dependencies. Revalidate dependent references; refresh affected data.
- Inspector: one relevant live metric view, configuration and incident links; use tabs for secondary information.
- Delete requires confirmation. Reject deletion while an asset is referenced by an active incident or downstream dependency. Prefer archive for referenced historical equipment; preserve its incident history and exclude archived assets from simulation.
- Enforce unique asset code/placement slot at the database level where possible; validate availability server-side. Only allow known type and zone values.
- Seeded assets should be restorable through a controlled local seed/reset command, not public destructive operations.

### 4.6 Incidents

- List incidents by severity, status, asset and time; default active view; support resolved history and pagination.
- Details include triggering metric/value, configured threshold, origin asset, severity, impacted asset IDs, timestamps and chronological action history.
- Allowed lifecycle: DETECTED -> ACKNOWLEDGED -> INVESTIGATING -> RESOLVED. ACKNOWLEDGED may resolve directly when the condition has recovered. Reject invalid transitions and action on resolved incidents.
- Acknowledge/Investigate uses the authenticated operator identity. Resolve requires non-empty notes and a recovered triggering condition. Critical conditions still present block resolution.
- Retain peak severity and original trigger data. Repeated abnormal samples update last occurrence and severity rather than create a second active incident.
- A recurrence after resolution may generate a new incident. Preserve prior history.

### 4.7 Analytics

- Real data aggregation by selected asset/type/metric and range, not mock chart arrays. Provide temperature, CPU, power and relevant type-specific metrics.
- Include incident counts by state or severity and mean time to resolution, defined as average (resolvedAt - detectedAt) for resolved incidents in the chosen range.
- Choose one main chart at a time with metric/range selection; no crowded grid.
- Handle empty history, missing samples, mixed units and time zones. Never graph incompatible units on one axis without explicit separate scales.
- Use UTC timestamps in storage and format in local timezone on display. Cap date ranges/result size or aggregate long ranges server-side.

### 4.8 Simulation lab

- Show state: STOPPED or RUNNING, interval and current injected scenarios.
- Start: idempotently start exactly one server-side job; stop: cancel it; UI reflects authoritative backend state.
- Inject fault for a valid asset: temperature spike, cooling failure, power failure or network failure. Only relevant scenarios are selectable for that equipment type.
- Restore: clear selected fault and let readings return to normal (new samples still need to satisfy recovery rules). Restoration does not silently close incidents.
- Reset demo scenario: stop job and clear fault overrides/temporary sample counters; retain inventory, telemetry and incident history. Full destructive reseeding is local/admin-only via documented CLI and must be explicitly invoked.
- Use a non-overlapping async tick loop and atomic/conditional writes where concurrent requests may race. Clear timers on server shutdown.
- Default sample interval: 5 seconds; allow bounded settings (e.g., 2–30 seconds). Pause state is explicit; intentional stopping does not manufacture outage incidents.

### 4.9 Settings

- Display operator identity and simulation interval.
- Only implement preferences with real persisted effect. Validate ranges on server. Move minor preferences to local storage if they are strictly non-sensitive UI preferences.
- Settings is lowest priority and may be removed if necessary; remove its navigation item too.

## 5. Facility and telemetry model

Initial seeded inventory: eight server racks (A), two cooling units (B), two UPS units (C), two network switches (D). Use stable asset codes such as RACK-01, COOL-01, UPS-01 and NET-01. Facility geometry and asset layout must use a shared manifest with x/y/z position, orientation, slot and model key. Model and seed filenames are finalized together when the Blender script is created.

| Category | Metrics (units) | Example synthetic ranges |
|---|---|---|
| SERVER | CPU %, memory %, internal temperature °C, power W | CPU 20–65%; temperature 35–60°C |
| COOLING | Outlet temperature °C, load %, fan RPM | temperature 18–25°C; load 30–70% |
| UPS | Battery %, load %, power W | battery 80–100%; load 35–75% |
| NETWORK | Utilization %, latency ms, packet loss % | latency 2–15 ms; loss 0–0.5% |

Values and thresholds are illustrative simulation defaults, not manufacturer limits. Specify warning and critical threshold directions per metric (e.g. high temperature, low battery). Seed deterministic defaults; use bounded jitter and optional seeded PRNG for reproducible tests. A fault overrides relevant values deterministically. Validate finite values and metric units; do not silently accept invalid measurements.

## 6. Business logic and real-time behavior

### 6.1 Sample ingestion

Each tick: read active assets and overrides -> generate readings -> validate -> persist timestamped samples -> evaluate asset health and anomaly state -> update/create incidents -> publish events after successful writes. Batch insert samples when practical. Do not emit an event for an unpersisted change. On database error log the failure, avoid overlapping ticks and retry at the next scheduled interval; show disconnected/stale state.

### 6.2 Status and health score

For a high-is-bad metric, severity is NORMAL below warning, WARNING at/above warning and CRITICAL at/above critical. For low-is-bad metrics reverse the inequalities. Require thresholds in the correct order. Use per-metric penalties of 0, 0.5 and 1 respectively, with equal weights by default; health score = round(100 × (1 - weighted mean penalty)), clamped to [0,100]. This is an explainable heuristic.

Overall state uses the worst metric; OFFLINE overrides metric state if samples are missing for over 3 expected intervals while the simulation is running. A never-sampled asset shows no data rather than a fictional healthy score; when intentionally paused, show paused/stale instead of inferring failure. Mark dependency risks independently, not as confirmed failures.

### 6.3 Anomaly detection and deduplication

Use consecutive readings to suppress transient spikes: warning incident after 3 abnormal samples; critical incident after 2 critical samples; recovery after 3 normal samples. Health status may reflect latest sample before the sustained incident threshold is reached. Maintain counters per asset/metric and reset on recovery or intentional restart. Document that volatile counters reset on server restart.

Use a unique active incident key (assetId + anomaly type/metric) enforced with a partial unique index or equivalent atomic strategy. Update an existing open incident's occurrence count/last seen and peak severity. No forced auto-resolution: the operator resolves recovered conditions. Handle conflicting simultaneous operations (409). Track offline incidents separately when applicable, or clearly label missing telemetry as a status without generating a synthetic outage.

### 6.4 Dependency impact analysis

Store direct upstream provider IDs on dependent assets; construct a reverse adjacency list provider -> dependents. For a failing provider, BFS/DFS visits descendants, tracks a visited set, excludes the origin from results and returns affected asset IDs plus optional hop depth. Reject self-dependencies, invalid IDs and cycles on edit (the traversal must still be cycle-safe defensively).

Example: COOL-01 supports RACK-01 through RACK-04; UPS-01 supports these racks and NET-01. Failure of COOL-01 flags those four racks as potentially at risk. Only telemetry confirms actual failure. Derived impact is recalculated when viewing active incidents or dependencies change; store an initial impacted-ID snapshot in the incident for auditability. Complexity: O(V + E) for graph construction and traversal.

## 7. Technology stack and architecture

- Frontend: React, TypeScript, Vite, React Router, Tailwind CSS or organized CSS tokens, TanStack Query, Recharts, React Three Fiber/Drei/Three.js; GSAP ScrollTrigger only for landing motion if feasible. Lucide for interface icons.
- Backend: Node.js, Express, TypeScript, Mongoose, MongoDB, Socket.IO, Zod validation, bcrypt, JWT, Pino structured logging.
- Quality: Vitest, Supertest, React Testing Library, ESLint, Prettier, GitHub Actions.
- Assets: standalone Blender Python offline script, exported GLB assets, manifest and optional preview renders. Python is not part of production service runtime; the application remains MERN.
- Architecture: modular monolith, thin HTTP controllers, domain services, models, separate background jobs and websocket gateway. Avoid unnecessary service abstractions, message queues and microservices.

    React (REST + Socket.IO)
      -> Express routing/auth/validation
      -> services: auth, assets, telemetry, incidents, analytics, simulation
      -> Mongoose -> MongoDB
    simulation scheduler -> telemetry evaluation -> incidents -> event gateway
    Blender script -> GLB assets + layout manifest -> React Three Fiber

Use one server process for simulation in the prototype, with single scheduler ownership. Do not deploy multiple uncontrolled scheduler replicas. Record this limit in README.

### Repository layout

    twinops/
      frontend/
        public/models/
        src/
          app/                 # route configuration, providers
          components/ui/       # reusable primitives
          components/layout/
          features/
            landing/
            auth/
            overview/
            digital-twin/
            assets/
            incidents/
            analytics/
            simulation/
            settings/
          hooks/
          lib/
          services/            # typed API client, socket client
          types/
          main.tsx
        tests/
        package.json
      backend/
        src/
          config/
          modules/
            auth/
            assets/
            telemetry/
            incidents/
            analytics/
            simulation/
            audit/
          middleware/
          jobs/
          sockets/
          utils/
          types/
          app.ts               # app factory, no listen side effect
          server.ts            # startup, database, HTTP + Socket.IO
        tests/unit/
        tests/integration/
        package.json
      scripts/
        blender/
        seed/
      docs/
        Implementation.md
        Design.md             # separate specification
        API.md
        TESTING.md
        CODE0_USAGE.md
      .github/workflows/ci.yml
      .env.example
      .gitignore
      package.json             # npm workspaces/root commands
      README.md
      LICENSE                 # select an appropriate license before publishing

Each server module uses model, schema, service, controller, routes and types only as needed; avoid empty template files. Keep shared enums/contracts synchronized; generated or shared types are optional. Validate input independently on the server. Use consistent names, small functions and explicit async error propagation.

## 8. MongoDB data contracts

| Collection | Essential fields and constraints |
|---|---|
| users | email (unique normalized), passwordHash, role=OPERATOR, createdAt |
| assets | code (unique), name, type enum, zone, modelKey, slot (active unique), position {x,y,z}, rotation, thresholds {metric: {direction,warning,critical}}, dependencyIds[], status, healthScore nullable, lastSeenAt, archivedAt, timestamps |
| telemetry | assetId, recordedAt, metrics object restricted by asset type, computedStatus, healthScore; index (assetId, recordedAt desc) |
| incidents | assetId, anomalyKey, triggeringMetric, triggeringValue, thresholdSnapshot, severity, peakSeverity, status, isOpen, detectedAt, lastSeenAt, count, recoveredAt, impactedAssetIds, acknowledgedAt, resolvedAt, resolutionNote, timeline[] |
| auditLogs | actorId/system, action, entityId, entityType, timestamp, safe context |
| settings | unique key or singleton, validated simulationInterval, updatedAt |

Use Mongoose schema validators and appropriate indexes. Seed script is idempotent by stable codes. Audit records and incident history are not silently discarded on asset archive. Retain bounded telemetry (e.g. 7-day TTL on recordedAt for ordinary collection with suitable TTL index); TTL is eventual, not precise deletion timing. Use bounded pagination and aggregate on server. Document expected demo data volume and retention. Avoid persisting secrets, raw tokens or passwords in logs.

## 9. API specification

Base path /api/v1. Document request/response examples and validation in docs/API.md (OpenAPI optional). JSON success: {success:true,data:...}; paginated success includes meta {page,limit,total}. JSON error: {success:false,error:{code,message,details?}}; no production stack traces.

| Method/location | Purpose |
|---|---|
| GET /health (or /api/v1/health) | Liveness/readiness, no secrets |
| POST /auth/login | Authenticate |
| GET /auth/me | Current operator |
| POST /auth/logout | End session |
| GET /assets | Filtered, paginated inventory |
| POST /assets | Create valid equipment |
| GET /assets/:id | Asset + latest telemetry |
| PATCH /assets/:id | Update configuration/slot/dependencies |
| DELETE /assets/:id | Archive/remove according to dependency constraints |
| GET /assets/:id/telemetry | Bounded time history |
| GET /assets/:id/impact | Potential downstream impact |
| GET /incidents | Filtered incident list |
| GET /incidents/:id | Incident, timeline and current impact |
| PATCH /incidents/:id | Valid state transition / resolution note |
| GET /analytics/overview | Counts and computed health metrics |
| GET /analytics/series | Filtered time-series aggregation |
| GET /analytics/incidents | Counts and mean time to resolution |
| GET /simulation/status | Authoritative running/fault state |
| POST /simulation/start | Idempotent start |
| POST /simulation/stop | Idempotent stop |
| POST /simulation/faults | Inject validated asset fault |
| DELETE /simulation/faults/:assetId | Restore normal generation |
| POST /simulation/reset | Non-destructive scenario reset |
| GET /settings | Read allowed settings |
| PATCH /settings | Update bounded settings |

Require authentication except health and login/public landing. Use 200/201 for successful operations, 400 malformed/validation errors, 401 unauthorized, 403 forbidden, 404 missing records, 409 conflicting state, 429 rate-limited, 500 unexpected errors. Validate query enums, IDs, integers, date ranges, request sizes and allowed fields. Use strict allowed-origin CORS, environment-configured secrets, parameterized Mongoose queries and safe log redaction. Rate limit authentication and mutation endpoints.

### Socket.IO event contracts

- telemetry:update: {assetId, recordedAt, metrics, status, healthScore}
- asset:updated: {assetId, status, healthScore, lastSeenAt}
- incident:created / incident:updated: incident ID, state, severity, asset ID and last update
- simulation:status: running, intervalMs, activeFaults, updatedAt

REST is the authoritative snapshot. On authenticated connect/reconnect, refetch snapshots, then consume newer events; use timestamps and invalidation to prevent stale or duplicate UI updates. Remove listeners on unmount, handle network disconnect visibly and provide retry. No client-supplied telemetry events are trusted.

## 10. Engineering and UX quality

- Use explicit loading, empty, error, stale/offline and success UI states for all major flows.
- Keyboard navigation, focus indicators, labels and readable contrast; semantic status labels beyond colour. Respect reduced motion.
- Keep controls functional; confirm destructive actions, disable during mutations and display validation errors near input.
- Keep visuals distinct: Ivory/Vermilion palette, editorial technical workspace, spacious pages and progressive disclosure. No card walls, glassmorphism, gradients or decorative buzzwords. Full tokens/model aesthetics go in Design.md.
- Use conventional commits (chore, feat, fix, test, docs); focused diffs. No credentials, real data, temporary render files or node_modules committed. Document asset licensing.
- Root commands: npm install or npm ci; npm run dev; npm run build; npm run lint; npm run typecheck; npm test; npm run seed. Ensure actual scripts match README.
- Document all environment variable names without values: MONGODB_URI, JWT_SECRET, PORT, CLIENT_ORIGIN, demo credentials for local seed, optional simulation interval. Frontend public API/socket URL variables must not include secrets.
- CI runs install, lint, typecheck, unit/integration tests and production build. Integration tests use isolated test database; never destructive operations against real deployment. Check lockfile into Git.

## 11. Testing and acceptance criteria

| Area | Minimum test cases |
|---|---|
| Auth | valid/invalid login; protected endpoint; expired session |
| Assets | create/read/update/archive; invalid thresholds; duplicate slot; invalid or cyclic dependencies |
| Health | boundaries for high/low thresholds, score calculation, missing readings/paused state |
| Detection | transient vs sustained abnormal readings, duplicate suppression, escalation and recovery |
| Graph | direct/transitive impacts, no dependencies, visited/cycle defense |
| Incident | valid transitions, invalid transition, missing notes, active critical block, recovered resolution |
| Simulation | deterministic fault, normal restoration, start/stop idempotence, no overlap, no destructive reset |
| Analytics | persisted source values, time filtering, no-data handling |
| UI | authentication, input errors, selection, real-time updates and reconnect, no WebGL fallback, reduced motion |

Use unit tests for pure functions and Supertest integration tests for DB-backed routes. Use representative frontend tests and a manual browser walkthrough; only claim automated end-to-end coverage if actually implemented. Record actual commands/results in docs/TESTING.md, not estimated counts or invented pass rates.

**Acceptance demo:** login -> start simulation -> select healthy equipment -> inject COOL-01 failure -> observe sustained threshold detection and incident -> inspect impacted racks in 3D -> acknowledge/investigate -> restore normal conditions -> wait for recovery -> resolve with notes -> verify persistent timeline and historical metrics after refresh. Demonstrate one validation error and prove that repeated abnormal readings do not create duplicate active incidents.

## 12. Code0 usage and evidence

The email requires genuine use of Code0 (https://marketplace.visualstudio.com/items?itemName=frigga.code0) for 3–5 development activities. Antigravity is the primary coding tool; Code0 must be used during actual work, not simulated after the fact.

Plan five checkpoints:
1. Review actual repo/module architecture.
2. Review database schema and validation.
3. Assist with a real asset or incident API implementation.
4. Reproduce and debug a real telemetry/incident issue or perform a genuine refactoring review if no issue arises.
5. Generate or review meaningful tests.

For each activity document date, task, actual Code0 prompt, suggestions, applied/rejected changes and reasons, relevant files/commit, independent verification (command/output or manual checks), final outcome and optional screenshot. Keep screenshots free of secrets. Do not invent prompts, bugs, outcomes or test results. README summarizes 3–5 completed activities and links to docs/CODE0_USAGE.md. The user must be able to explain every submitted component.

## 13. Deployment and deliverables

Preferred deployment: Cloudflare Pages (Vite build), Railway (single Node process supporting sockets), MongoDB Atlas. These are choices, subject to actual availability and connectivity. Configure HTTPS/WSS, correct frontend/backend origins and auth behavior, SPA route fallback, production env vars, database access and health checks. Verify live deployment in a browser. If hosting cannot be completed, deliver reproducible local setup and a recorded demo; do not present unverified deployment links.

Public GitHub README must contain project name/description, problem, features, stack, architecture diagram, installation/setup and commands, demo account instructions, screenshots or short video, Code0 evidence, test results, known limitations and optionally deployed URL. Include .env.example and an idempotent seed. No committed secrets or fabricated metrics. Submission link/email is to be confirmed from recruiter.

Deadline is 72 hours from actual assessment email receipt; confirm timezone and exact timestamp. Do not infer a new deadline from file creation time.

## 14. Build sequence and freeze rules

| Phase | Definition of complete |
|---|---|
| 1. Foundation | Monorepo, config, env examples, DB connectivity, CI commands |
| 2. Core backend | Auth, assets, seed, validation, error handling; Code0 checkpoints 1–3 |
| 3. Monitoring | Simulation, telemetry, scores, deduplication, impact graph, incident service, sockets |
| 4. Core frontend | Login, overview, asset list, incident details, simulation lab, real API connections |
| 5. 3D integration | Facility GLB/geometry, stable IDs, status updates, inspector, fallback |
| 6. Analytics + landing | Focused historical view and creative introductory animation using shared assets |
| 7. Verification | Real debugging/review + testing Code0 checkpoints, fix failures, run acceptance demo |
| 8. Delivery | Verified README, screenshots/demo, deployment, clean public Git history |

Build a vertical slice early (one asset -> telemetry -> incident -> UI) before expanding. Keep a functional checkpoint and avoid replacing a working architecture for visual polish. Must-ship: login, asset model, real MongoDB persistence, simulation, telemetry, incident lifecycle, impact analysis, connected 3D view, core tests and documentation. Target: analytics and the creative landing page. Defer advanced motion, settings, PDF/export, external notifications, expanded facilities and excessive model detail if time is tight. Remove any unfinished UI instead of shipping fake controls.

### Definition of done

- [ ] React/Express/Node/MongoDB full-stack app installs and runs from README.
- [ ] Real persistent asset and incident workflows work with validation and error handling.
- [ ] Simulated telemetry drives real-time equipment visuals and incident logic.
- [ ] Dependency analysis explains potential downstream impact.
- [ ] Incident lifecycle and recovery workflow are demonstrable.
- [ ] 3D assets correspond to backend asset IDs; fallback works.
- [ ] Main interface is spacious, accessible and follows Design.md.
- [ ] Tests, lint, typecheck and build have actually been run and results recorded.
- [ ] 3–5 genuine Code0 activities documented with independent verification.
- [ ] Public repository contains README, setup, demo, limitations and no secrets.
- [ ] Deployment has been tested or explicitly marked unverified/unavailable.
- [ ] Sujal can explain architecture, code paths, database schema, algorithms and test cases.

**Implementation decisions made for this specification:** shared synthetic demo workspace, one scheduler process, bounded telemetry, threshold-based detection rather than trained ML, deterministic scoring, explicit recovery rules, a non-destructive simulation reset, and a shared 3D layout manifest. These are proposed engineering defaults to be adjusted only with explicit justification. No code, models, test results or deployment are claimed to exist yet.
