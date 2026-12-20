# TwinOps V5.1 model integration

[Rendering review](code0/04_FRONTEND_AND_3D_REVIEW.md) · [Validation and manual checks](TESTING.md)

## Contract and identity

The browser serves `frontend/public/models/` from `/models/`. `shared/src/constants/facilityManifest.ts` defines `FACILITY_MODELS` and `FACILITY_SLOTS`. `layout.json` is the exported layout used for validation. The runtime gets operational positions and dependency IDs from the asset API. The manifest drives initial database assignment and subsequent slot changes.

| Source file in public/models | Purpose | Category body accent |
|---|---|---|
| facility.glb | Structure, trench, decks and dependency routes for operational facility views | Architectural materials |
| facility_preview.glb | Assembled public preview including illustrative equipment | Preview scene materials |
| server_rack.glb | SERVER, zone A, model key server | #3D454B |
| cooling_unit.glb | COOLING, zone B, model key cooling | #5A9B91 |
| ups_unit.glb | UPS, zone C, model key ups | #C49A50 |
| network_switch.glb | NETWORK, zone D, model key network | #A3694F |

Operational instances and selection use the API asset ID. Named mesh routes and the seed map use stable equipment codes. Dependency IDs are resolved to codes when evaluating route keys. Transforms are Y-up in metres with rotationY in radians. The passive level 00 carries no asset record. Levels 1, 2 and 3 use y = 0, 2.90 and 5.55. The two reserve slots are A-RACK-11 and B-COOL-04.

| Seed slot | Floor | Equipment code | Direct upstream codes |
|---|---:|---|---|
| A-RACK-01 | 1 | RACK-01 | COOL-01, UPS-01, NET-01 |
| A-RACK-02 | 1 | RACK-02 | COOL-01, UPS-01, NET-01 |
| A-RACK-03 | 1 | RACK-03 | COOL-01, UPS-01, NET-01 |
| A-RACK-04 | 1 | RACK-04 | COOL-01, UPS-01, NET-01 |
| A-RACK-05 | 1 | RACK-05 | COOL-02, UPS-02, NET-02 |
| A-RACK-06 | 1 | RACK-06 | COOL-02, UPS-02, NET-02 |
| A-RACK-07 | 1 | RACK-07 | COOL-02, UPS-02, NET-02 |
| A-RACK-08 | 1 | RACK-08 | COOL-02, UPS-02, NET-02 |
| B-COOL-01 | 1 | COOL-01 | UPS-01 |
| B-COOL-02 | 1 | COOL-02 | UPS-02 |
| C-UPS-01 | 2 | UPS-01 | None |
| C-UPS-02 | 2 | UPS-02 | None |
| D-NET-01 | 2 | NET-01 | UPS-01 |
| D-NET-02 | 2 | NET-02 | UPS-02 |
| A-RACK-09 | 3 | RACK-09 | COOL-03, UPS-03, NET-03 |
| A-RACK-10 | 3 | RACK-10 | COOL-03, UPS-03, NET-03 |
| B-COOL-03 | 3 | COOL-03 | UPS-03 |
| C-UPS-03 | 3 | UPS-03 | None |
| D-NET-03 | 3 | NET-03 | UPS-03, NET-01 |

## How operational state reaches the model

1. After a successful current-generation tick, the server sends `telemetry:update` and `asset:updated`. `SocketContext.tsx` tracks metrics separately and invalidates asset queries.
2. `DigitalTwinPage.tsx` and `SimulationLabPage.tsx` consume refreshed asset status. Both combine selected asset impact, open incident snapshots and descendants of current critical assets to derive a risk set. Selecting a healthy provider can therefore create amber risk highlights. A separate topology preview would prevent that ambiguity.
3. `FacilityScene.tsx` creates equipment instances keyed by asset ID. It clones GLTF scenes and mutable materials before applying category accents. `useStatusBreathing.ts` blends non-indicator MeshStandardMaterial colors toward category colors, using stronger accents on named trim, vents, doors, pipes and cables. Condition-specific emissive tint is an additional layer.
4. Eight mesh names per equipment template contain `StatusIndicator`. The assembled preview uses names beginning with `<asset-code>__StatusIndicator`. The hook collects matching standard materials. Verified counts describe the exported files, not GPU performance.

| Meaning | Indicator | Motion when active |
|---|---|---|
| NORMAL | green #00F04C | 4.0 s cycle |
| WARNING | amber #FFB000 | 3.2 s |
| CRITICAL | red #FF1515 | 2.6 s |
| AT_RISK | amber #FFB000, derived only for an otherwise normal asset | 3.2 s |
| OFFLINE, PAUSED, NO_DATA | grey #848A8A | No glow |
| Selected | Vermilion selection ring in the facility | Independent of health |

The hook uses a cosine wave and interpolated emissive intensity in R3F's frame loop. Reduced motion or stopping the simulation steadies the indicators. Stop preserves last equipment status, so it need not appear grey. `Fan_01` and `Fan_02` are cooling fan nodes. Operational fan movement depends on running, motion preference and status.

## Scenes and camera

- `features/landing/LandingPage.tsx` and `LandingPreviewScene.tsx` use timed NET-01 phases, scroll and local scene state. Category filters and replay are illustrative. The scene traverses exported assetCode/category metadata. The page cleans up timers and scroll listeners.
- `features/digital-twin/FacilityScene.tsx` loads the structure plus templates using Drei useGLTF. Its orthographic camera fits using canvas dimensions and clamped zoom, with floor targets, OrbitControls and selection interpolation. The page provides a list fallback and retry boundary. The selected asset object is a camera effect dependency. A new DTO can retrigger framing even when only telemetry changed.
- `features/simulation/EquipmentInspectionScene.tsx` has one Canvas with Suspense inside. Equipment and full facility are alternate children. The equipment clone is centered from a Box3 and fit using perspective FoV, aspect and model bounds. Full-facility framing uses fixed 16 × 9.6 × 16 bounds centered on (0, 2.7, −1.5), with distance limits 12–52. Zoom and reset use controls. Confirm narrow viewports and future model changes manually.
- The single-equipment view disposes owned cloned materials. Audit equivalent disposal for clones in operational facility, preview and route code. Avoid disposing geometry and textures owned by the shared loader cache.

## Cables

`features/digital-twin/dependencyRoutes.ts` finds `DependencyRoute__SOURCE__TARGET` meshes, preferring sourceCode and targetCode extras. It clones route materials, hides edges absent from the live graph and colors highlighted edges. A guide is pale green. A direct confirmed critical origin uses red, downstream risk uses amber. The fallback generator currently draws selected direct risk links without comparing them to the complete set of baked meshes. Overdraw and uncovered new transitive links are possible. Code-pair keys alone cannot detect a changed endpoint position after a slot move.

## Verification

`python -B models/verify_twinops_v5.py frontend/public/models` passed the structural checks. The preview has 19 mapped assets and 152 indicators. The facility has 37 matching directed routes. A separate comparison of slots, positions, rotations and dependency codes found zero differences against the shared manifest. Four reusable templates each had eight marker meshes.

**Developer verification pending** — Switch modes repeatedly during an active fault, rotate before a tick, resize, reset, enter/exit fullscreen, use keyboard-only selection and test reduced motion and unavailable WebGL. Check console warnings, active contexts, route endpoints and material allocation after settling. No browser memory, frame rate, clipping or visual pass is claimed.
