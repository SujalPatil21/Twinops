# TwinOps API reference

`backend/src/app.ts` mounts six routers under `/api/v1` plus the health handler at both `/health` and `/api/v1/health`. All paths below are relative to `/api/v1`. Request and response examples are illustrative JSON derived from controllers and shared types. IDs and timestamps are synthetic. No live credentials or captured sessions appear here.

## Access and response rules

- Health and login are public. Everything else requires a signed operator JWT in the HttpOnly `twinops_token` cookie. Cookies have a four-hour max age. JWT expiry is configured independently. The browser API client includes credentials.
- Authenticated writes require a readable `twinops_csrf` cookie and equal `x-csrf-token` header. A supplied Origin must match CLIENT_ORIGIN. The middleware accepts an absent Origin. Login has its own authentication rate limiter. Logout uses auth and CSRF without the general mutation limiter.
- Express parses JSON up to 256 KB. Each mutation router sets its own rate limiter of 120 requests/minute in ordinary environments. Login allows 15/minute. Test limits are 500 and 200 respectively. Use `Content-Type: application/json` for JSON bodies.
- Success wraps the result as `{"success":true,"data":...}`. List responses also contain `meta` with page, limit and total. HTTP 200 is the default success. Asset creation returns 201. Times are ISO strings, reference IDs are 24-character hexadecimal strings. DTO fields use `id` rather than `_id`.

## Health and session

| Method and path | Input | Success data |
|---|---|---|
| GET /health | None | status ok or degraded, service twinops-server, database connected or disconnected, timestamp. Both return 200. |
| POST /auth/login | JSON email (trimmed, valid), password (nonempty) | operator object and two Set-Cookie headers |
| GET /auth/me | Auth cookie | operator with id, email, role OPERATOR |
| POST /auth/logout | Auth + CSRF, no body | loggedOut true, clears cookies and disconnects local sockets for this operator |

Login shape with nonfunctional placeholders, followed by an example of the response shared by login and me.

```json
{"email":"operator@example.invalid","password":"<enter locally>"}
```
```json
{"success":true,"data":{"operator":{"id":"111111111111111111111111","email":"operator@example.invalid","role":"OPERATOR"}}}
```

## Assets

All reads use authentication. POST, PATCH and DELETE also require CSRF. `:id` is the MongoDB asset ID. The stable equipment code is a separate field.

| Method and path | Parameters / body | Success data |
|---|---|---|
| GET /assets | page ≥1, limit 1–100 (defaults 1,25), search ≤80 trimmed characters, type, zone, status, includeArchived true/false (default false) | Paginated AssetDTO array sorted by code. Search escapes regex characters. |
| POST /assets | code 3–20 alphanumeric or hyphens, normalized uppercase, name 2–80, type, zone, slot 2–32, optional thresholds and dependencyIds | 201 AssetDTO. Slot must be compatible and free. |
| GET /assets/:id | ID | asset and latestTelemetry or null |
| PATCH /assets/:id | Optional name, slot, thresholds and dependencyIds. Moving slot also changes zone and transforms. | Updated AssetDTO |
| DELETE /assets/:id | ID, no body | Archived AssetDTO. Active origin incidents or downstream references block archive. |
| GET /assets/:id/telemetry | limit default 60, finite value bounded 1–200, nonfinite falls back to 60 | Newest N samples returned in chronological order |
| GET /assets/:id/impact | Active asset ID | originAssetId and impacted array of assetId, code, name, depth |

Types are SERVER, COOLING, UPS and NETWORK. Zones are A–D. Status filters accept NORMAL, WARNING, CRITICAL, OFFLINE, PAUSED and NO_DATA. A HIGH_IS_BAD threshold requires warning below critical. LOW_IS_BAD reverses that order. Both limits must be finite and units 1–16 characters. Missing assets or incorrect placements fail validation. The service deduplicates dependency IDs, rejects missing/archived or self references, and reports graph cycles as conflicts.

Example create for a reserved slot if available, followed by an independent patch example.

```json
{"code":"RACK-11","name":"Lab rack","type":"SERVER","zone":"A","slot":"A-RACK-11","dependencyIds":[]}
```
```json
{"name":"Lab rack east","thresholds":{"internalTempC":{"direction":"HIGH_IS_BAD","warning":65,"critical":78,"unit":"°C"}}}
```

The `AssetDTO` contains id, code, name, type, zone, modelKey, slot, position (x/y/z), rotationY, thresholds, dependencyIds, status, healthScore, lastSeenAt, revision, archivedAt, createdAt and updatedAt. A sample includes id, assetId, recordedAt, metrics, computedStatus and healthScore.

Example responses for an empty search and an asset with no dependents.

```json
{"success":true,"data":[],"meta":{"page":1,"limit":25,"total":0}}
```
```json
{"success":true,"data":{"originAssetId":"222222222222222222222222","impacted":[]}}
```

## Incidents

| Method and path | Input | Success data |
|---|---|---|
| GET /incidents | page and limit as for assets, optional status, severity WARNING/CRITICAL, assetId and isOpen true/false | Paginated IncidentDTO array sorted open first then latest lastSeenAt. Omit isOpen to include both. |
| GET /incidents/:id | Incident ID | incident and currentImpactedAssetIds. The original snapshot remains in incident.impactedAssetIds. |
| PATCH /incidents/:id | CSRF, status and optional resolutionNote up to 500 trimmed characters | Updated IncidentDTO. Acknowledge before investigation or resolution. Resolve only with notes and recovery eligibility. |

Request bodies representing separate actions.

```json
{"status":"ACKNOWLEDGED"}
```
```json
{"status":"INVESTIGATING"}
```
```json
{"status":"RESOLVED","resolutionNote":"Airflow restored and readings checked."}
```

