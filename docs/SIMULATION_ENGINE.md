# Simulation engine

[Activity 3](code0/03_BACKEND_AND_SIMULATION_REVIEW.md) · [HTTP and Socket.IO](API_REFERENCE.md) · [Tests](TESTING.md)

## One active process

`backend/src/jobs/simulationScheduler.ts` exports one scheduler. `serialize` chains control calls on a promise queue. A failed control does not permanently poison the queue. The timer callback itself runs outside it.

| Operation | What the current implementation does |
|---|---|
| Start | Returns current state if running. Reads the persisted interval, sets running, increments generation, emits status, awaits operator audit, then schedules the first tick after 50 ms. |
| Timer | Clears the timer reference, checks running and generation, stores the active promise, and schedules another timeout only in its finalizer if still current. The interval is a delay after completion. |
| Stop | Marks stopped, advances generation, clears any timer and waits for the current tick. Preserves overrides, counters and last persisted equipment status. |
| Reset | Stops and waits, then clears overrides and streaks. Telemetry, inventory and incidents remain. |
| Inject / restore | Stores one compatible fault per ID or deletes it. An already scheduled timeout is replaced with a 250 ms delay. Running ticks can still be processing. |
| Preset | Clears existing overrides, resolves codes of active equipment, skips missing/incompatible entries, emits status and reschedules a pending timer after 150 ms. |
| Change interval | The settings route persists 2000–30000 ms, then the scheduler updates its delay and replaces a pending timer. |

There is no ordinary overlapping timer path in the single-process loop. The public `executeTick` only checks generation at entry. The integration test calls it manually while stopped, outside the normal timer guard. Never schedule a second owner.

## Scenarios and samples

`shared/src/constants/metrics.ts` defines units, thresholds, compatible faults, baseline, limits and jitter. `telemetryGenerator.ts` draws a value within baseline ± jitter, clamps to the configured normal range and rounds to two decimals. The scheduler uses Math.random. The seeded helper is used in tests. Overrides assign fixed readings, so custom thresholds can change the observed severity.

| Type | Metrics | Compatible faults |
|---|---|---|
| SERVER | CPU, memory, internal temperature, power | TEMPERATURE_SPIKE, POWER_FAILURE |
| COOLING | outlet temperature, load, fan RPM | COOLING_FAILURE, TEMPERATURE_SPIKE |
| UPS | battery, load, power | POWER_FAILURE |
| NETWORK | utilization, latency, packet loss | NETWORK_FAILURE |

- **NORMAL_OPERATIONS** and **RECOVERY** both clear overrides. They neither start a stopped scheduler nor close incidents.
- **DEGRADED_INFRASTRUCTURE** requests warnings for RACK-03 temperature, RACK-07 power, COOL-02 cooling and UPS-02 power.
- **MULTI_SYSTEM_FAILURE** requests critical cooling on COOL-03 and critical power on UPS-02, plus warnings on RACK-05 temperature, RACK-06 power, COOL-01 cooling and NET-02 network. An apply count counts compatible overrides. It cannot predict the number of open incidents.

For a default cooling failure the critical override sets outlet temperature to 36.5 °C, fan to 420 RPM and load to 97%. These cross 33 °C high, 800 RPM low and 95% high limits. `healthEvaluator.ts` assigns 0, 0.5 or 1 penalty to normal, warning or critical. Score is rounded 100 × (1 − mean penalty), bounded to 0–100. It returns the first critical metric in threshold iteration order, otherwise the first warning. Health changes immediately. With these three critical readings the score is 0.

## Persistence and propagation

The scheduler reads active equipment, snapshots the graph and starts a MongoDB session. Inside `withTransaction` it generates and evaluates each sample, saves asset status, score, revision and time, advances streaks, processes incidents and inserts the telemetry batch. When the commit succeeds and generation still matches, it installs the working streak map and publishes buffered events. The transaction covers all active assets in the tick. One asset write failure can abort the batch.

