# TwinOps — REST & Socket.IO API Reference

Base URL: `/api/v1`

All responses follow a consistent envelope:
- Success: `{ "success": true, "data": ..., "meta"?: { "page": 1, "limit": 25, "total": 14 } }`
- Error: `{ "success": false, "error": { "code": "...", "message": "...", "details"?: ... } }`

Mutating authenticated requests require `HttpOnly` JWT cookie (`twinops_token`), matching `Origin` header, and double-submit CSRF header (`x-csrf-token` matching `twinops_csrf` cookie).

---

## Health
- `GET /health` or `GET /api/v1/health` — Returns `{ status: 'ok' | 'degraded', service, database, timestamp }`.

## Authentication
- `POST /api/v1/auth/login` — Body: `{ email, password }`. Sets `twinops_token` (`HttpOnly`) and `twinops_csrf` cookies.
- `GET /api/v1/auth/me` — Returns current authenticated `{ operator }`.
- `POST /api/v1/auth/logout` — Clears auth/CSRF cookies and disconnects active operator Socket.IO connections.

## Assets
- `GET /api/v1/assets` — Query: `page`, `limit`, `search`, `type`, `zone`, `status`, `includeArchived`.
- `POST /api/v1/assets` — Body: `{ code, name, type, zone, slot, thresholds?, dependencyIds? }`. Validates slot availability against `FACILITY_SLOTS` and threshold ordering.
- `GET /api/v1/assets/:id` — Returns `{ asset, latestTelemetry }`.
- `PATCH /api/v1/assets/:id` — Updates `name`, `slot`, `thresholds`, or `dependencyIds` (rejects cycles with `409`).
- `DELETE /api/v1/assets/:id` — Archives asset (`409` if open incidents or active downstream dependents exist).
- `GET /api/v1/assets/:id/telemetry` — Query: `limit` (default `60`, max `200`).
- `GET /api/v1/assets/:id/impact` — Returns BFS downstream potentially impacted assets `{ originAssetId, impacted: [{ assetId, code, name, depth }] }`.

## Incidents
- `GET /api/v1/incidents` — Query: `page`, `limit`, `status`, `severity`, `assetId`, `isOpen`.
- `GET /api/v1/incidents/:id` — Returns `{ incident, currentImpactedAssetIds }`.
- `PATCH /api/v1/incidents/:id` — Body: `{ status: 'ACKNOWLEDGED' | 'INVESTIGATING' | 'RESOLVED', resolutionNote? }`. Enforces lifecycle transitions, non-empty `resolutionNote`, and atomic recovery revalidation (`409` if still active).

## Simulation Lab
- `GET /api/v1/simulation/status` — Returns `{ running, intervalMs, generation, activeFaults, updatedAt }`.
- `POST /api/v1/simulation/start` — Idempotently starts the single-process simulation scheduler.
- `POST /api/v1/simulation/stop` — Awaits any in-flight tick and stops the scheduler.
- `POST /api/v1/simulation/faults` — Body: `{ assetId, faultType }`. Validates fault compatibility with asset type.
- `DELETE /api/v1/simulation/faults/:assetId` — Clears active fault override for an asset.
- `POST /api/v1/simulation/reset` — Stops simulation and clears fault overrides/volatile streaks without deleting inventory or history.

## Analytics
- `GET /api/v1/analytics/overview` — Returns `{ totalAssets, statusCounts, aggregateHealthScore, openIncidents, criticalIncidents }`.
- `GET /api/v1/analytics/series` — Query: `assetId?`, `metric`, `hours` (`1..168`), `limit` (`10..500`).
- `GET /api/v1/analytics/incidents` — Query: `hours` (`1..168`). Returns `{ byStatus, bySeverity, resolvedCount, mttrMs }`.

## Settings
- `GET /api/v1/settings` — Returns `{ simulationIntervalMs, updatedAt }`.
- `PATCH /api/v1/settings` — Body: `{ simulationIntervalMs }` (`2000..30000`).

---

## Socket.IO Events (Authenticated)
- `telemetry:update` — `{ assetId, recordedAt, metrics, status, healthScore }`
- `asset:updated` — `{ assetId, status, healthScore, lastSeenAt, revision }`
- `incident:created` / `incident:updated` — `{ incidentId, assetId, status, severity, peakSeverity, recoveryEligible, lastSeenAt, revision }`
- `simulation:status` — `{ running, intervalMs, generation, activeFaults, updatedAt }`
