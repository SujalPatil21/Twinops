# TwinOps database schema

MongoDB stores the inventory, sampled observations and human decisions separately. Reading the current 19 seeded assets does not require scanning telemetry. Historical samples can expire while incidents retain the threshold and initial impact snapshot. Live topology can change independently of that snapshot.

[Activity 2](#activity-2) · [HTTP contracts](API_REFERENCE.md) · [Simulation](SIMULATION_ENGINE.md)

## Model relationships

These names come from loading the six local Mongoose models without a database connection. References are application-managed. The diagram distinguishes ObjectId references from string identifiers in audit records. Settings are independent.

```mermaid
erDiagram
    assets }o--o{ assets : "dependencyIds upstream"
    assets ||--o{ telemetries : "assetId"
    assets ||--o{ incidents : "origin assetId"
    incidents }o--o{ assets : "impactedAssetIds at detection"
    users |o..o{ auditlogs : "logical actorId string"
    users {
      ObjectId _id PK
      string email UK
      string passwordHash
      string role
    }
    assets {
      ObjectId _id PK
      string code UK
      string slot
      ObjectIdArray dependencyIds
      Map thresholds
      string status
      date archivedAt
    }
    telemetries {
      ObjectId _id PK
      ObjectId assetId FK
      date recordedAt
      object metrics
      string computedStatus
      number healthScore
    }
    incidents {
      ObjectId _id PK
      ObjectId assetId FK
      string anomalyKey
      boolean isOpen
      boolean recoveryEligible
      string status
      ObjectIdArray impactedAssetIds
      array timeline
    }
    auditlogs {
      ObjectId _id PK
      string actorId
      string entityType
      string entityId
      date timestamp
    }
    settings {
      ObjectId _id PK
      string key UK
      number simulationIntervalMs
    }
```

## Fields and declared indexes

Source files are relative to `backend/src/modules/`. Each collection also has its normal MongoDB `_id` key. The following are schema declarations. Confirm actual indexes on the target deployment before relying on them.

| Model / file | Data and constraints | Declared indexes, in order |
|---|---|---|
| User · `auth/user.model.ts` | `users` stores normalized trimmed lowercase email, bcrypt hash, OPERATOR role and timestamps. API DTOs exclude hashes. | Unique email ascending |
| Asset · `assets/asset.model.ts` | `assets` stores uppercase code, 2–80 character name, type, zone, modelKey, slot, position, rotationY, thresholds map, upstream IDs, status, nullable score 0–100, lastSeenAt, revision, archivedAt and timestamps. | Unique code ascending, unique slot ascending only where archivedAt is null, compound zone/type/archivedAt ascending |
| Telemetry · `telemetry/telemetry.model.ts` | `telemetries` is an ordinary collection with asset reference, recordedAt, Mixed metrics, computedStatus and required score 0–100. | assetId ascending + recordedAt descending, separate recordedAt ascending TTL of 604800 seconds (seven days). Expiry is asynchronous. |
| Incident · `incidents/incident.model.ts` | `incidents` stores asset, anomalyKey, triggering metric/value, threshold snapshot, current/peak severity, status, isOpen, recoveryEligible, detected/lastSeen/recovered/acknowledged/resolved times, count, impact IDs, resolution note, timeline, revision and timestamps. Timeline entries use string timestamps, actor ID, actor email, action and optional note. | Unique assetId + anomalyKey ascending only where isOpen is true, isOpen/severity ascending + lastSeenAt descending, status ascending + detectedAt descending |
| AuditLog · `audit/auditLog.model.ts` | `auditlogs` stores actorId, OPERATOR or SYSTEM, action, entityType, entityId, timestamp and optional Mixed context. The IDs are strings and can refer to a scheduler or other non-document entity. | entityType/entityId ascending + timestamp descending |
| Settings · `settings/settings.model.ts` | `settings` stores key singleton and simulationIntervalMs (2000–30000, default 5000), with timestamps. | Unique key ascending |

## Validation and integrity

- `assets/asset.schema.ts` trims codes, validates numeric threshold pairs and finite values, and checks the metric set on create. `asset.service.ts` checks type and zone against the shared slot, derives transforms and model key, merges thresholds, checks supported keys and enforces order on edits. The supplied direction and unit are not checked against the canonical metric. For example, reversing the battery direction can invert the alarm.
- The service deduplicates dependency strings, checks active references and rejects self-links. `dependencyGraph.ts` tests whether proposed providers can reach the edited node. Graph mutations serialize inside one process. MongoDB references alone do not prevent dangling edges. Ordinary archive rejects open origin incidents and active downstream references, frees the slot and retains the code and history.
- `incidents/incident.schema.ts` validates operator targets and optional notes. The service checks legal transitions, trims resolution notes and rechecks a latest reading when available. The check and final save are separate. The partial unique index prevents two open records with the same key when installed. It does not protect every lifecycle update.
- `telemetry.model.ts` uses Mixed, so field-level metric checks depend on generation and evaluation. Missing or nonfinite metrics are skipped by the evaluator. The scheduler maps a no-data evaluation to NORMAL. Treat absent data as unknown and prevent it from counting as recovery.
- Duplicate code/slot prechecks return conflicts. Unexpected database failures reach the general error handler. Audit writes after operator changes can fail independently of data already saved.

## Connection, seeding and retention

`backend/src/config/db.ts` enables strictQuery, connects with Mongoose, exposes readiness and disconnects during shutdown. `backend/src/server.ts` waits for connection before listening. The scheduler's multi-document transaction needs a replica set. The supplied Compose file specifies rs0, a persistent volume and a host port without a loopback-only binding. Use an isolated development environment. Network reachability was not tested.

`scripts/seed/seed.ts` uses the application target. `seed/seedService.ts` upserts the operator by normalized email and settings by singleton key. It filters 21 manifest slots to 19 initial codes, inserts missing assets, then resolves dependency codes to ObjectIds. The second pass fills empty dependency arrays. Unresolved codes are filtered out. Repeating the seed may replace a password hash and restore deliberately cleared edges. Existing assets retain custom fields and archive state. The passes are separate, so a failure can leave a partial seed. Run only against an intended development database.

With 19 active assets and one successful tick every five seconds the nominal load is 328,320 readings per day. Actual cadence also includes processing time. The asset/time index supports per-asset history. Cross-asset analytics, newest-first incident sorting and dependency lookups merit query-plan inspection before adding indexes. Analytics currently takes the earliest limited samples in a time window. Audit and incident history have no declared TTL.

## Developer verification pending

Inspect collection names and installed indexes on a disposable replica set. Run seed twice there, compare inventory, edited edges and credentials, try conflicting active slots, resolve and re-trigger an incident, then inspect persisted snapshots. Keep the application database separate from destructive tests.

---

<a id="activity-2"></a>

# Activity 2 — Database and validation review

TwinOps · Frigga Cloud Software Developer Intern Assessment · Working-tree review in this session.

## 2. Actual task requested

Verify six models, references, indexes, validators, graph safety, transaction boundaries and seeding.

## 3. Actual prompt used

Verbatim excerpt from the single combined request. This activity was part of that request.

> Review the actual MongoDB and Mongoose implementation.

## 4. Files inspected

Paths are relative to the repository root. `backend/src/config/db.ts`, `backend/src/modules/{auth/user,assets/asset,telemetry/telemetry,incidents/incident,audit/auditLog,settings/settings}.model.ts`, asset and incident schemas/services, `assets/dependencyGraph.ts`, `seed/seedService.ts`, `scripts/seed/seed.ts`, `shared/src/constants/metrics.ts` and `docker-compose.yml`. See the [ER diagram](DATABASE_SCHEMA.md).

## 5. Relevant functions and modules

`connectDatabase`, `validateThresholdsForType`, `validateDependencyIds`, `hasDependencyCycle`, `archiveAsset`, `seedDatabase` and the scheduler transaction.

## 6. Implemented behavior

Stable codes identify equipment. Each active slot has one occupant. References use ObjectIds and the service builds a reverse graph in memory. Separate sampling history and incident snapshots preserve an investigation after telemetry expires.

## 7. Code0 findings

Local model metadata identifies `telemetries` as the actual collection. Asset edits deduplicate repeated dependency IDs. The seed upserts by code but the operator hash is written on every run. The second pass treats empty dependency lists as uninitialized.

## 8. Code0 recommendations

Keep partial unique constraints. Validate direction and unit from the shared metric definition. Make seed changes to existing accounts and graph edges explicit.

## 9. Issues and severity

- **High** — Re-seeding may reset access to a credential exposed by the demo helper. The Compose port is not restricted to loopback. External exposure is unverified.
- **High** — The scheduler loads assets before entering the transaction. Archive and tick operations can race because the graph queue does not include ticks.
- **Important** — A permitted threshold pair can use an incorrect unit or direction. Mixed samples lack schema-level metric checks.
- **Optional** — Profile time-window and dependency queries as history grows.

## 10. Suggested improvements and applied changes

**Pending engineering changes** — Use insert-only operator setup unless rotation is explicit. Scope development MongoDB to local access. Re-read active assets within each transaction attempt and guard archive against changes. Check index deployment before serving traffic.

**Applied in this activity** — Updated [database documentation](DATABASE_SCHEMA.md) and recorded this review. Application source, tests and configuration remain unchanged.

## 11. Source evidence

`backend/src/modules/seed/seedService.ts:28` and line 92 show the two repeat-run effects. `backend/src/jobs/simulationScheduler.ts:370` reads before line 389. `backend/src/modules/assets/asset.service.ts:319` checks references before saving. `backend/src/modules/incidents/incident.model.ts:154` declares open-key uniqueness.

## 12. Expected outcome

Repeated initialization preserves intentional edits and credentials. Archived equipment stops producing samples, and canonical metric interpretation survives configuration edits.

## 13. Verification commands and manual checks

Inspect Mongoose model names and schema indexes offline. On an isolated replica set, try duplicate slots, repeated dependency IDs, a two-node cycle and a concurrent archive. Confirm one active incident per key.

## 14. Actual verification results

Loaded the six models without connecting and inspected the declared indexes. Confirmed two telemetry indexes, two partial unique constraints across assets and incidents, and 19 seeded slots plus two reserves. No application database or migration was used.

## 15. Known limitations

Model definitions cannot prove live indexes, cleanup schedules, query performance or exposure.

### Developer verification pending

Check the real disposable database indexes and compare the results of two seed passes. No independent verification by Sujal is claimed.

[Session evidence](CODE0_USAGE.md) · [Verification log](TESTING.md)
