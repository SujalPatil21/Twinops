# Activity 3 — Backend, simulation and API review

TwinOps · Frigga Cloud Software Developer Intern Assessment · Working-tree review in this session.

## 2. Actual task requested

Inspect request validation, operator authentication, simulation concurrency, graph traversal, anomaly detection, lifecycle transitions, persistence and events.

## 3. Actual prompt used

Verbatim excerpt from the single combined request. This activity was part of that request.

> Review the Node.js and Express backend.

## 4. Files inspected

Paths are relative to the repository root. `backend/src/{app.ts,server.ts,config/env.ts,config/logger.ts,middleware/auth.middleware.ts,middleware/errorHandler.ts,middleware/rateLimit.ts,jobs/simulationScheduler.ts,sockets/socketGateway.ts}`, all six routers under `backend/src/modules/`, auth, assets and incident controllers and services, `assets/dependencyGraph.ts`, `telemetry/{telemetryGenerator,healthEvaluator,anomalyService}.ts`, `shared/src/constants/metrics.ts` and `shared/src/types/socket.ts`.

## 5. Relevant functions and modules

`requireAuth`, `requireCsrfAndOrigin`, `serialize`, `scheduleNextTick`, `executeTick`, `advanceMetricStreak`, `upsertSustainedIncident`, `markOpenIncidentsRecovered`, `transitionIncidentStatus` and `computeDownstreamImpact`.

## 6. Implemented behavior

A signed operator cookie protects REST and the initial socket handshake. Authenticated changes compare CSRF cookie and header and reject mismatched supplied origins. Zod checks inputs. The scheduler waits for the active scheduled tick, calculates a score, traverses provider-to-dependent edges and commits samples, health and incident writes together. See [engine trace](SIMULATION_ENGINE.md) and [API examples](API_REFERENCE.md).

## 7. Code0 findings

Timer chaining and a generation guard avoid normal scheduled overlap. Controls serialize with each other. Ticks read a mutable fault map across awaited saves. A preset clears it before its lookup. The partial unique incident index is helpful but the service uses read/save or create. The duplicate-key fallback retries a lookup in the same session and updates only count, time and revision. It does not restore full severity and recovery semantics.

## 8. Code0 recommendations

Keep the single timer. Snapshot fault inputs, create fresh state for each transaction attempt, advance streaks by asset and metric, and guard every lifecycle write with expected status and revision. Retain original trigger data.

## 9. Issues and severity

- **Critical** — Normal samples retain earlier abnormal counts. Different triggering metrics share an asset key. A single critical after two warnings can produce a critical incident.
- **Critical** — The resolver reads eligibility, asset and telemetry before saving. A later tick can invalidate the decision. Eligibility can also survive a single relapse.
- **High** — Driver retries can reuse discarded event buffers. The initial asset query and session creation sit outside the tick catch. A failed start audit can leave running true with no timer.
- **High for a public deployment** — JWT configuration has a signing fallback, cookie security defaults off, and the login helper uses the seed fallback. The gateway checks JWTs at admission, without a separate origin check or expiry timer. Actual deployed settings were not inspected.
- **Important** — Unhandled body parser errors fall through to 500. Analytics returns the oldest limited points, so a recent outage can disappear from a long query.

## 10. Suggested improvements and applied changes

**Pending engineering changes** — Reset detection on the first normal sample, track recovery separately and revoke it immediately on relapse. Use conditional writes and return 409 to a losing operator. Handle duplicate-key errors at the transaction boundary. Make production secrets mandatory, validate secure cookie settings, reject untrusted socket origins, expire sessions and handle parsing errors without logging raw request bodies. See [OWASP WebSocket guidance](https://cheatsheetseries.owasp.org/cheatsheets/WebSocket_Security_Cheat_Sheet.html).

**Applied in this activity** — Updated the API reference, documented the simulation engine and recorded this assessment. Application source, tests and configuration remain unchanged.

## 11. Source evidence

`backend/src/modules/telemetry/anomalyService.ts:30` retains counts and line 61 passes through severity. `backend/src/jobs/simulationScheduler.ts:381` allocates callback state, line 404 reads overrides and line 447 chooses the asset key. `backend/src/modules/incidents/incident.service.ts:246` checks recovery before line 299 saves. `backend/src/sockets/socketGateway.ts:41` checks a new connection.

## 12. Expected outcome

Transient and mixed faults cannot satisfy a sustained threshold accidentally. A committed sample contributes once and a stale operator action cannot close a renewed failure.

## 13. Verification commands and manual checks

Run the backend unit tests and the isolated integration suite in [Testing](TESTING.md). Delay a tick, change a preset, stop and restart, and compare final database rows to observed events. Attempt simultaneous resolution and reinjection.

## 14. Actual verification results

The six health/anomaly unit tests passed in the targeted thread run. Independent calls to the real generator, evaluator and streak helper reproduced interrupted critical and warning detections, premature critical escalation and a cross-metric false positive. The Security Reviewer independently identified the resolution race and retry buffers.

## 15. Known limitations

Direct checks cover the pure logic. Races are source-derived, without a forced database conflict. Existing tests call executeTick manually and do not establish timer behavior.

### Developer verification pending

Confirm timer ownership, socket expiry, stale-action rejection and the demonstrated incident count on a disposable replica set. No independent verification by Sujal is claimed.

[Session evidence](CODE0_USAGE.md) · [Verification log](TESTING.md)
