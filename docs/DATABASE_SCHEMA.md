# TwinOps — MongoDB Database Schema

TwinOps uses MongoDB (MongoDB Atlas in production; Docker single-node replica set `rs0` for local transactions) via Mongoose.

## Collections

### 1. `users` (`backend/src/modules/auth/user.model.ts`)
- `email`: `string` (unique, normalized lowercase, trimmed)
- `passwordHash`: `string` (bcrypt hash, never returned in API responses)
- `role`: `'OPERATOR'`
- `createdAt`, `updatedAt`: UTC timestamps

### 2. `assets` (`backend/src/modules/assets/asset.model.ts`)
- `code`: `string` (unique uppercase, e.g. `RACK-01`, `COOL-01`, `UPS-01`, `NET-01`)
- `name`: `string` (2–80 chars)
- `type`: `'SERVER' | 'COOLING' | 'UPS' | 'NETWORK'`
- `zone`: `'A' | 'B' | 'C' | 'D'`
- `modelKey`: `string` (`server`, `cooling`, `ups`, `network`)
- `slot`: `string` (partial unique index `{ slot: 1 }` where `archivedAt: null`)
- `position`: `{ x: number, y: number, z: number }` (Three.js Y-up metres; floors at `y=0`, `y=2.9`, `y=5.55`)
- `rotationY`: `number` (Euler radians)
- `thresholds`: `Map<string, { direction, warning, critical, unit }>`
- `dependencyIds`: `ObjectId[]` (references upstream provider `Asset` documents; cycle-validated)
- `status`: `'NORMAL' | 'WARNING' | 'CRITICAL' | 'OFFLINE' | 'PAUSED' | 'NO_DATA'`
- `healthScore`: `number | null` (`0..100`)
- `lastSeenAt`: `Date | null`
- `revision`: `number` (monotonic revision guard for Socket.IO vs. REST)
- `archivedAt`: `Date | null`

### 3. `telemetry` (`backend/src/modules/telemetry/telemetry.model.ts`)
- `assetId`: `ObjectId` (ref `Asset`)
- `recordedAt`: `Date` (7-day TTL index `expireAfterSeconds: 604800`)
- `metrics`: `Record<string, number>` (type-specific metrics)
- `computedStatus`: `AssetStatus`
- `healthScore`: `number`
- Index: `{ assetId: 1, recordedAt: -1 }`

### 4. `incidents` (`backend/src/modules/incidents/incident.model.ts`)
- `assetId`: `ObjectId` (ref `Asset`)
- `anomalyKey`: `string` (e.g. `METRIC:utilizationPct`)
- **Partial Unique Index:** `{ assetId: 1, anomalyKey: 1 }` with `partialFilterExpression: { isOpen: true }` for atomic deduplication
- `triggeringMetric`, `triggeringValue`, `thresholdSnapshot`
- `severity`, `peakSeverity`: `'WARNING' | 'CRITICAL'`
- `status`: `'DETECTED' | 'ACKNOWLEDGED' | 'INVESTIGATING' | 'RESOLVED'`
- `isOpen`: `boolean`, `recoveryEligible`: `boolean`
- `detectedAt`, `lastSeenAt`, `count`, `recoveredAt`, `acknowledgedAt`, `resolvedAt`, `resolutionNote`
- `impactedAssetIds`: `ObjectId[]` (initial downstream BFS snapshot)
- `timeline`: `[{ timestamp, actorId, actorEmail, action, note? }]`
- `revision`: `number`

### 5. `auditlogs` (`backend/src/modules/audit/auditLog.model.ts`)
- `actorId`, `actorType` (`OPERATOR | SYSTEM`), `action`, `entityType`, `entityId`, `timestamp`, `context`
- Index: `{ entityType: 1, entityId: 1, timestamp: -1 }`

### 6. `settings` (`backend/src/modules/settings/settings.model.ts`)
- `key`: `'singleton'` (unique)
- `simulationIntervalMs`: `number` (`2000..30000`, default `5000`)
