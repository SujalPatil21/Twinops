# TwinOps V5 — three-level connected data centre

This is the expanded original Blender facility for the selected architectural-exhibition landing design. It adds a passive exposed lower service trench, ground compute/cooling, raised power/network deck, and elevated resilience lab. Details include stairs, guardrails, structural columns/bracing, cable trays, visible vertical utility spines and upgraded overhead containment.

## Operational inventory

- Level 00: passive service trench (no equipment records).
- Level 01: 8 compute racks and 2 cooling units.
- Level 02: 2 core network switches and 2 UPS units (existing V4 placements).
- Level 03: RACK-09, RACK-10, COOL-03, NET-03, UPS-03.
- Total: 19 equipment records and 37 acyclic dependency edges. All previous 14 V4 records are unchanged. New NET-03 depends on NET-01, establishing a real cross-layer network dependency. The new lab racks depend on NET-03 and their local cooling/power.

## Migration and installation

Replace all six GLBs and layout.json together. Update shared facilityManifest and tests using V5 layout; review reserved slots for collisions, especially those now occupied by new equipment, stairs or platform. The new asset codes, model keys and zones use existing types. No new collection is required.

inventory_migration.json is a **data-only** manifest, not an executable script. Before applying a migration, inspect actual schema and seeder conventions; backup database, dry-run, verify unique active slots. If the project is still on V1–V3, four existing placements need the V4 update; only apply to seeded records that still match old coordinates. V4 already matches and needs no relocation. Do not overwrite customized placements or existing operational thresholds/dependencies. Add only the 5 new records with the application's valid type-specific threshold defaults and status/no-data defaults. Resolve dependencyCodes to actual ObjectIds after the required records exist. Validate cycles, slot uniqueness, type and zone. Use idempotent, safe migration and verify rerun does not duplicate records. Never reset the database or destroy existing telemetry, incidents or audit history. Model creation has not modified any database.

## Rendering and interaction

Load facility.glb only once with independent equipment clones. facility_preview.glb is a complete assembled scene for landing, never render both assemblies at once. Use positions/rotations as Three.js Y-up metres/radians (do not force y=0). Camera fitting must include all 3 levels, with level filters or adjustable orbit and optional isolated floor view. Level 00 has no operational state. Maintain zone filters and create derived floor labels from known manifest Y levels: 0, 2.90, 5.55. Expose the actual asset name and floor in the inspector.

Every asset has eight meshes beginning with StatusIndicator, including top beacons, side strips and footprint outline. Match all meshes within the asset subtree, allowing suffixes and asset prefixes. Clone mutable materials per asset. Actual backend status determines severity: muted grey when missing data, green for healthy, amber for warning or derived at-risk indication, red for critical. Use textual status labels; distinguish derived risk from a confirmed fault. Fan_01 and Fan_02 remain local glTF Z axis rotors. No authored animation clips.

Each dependency edge has one named DependencyRoute__SOURCE_CODE__TARGET_CODE geometry with extras sourceCode, targetCode, routeKind. These are actual graph edges in the seed layout. Clone mutable route materials. Default muted cable colors identify service types, not health. Highlight the relevant edges in an active incident and restore the original materials. If graph/asset changes, hide stale baked routes and draw new geometry as appropriate. Other pipes and structural conduit are architectural illustration, not independent graph records.

Public landing example: use a deterministic time progression of a NET-01 failure turning red, direct lower racks and NET-03 at risk in amber, then RACK-09/RACK-10 at risk through NET-03. Highlight the actual affected graph edges; respect the existing detection/incident implementation in the operational app. Public playback is illustrative and must not mutate the database. Use the same large centered 3D landing design, with scroll camera transitions from service trench to lower racks, upper core network and resilience lab. Show one focal region at a time.

The PNG is a Blender illustration of the cross-level failure case. GLBs and saved Blend are exported in default state, requiring runtime override. The generated meshes and graph contract were verified; web interaction and measured FPS still require testing in the actual MERN app.

## Rebuild (optional)
Six GLBs and editable Blender file already supplied. The generator replaces the current scene; save current work first.

    blender -b --factory-startup -P generate_twinops_v5.py -- --output ./models_v5 --resolution 1400 --samples 30

Use --skip-render if you don't need a PNG. Tested headlessly on Linux; Windows GUI not verified.

## Export validation
From the extracted package:
    python verify_twinops_v5.py models
The validator checks GLB container structure, unique slots, referential integrity, cycle-free graph, exact cable-route coverage, equipment transforms and all eight status markers per asset. It does not test the browser or database.
