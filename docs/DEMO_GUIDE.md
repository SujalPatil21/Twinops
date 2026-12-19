# TwinOps — Interactive Demonstration Guide

Follow this end-to-end walkthrough to demonstrate TwinOps's V5.1 multi-level digital twin, real-time telemetry, cross-floor dependency propagation, and incident lifecycle.

## 1. Public Landing Experience (`/`)
1. Open `http://localhost:5173/`.
2. Observe the centered **Infrastructure, alive.** hero with the interactive 19-asset facility model, breathing `#00F04C` status indicators, and rotating cooling fans.
3. Click category filters (**Compute**, **Cooling**, **Power**, **Network**) beside the model and drag to rotate.
4. Scroll smoothly through:
   - **Beneath the infrastructure:** Camera glides down to Level 00 (underground utility trench).
   - **Three operational floors:** Camera climbs across Level 01, Level 02, and Level 03.
   - **When infrastructure fails:** Background transitions to Graphite; click **Replay NET-01 failure** to watch `NET-01` turn red, `RACK-01..04` + `NET-03` + `RACK-09`/`RACK-10` turn amber, and then recover.
5. Click **Launch demo**.

## 2. Authentication (`/login`)
1. Click **Fill seeded demo credentials** (`operator@twinops.local`).
2. Click **Sign in** to establish the `HttpOnly` JWT + CSRF session and authenticated Socket.IO connection.

## 3. Simulation, Mixed-Health Presets & Fault Injection (`/app/simulation`)
1. Open **Simulation Lab**. The right-hand charcoal inspection chamber loads the selected equipment's individual `.glb` model (`server_rack.glb`, `cooling_unit.glb`, `ups_unit.glb`, or `network_switch.glb`) with category material accents and live breathing status indicators.
2. Click **Start simulation** (`RUNNING`, `5s` interval).
3. Use **Demonstration presets** to test mixed-health synthetic telemetry scenarios:
   - **Normal operations:** Clears active overrides and returns equipment to baseline healthy (`#00F04C`) readings.
   - **Degraded infrastructure:** Injects warning-severity overrides on selected compute, cooling, and power units (`#FFB000` amber states and warning incidents).
   - **Multi-system failure:** Combines critical (`COOL-03`, `UPS-02`) and warning overrides with healthy units, producing simultaneous red, amber, green, and downstream at-risk states across the facility.
   - **Recovery:** Clears all active overrides while preserving historical telemetry and incidents so recovery rules (`3` normal ticks) mark incidents eligible for acknowledgement and resolution.
4. Or manually select **NET-01 (NETWORK · Zone D)**, choose **NETWORK_FAILURE**, and click **Inject fault** to observe cross-floor dependency risk on **Digital Twin** (`/app/twin`).

## 4. 3D Digital Twin Inspection (`/app/twin`)
1. Open **Digital Twin** and toggle **Level 01 / Level 02 / Level 03** or **Isolate floor**.
2. Click **NET-01** to open the right-side inspector showing live telemetry, recent trend chart, 7 downstream affected assets, and the active incident link.

## 5. Recovery & Incident Resolution (`/app/incidents`)
1. Open **Incidents**, select the `NET-01` incident, and click **Acknowledge incident**.
2. Return to **Simulation Lab** and click **Restore** next to `NET-01`.
3. Wait for 3 consecutive normal ticks (~15–18s) until the incident shows `Condition recovered`.
4. Enter a resolution note and click **Resolve incident**.
5. Verify persisted historical metrics in **Analytics** (`/app/analytics`) and **Overview** (`/app/overview`).

---

## 90–150 Second Demonstration Video Script

1. **0:00–0:20 (Problem & Landing):** Open `/`. Highlight the centered *Infrastructure, alive.* exhibition, toggle Compute/Cooling/Power/Network, scroll into the Muted Olive architecture explorer (exploded floors), and replay the illustrative `NET-01` sequence on the Graphite stage.
2. **0:20–0:35 (Auth & Floating Nav):** Click **Launch demo**, fill seeded credentials, and sign in. Point out the floating Charcoal top capsule navigation with the sliding Vermilion pill.
3. **0:35–1:05 (Simulation & Cross-Floor Impact):** Open **Simulation Lab** (`/app/simulation`), click **Start simulation**, inject `NETWORK_FAILURE` on `NET-01`, and watch the live 3D stage turn `NET-01` red (`#FF1515`) while `RACK-01..04`, `NET-03`, and `RACK-09`/`RACK-10` highlight amber.
4. **1:05–1:30 (Digital Twin Inspection):** Switch to **Digital Twin** (`/app/twin`), filter by Level 01/02/03, click `NET-01` (Vermilion selection ring), and inspect live metrics + downstream affected equipment.
5. **1:30–2:10 (Incident Lifecycle & Persistence):** Open **Incidents**, acknowledge the `NET-01` incident, return to **Simulation Lab** to restore `NET-01`, wait for 3 normal recovery ticks, resolve with notes, and refresh **Analytics** to confirm persisted history.