IncidentDTO includes id, assetId, anomalyKey, triggeringMetric, triggeringValue, thresholdSnapshot, severity, peakSeverity, status, isOpen, recoveryEligible, detectedAt, lastSeenAt, count, recoveredAt, impactedAssetIds, acknowledgedAt, resolvedAt, resolutionNote, timeline and revision. Timeline entries have timestamp, actorId, actorEmail, action and optional note. See `shared/src/types/domain.ts` and [recovery caveats](SIMULATION_ENGINE.md).

## Simulation and settings

Every write below requires auth and CSRF. Status describes the process-local scheduler. A fault command can succeed while stopped.

| Method and path | Input | Success data |
|---|---|---|
| GET /simulation/status | None | SimulationStatusDTO |
| POST /simulation/start | No body | Current or newly started status |
| POST /simulation/stop | No body | Stopped status after waiting for the active scheduled tick |
| POST /simulation/faults | assetId, faultType, optional severity WARNING or CRITICAL (default CRITICAL) | Status after replacing the override for that asset |
| DELETE /simulation/faults/:assetId | Valid ID | Status after deleting that key, even if already absent |
| POST /simulation/preset | preset NORMAL_OPERATIONS, DEGRADED_INFRASTRUCTURE, MULTI_SYSTEM_FAILURE or RECOVERY | status, appliedCount, skippedCodes |
| POST /simulation/reset | No body | Stopped status, overrides and counters cleared, persisted records retained |
| GET /settings | None | simulationIntervalMs and updatedAt. Creates missing singleton with 5000 ms. |
| PATCH /settings | simulationIntervalMs coerced to integer, 2000–30000 | Saved interval and updatedAt |

Fault types are TEMPERATURE_SPIKE, COOLING_FAILURE, POWER_FAILURE and NETWORK_FAILURE. See [compatibility](SIMULATION_ENGINE.md). Distinct example bodies for fault, preset and interval.

```json
{"assetId":"222222222222222222222222","faultType":"POWER_FAILURE","severity":"WARNING"}
```
```json
{"preset":"MULTI_SYSTEM_FAILURE"}
```
```json
{"simulationIntervalMs":3500}
```

An illustrative recovery preset response after clearing overrides.

```json
{"success":true,"data":{"status":{"running":true,"intervalMs":5000,"generation":1,"activeFaults":[],"updatedAt":"2026-12-19T08:20:00.000Z"},"appliedCount":0,"skippedCodes":[]}}
```

## Analytics

| Authenticated GET | Parameters | Success data |
|---|---|---|
| /analytics/overview | None | totalAssets, statusCounts, aggregateHealthScore (rounded mean of numeric scores or null), openIncidents, criticalIncidents |
| /analytics/series | Optional assetId, metric 1–40 characters (default cpuPct), hours 1–168 (default 24), limit 10–500 (default 120) | Points with assetId, recordedAt and value. Filters by metric existence, sorts oldest first and limits before mapping numeric values. |
| /analytics/incidents | hours 1–168 (default 24) | byStatus, bySeverity, resolvedCount and mttrMs or null. Filters by detection time, then averages resolved duration. |

Example for `GET /api/v1/analytics/series?metric=cpuPct&hours=1&limit=20` with only one matching sample.

```json
{"success":true,"data":[{"assetId":"222222222222222222222222","recordedAt":"2026-12-19T08:20:00.000Z","value":42.1}]}
```

## Errors

`backend/src/middleware/errorHandler.ts` maps known application errors and Zod failures. Zod includes flattened details. Unexpected errors receive a generic 500. Malformed or oversized JSON parser errors currently lack a dedicated mapping, so do not rely on 400/413 for those cases.

| HTTP | Code | Typical reason |
|---|---|---|
| 400 | VALIDATION_ERROR | Invalid field, incompatible fault or blank resolution note |
| 401 | UNAUTHORIZED | Missing/invalid session or invalid login |
| 403 | FORBIDDEN | CSRF missing/mismatched or supplied Origin rejected |
| 404 | NOT_FOUND | Unknown route, asset or incident |
| 409 | CONFLICT | Occupied slot, cycle, illegal transition or recovery incomplete |
| 429 | RATE_LIMITED | Authentication or mutation limit reached |
| 500 | INTERNAL_ERROR | Unexpected server error |

```json
{"success":false,"error":{"code":"CONFLICT","message":"Cannot resolve incident before the triggering condition has recovered"}}
```

## Socket.IO contracts

The client uses credentials and connects explicitly after operator authentication. The server verifies the auth cookie during connection. Logout disconnects sockets by operator ID. The gateway does not schedule expiration for an already connected socket. REST mutations drive the simulation. No browser-supplied telemetry is needed.

| Event | Payload fields |
|---|---|
| telemetry:update | assetId, recordedAt, metrics, status, healthScore |
| asset:updated | assetId, status, healthScore (nullable), lastSeenAt (nullable), revision |
| incident:created and incident:updated | incidentId, assetId, status, severity, peakSeverity, recoveryEligible, lastSeenAt, revision |
| simulation:status | running, intervalMs, generation, activeFaults, updatedAt |

Each active fault has assetId, faultType, optional severity and injectedAt. Socket payloads do not use the REST envelope. The scheduler emits tick events after commit and a generation check. Operator incident transitions emit via their controller. Simulation control status has a separate emission path. Reconnect invalidates cached snapshots. Inspect `shared/src/types/socket.ts`, `backend/src/sockets/socketGateway.ts` and `frontend/src/app/SocketContext.tsx` together.

**Developer verification pending** — Run a real login, invalid CSRF check, fault and recovery sequence on isolated data. Compare JSON fields and socket deliveries with these examples. Never record session values.