`backend/src/modules/assets/dependencyGraph.ts` stores upstream IDs per dependent. `hasDependencyCycle` replaces a proposed adjacency list and uses an explicit stack to check whether a provider reaches the edited node. `computeDownstreamImpact` builds the reverse provider-to-dependent map, marks the origin visited and visits children breadth first, marking at enqueue. It omits the origin and returns unique IDs at minimum hop depth, including in a defensive cycle. The traversal visits each vertex and edge at most once. Repeated JavaScript array shifts may add queue cost.

For the seed graph, COOL-01 supplies RACK-01 through RACK-04. NET-01 also reaches NET-03 and the two upper racks through that switch. Impact describes risk. It does not modify downstream telemetry. `incident.service.ts` stores initial impacted IDs and computes current impact again on detail lookup.

## Detection and lifecycle

The intended thresholds are three consecutive abnormal samples for warning, two consecutive critical samples for critical and three consecutive normal samples for recovery. The implementation has important exceptions.

| Input or condition | Observed or source-derived result | Needed behavior |
|---|---|---|
| Critical, normal, critical | Direct detector call returned critical | Break detection streak immediately on normal |
| Warning, normal, warning, normal, warning | Direct call returned warning | Only count consecutive abnormal samples |
| Warning, warning, critical | Direct call returned critical with criticalCount 1 | Keep warning severity until two critical readings |
| Server power failure then temperature spike | Generated readings plus current asset-keyed detector qualified CPU on the second sample | Independent counters per asset and metric, or define a single explicit scenario key |
| Three normals on the asset | Marks all open incidents on it eligible | Evaluate recovery for the original triggering metric |
| Eligible, one relapse, one normal | Eligibility may remain true because the first relapse has not triggered an upsert | Revoke eligibility on the first renewed abnormality |
| No evaluable measurements | The evaluator returns NO_DATA and the scheduler converts it to NORMAL | Exclude missing data from recovery |

`upsertSustainedIncident` searches for one open `METRIC:<name>` record on the asset, then saves it or creates one. The partial unique index protects against duplicate open keys when installed. It does not prevent duplicate notifications, multiple valid metric keys, or double counting. The service overwrites triggeringValue on updates, retaining the initial note and threshold snapshot. Preserve an immutable original value and add a latest value if both are needed.

An operator can move DETECTED → ACKNOWLEDGED → INVESTIGATING → RESOLVED or resolve directly from ACKNOWLEDGED. Resolution needs nonblank notes and eligibility. Latest telemetry is checked when available, then the incident is saved separately. A concurrent tick can change that decision. Reset and restore never count as manual resolution.

## Failure handling to improve

1. Snapshot overrides once per tick. Build a replacement preset before swapping the map. Currently a tick can see cleared or mixed overrides while database work awaits.
2. Make the callback retry-safe. Pending events, working streaks and mutable asset documents outlive a callback attempt. A retry can double advance counts or emit a rolled-back incident. Rebuild attempt state inside the callback and return only committed results. See [MongoDB retry behavior](https://www.mongodb.com/docs/drivers/node/current/crud/transactions/).
3. Serialize conflicting transitions with revision and expected status predicates. Update recovery eligibility even for a single relapse. Reject resolution if the required reading is absent. Do the check and state change within one consistency boundary.
4. Catch failures around the initial asset query, session startup and teardown as well as the transaction. Otherwise the timer's promise can reject without a handler. If the start audit fails, running may already be true with no timer. Publish running only after successful startup or roll back.
5. During stop/reset, a transaction already running may commit while the generation check suppresses its events. Refetch final snapshots when stopped. Decide explicitly whether restarting a stopped simulation resumes streaks or clears them.

## Developer verification pending

On an isolated database, delay a tick across Stop and Reset, issue two starts, interrupt a warning streak and race a resolution against renewed critical telemetry. Compare documents, counts, event IDs and status in two browsers. The interleavings above are source analysis unless explicitly identified as direct checks.
