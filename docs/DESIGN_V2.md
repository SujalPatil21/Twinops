# TwinOps — Design V2: Living Infrastructure
**Status:** Visual overhaul specification for existing MERN application  
**Owner:** Sujal Patil  
**Applies to:** public landing, authenticated application, 3D model registry and frontend presentation  
**Companion specifications:** Implementation.md (functional source of truth), Design.md (V1, retained where not superseded)  
**Assets:** TwinOps-models-V2.zip (original Blender-generated models)

## 1. Intent and boundaries

The existing application is a functional engineering foundation but the supplied screenshots show uniform ivory surfaces, sparse unstructured whitespace, a small dark digital twin, weak live status visibility, and landing sections that describe rather than demonstrate the product. The simulation page resembles an ordinary form. V2 must make the system feel operational and alive without turning it into a crowded dashboard or an animated marketing template.

**Design concept:** a premium architectural control instrument. Industrial contrast, warm materials, purposeful motion and a visible connection between simulated infrastructure telemetry and what operators see.

Preserve all existing MERN architecture, authentication, MongoDB data, API contracts, simulation, incident logic, dependency traversal and tested workflows. Do not change backend behavior merely for visual effects. All live operational information must come from the actual backend. Public marketing demonstrations must be labelled explicitly as illustrative simulation. No fake charts, fake "live" status, hardcoded operational statistics or dead controls.

## 2. Visual system

V2 retains Ivory & Vermilion as the identity, and adds deliberate section contrast. The design should not be a uniformly white/beige canvas or a generic dark dashboard. A warm light application surface and a graphite technical stage create a deliberate alternation of materials.

| Token | Value | Role |
|---|---|---|
| canvas | #F5F0E6 | Warm editorial background |
| paper | #FBF8F1 | Forms, inspector, table surface |
| sand | #E7DFD1 | Alternate section, toolbar wash |
| stone | #D8D0C5 | Divider, structural neutral |
| stoneDeep | #CEC5B7 | Technical stage border and architectural detail |
| charcoal | #262626 | Text, dark navigation rail, contrast sections |
| graphite | #343A37 | Dark section alternate, 3D contrast surface |
| inkMuted | #625F59 | Secondary text |
| ash | #8A8881 | Non-text decoration and disabled indicators |
| accent | #E54830 | Selection outline, display accent, brand mark |
| accentInk | #A92D1C | Filled accessible action on light canvas |
| accentOnDark | #FF806D | High-contrast accent on graphite for text |
| healthy | #3C6850 | Accessible healthy label |
| healthyVisual | #44BF78 | 3D health signal |
| warning | #825314 | Warning / at-risk label |
| warningVisual | #E9B840 | 3D warning and dashed risk signal |
| critical | #A12A25 | Critical label |
| criticalVisual | #E54830 | 3D critical signal |
| neutral | #8A8881 | Unknown, no data, offline marker (explicit label distinguishes states) |

Use V1 typography (Inter, JetBrains Mono) and a precise grid. Large editorial headings only on landing; operational page titles 28–34px, meaningful metrics 28–40px, body 14–16px. Use tabular numbers. Unequal column proportions are intentional; maintain alignment, generous margins and a visible focal point. Avoid glass cards, gradient backgrounds, rainbow graphs, giant corner radii and generic icon grids.

### Surfaces and navigation

- Desktop app navigation rail: 208–232px, graphite/charcoal background, ivory text, low-contrast dividers, restrained active Vermilion rule and tinted neutral background. Active state must be evident without hover. Keep existing navigation and login behavior.
- Main app surface: warm ivory; use paper for editable forms/inspector and sand for technical canvas/secondary region.
- Header: page title and real simulation/connection status. Differentiate socket connected from simulation running and last reading received.
- Keep content within a practical max-width and align all app pages. Do not leave small narrow forms stranded in a gigantic viewport; compose them purposefully with a supporting region where it adds function.
- One primary task and no more than two major visual regions per view.

## 3. New Blender model: asset contract

The supplied V2 facility is a layered architectural cutaway: raised graphite plinth with exposed service conduits, rear structural columns/cantilever trusses, open window bays, visible distribution headers, detailed graphite/steel cabinets, warm neutral industrial equipment, and separately named top-mounted status indicators. The rebuilt floor is free from the V1 coplanar substrate/tile overlap. The model is optimized by grouping small static pieces where practical. No new operational equipment is introduced.

Replace all six model GLBs in frontend/public/models/ as a matched set:

- facility.glb — **static base only**.
- server_rack.glb, cooling_unit.glb, ups_unit.glb, network_switch.glb — individual templates.
- facility_preview.glb — assembled presentation model with 14 named asset roots; never render alongside the base + 14 independent models.
- layout.json — same 14 seeded equipment positions, rotations, stable codes, slots and dependency codes as V1; verify against existing shared manifest. Preserve the application's 5 expansion slots if implemented. Do not wipe or reseed the database just because models changed.

The Blender source and preview PNG are development assets, not required browser payloads. The zip includes INTEGRATION.md. Use it as the runtime integration contract. Asset materials, identifiers and animation nodes must remain independently controllable.

### Important live status bindings

Every equipment template includes a separate mesh with name beginning with StatusIndicator. Blender may add numeric suffixes, e.g. StatusIndicator.001, .002, .003; do not require an exact match. A full assembled scene uses prefixed names, e.g. COOL-01__StatusIndicator.001. Traverse the correct asset's local tree and locate by name prefix or suffix pattern. Each cooling unit has Fan_01 and Fan_02 rotor empties within its template. The fan rotates about local glTF Z, not world Y. No authored animation clips are included; implement runtime transformations.

Clone meshes/materials required for mutable status per instance. Never mutate a globally shared GLTF material and accidentally recolor every rack. The status in the export is an illustrative default only: override it immediately using persisted/backend state; show neutral for no data, unknown or offline as appropriate. The supplied render demonstrates selected illustrative critical/at-risk colours and is not real telemetry.

## 4. Digital Twin — main experience

The current canvas is too empty. Use the main remaining content width and fit the scene to approximately 70–82% of usable canvas width, subject to aspect ratio, while retaining margins and room for controls. No hardcoded camera position that makes model tiny on large monitors. Camera fits model bounds on resize and upon reset; selection does not snap/jump unexpectedly.

### Composition
- Compact action toolbar: zone selector with meaningful labels (Compute, Cooling, Power, Network), camera reset, fullscreen, and optional dependency toggle. Keep simulation status visible.
- Main continuous canvas: sand/off-white technical stage with subtle low-contrast spatial grid beyond the ground model or a graphite stage option. Use purposeful lighting: ambient + key/fill, soft contact shadows, no crushing black cabinet faces, no highlights that clip white. Use a proper color-managed render pipeline, compatible shadow bias, adequate near/far clipping, adaptive DPR.
- An inspector opens on asset selection, not permanently occupying half the screen. At desktop allow approx. 320px inspector; use drawer on smaller devices. It shows current health, status label, relevant measurements, timestamp and valid action links; optionally a small recent trend sourced from actual telemetry.
- Keep an accessible asset list on demand and provide non-WebGL fallback. Use cursor pointer for selectable models and hover focus outlines. Raycast only actual equipment groups, not architecture.

### Status visual language

| State | Model marker | Interface |
|---|---|---|
| Healthy/normal | Steady green top beacon + optional small ground indicator | Green dot and Healthy |
| Warning | Amber beacon; subtle amber outline | Warning + triggering metric |
| Critical | Red beacon + visible outline and one gentle pulse on transition | Critical + incident link |
| At risk | Amber dashed dependency outline or ring, primarily on otherwise healthy asset | At risk — not a confirmed failure |
| Offline | Grey beacon | Offline + last seen |
| No data / not started | Muted neutral beacon | No data / simulation stopped |

Keep selection separate from severity (vermilion focus outline or white/charcoal contrast selection bracket and label). Do not recolor the entire model bright red or yellow; use clear markers visible at normal zoom. Maintain readable labels for color-blind users. If warning/critical affects a dependent asset, genuine state takes precedence over derived risk. A connected socket does not mean current telemetry exists; stopped simulation displays actual last state or neutral no-data.

### Motion and dependency paths

Fans rotate slowly according to the available simulation state/reading; stop on failed/paused conditions when appropriate. Use delta time rather than frame-count motion. Pulse along actual graph edges only during relevant dependency analysis, not fake network flow. Show dashed path from origin COOL-01 to impacted racks when an incident is selected. Animate a single new-event emphasis, then steady state. No incessant blinking, exaggerated rotation or idle camera orbit inside the authenticated control workspace.

## 5. Landing page — four scenes, one narrative

The landing experience must feel like an editorial interactive product demo, not a static model with paragraphs under it. Reuse the new GLBs. Preserve CTA and authentication paths.

### Scene 1 — Assembly
A proportional two-column hero: ~37% headline and CTA, ~63% model. Header small, ample negative space but not an empty screen. Break "Infrastructure," and "alive." on two lines, set alive. in Vermilion. Animated facility enters by assembling base, racks, cooling, power and networking groups. Make CTA usable immediately; model loading never blocks navigation. Use soft directional shadows and a subtle technical background shape/rule, not a gradient.

### Scene 2 — The infrastructure systems
Alternate to a sand or charcoal section. The same model becomes an exploded view: animate category groups lifting/separating slightly, then focus on selected zone. Show only one zone description and one model focus at a time. The selector truly changes visualization. Use concise names and useful information (8 compute racks, 2 cooling units, 2 UPS units, 2 core network switches). Avoid another text-only panel.

### Scene 3 — See a fault propagate
A charcoal technical stage with high-contrast ivory copy. The scene is clearly labelled "Simulated example". Provide a replayable illustrative sequence: normal green → one cooling critical red → dependent racks get amber risk markers and dashed paths → recovery. Controls are scoped to public illustration; never invoke operator mutations or create real incidents from the landing. One clear caption of what happened, plus optional replay control. Do not build a row of generic stat cards.

### Scene 4 — See the whole system
Return to ivory. Model settles into full assembled position, with a single "See the whole system." headline and Launch demo CTA. Simple footer. Reuse actual original model groups through a single shared canvas or lazy load other scenes; cleanly pause unseen canvases. Use scroll progress to transition naturally, no scroll hijacking. If complexity threatens deadline, implement reliable section-by-section model transitions rather than a fragile pinned sequence.

## 6. Other operational pages

### Overview
One operational summary plus one focal model/status overview or prioritized incident view. Use a wide, typographically composed health strip rather than individual stat cards. Show real counts and last update only. Primary CTA: open Digital Twin. If no telemetry exists, offer Start simulation through the existing authorized workflow or link to Simulation Lab. Distinguish "No data" from "Healthy".

### Assets
Keep the inventory table, but improve visual hierarchy: paper table surface, stronger column title contrast, compact real equipment identity, semantic status dots, inline health meter only if actual score exists, clear action controls and aligned timestamps. Existing search, filters, add, inspect and archive remain functional. Optional small icon/thumbnail per asset category only if useful; no card grid or extra metrics. Asset detail uses one chart and configuration inspector.

### Incidents
Create a list-first view with a readable severity rail/dot, origin equipment, timestamp, state and current action. Use detail drawer or detail page with chronology, dependency graph/list and resolved notes. Avoid fake timeline events.

### Analytics
One large well-labelled chart with range and selected metric; real telemetry only. Add contrast through a paper plotting surface and charcoal text, quiet grid and vermilion trace. Live updates should not shake axes unnecessarily. Include no-data explanation and valid action link.

### Simulation Lab
Redesign from a raw form into a two-region testing instrument. Left: target, scenario, start/stop, inject/restore controls and authoritative state. Right: live compact 3D scene or accessible preview/status summary that changes from actual backend state. Selected zone/equipment preview should guide the choice. Show active fault overrides and generated incident links without duplicating a second full incident dashboard. No false success while requests are pending. Preserve non-destructive reset semantics. Start, inject, review, restore and resolve must be understandable in one continuous workflow.

### Settings/login
Settings remains intentionally simple but better composed: focused form, clear groups and confirmation/errors. Don't add fictitious preferences to fill space. Login uses warm editorial scene image/static model and a restrained functional sign-in form.

## 7. Performance and accessibility

- Keep desktop and mobile layouts usable at 1366×768, 1440/1920 wide and 375–430 phone widths. Use dynamic model bounds and responsive canvas.
- Avoid many simultaneous WebGL canvases, use cached GLTF geometry, isolate mutable materials and dispose appropriately. Cap DPR adaptively (e.g., 1.5); use lightweight shadows; avoid expensive postprocessing by default.
- Prevent floor z-fighting, flickering geometry, duplicate facility loading, clipped architecture, dark unlit materials. Check browser console and network requests.
- Prefer CSS transforms/opacity for interfaces and frame delta transforms for 3D. Respect prefers-reduced-motion: static assembly, no auto-orbit and no pulsing; all functionality retained.
- Keyboard-accessible controls, visible focus, semantic states with text, contrast verification; accessible HTML equipment list and status. No invalid buttons that merely look interactive.
- No random animated background elements. All motion indicates actual interaction, illustrative story, or real system state.

## 8. Implementation order and acceptance

P0: replace V1 assets as a matched set; preserve manifest and stable IDs. Fix 3D lighting/camera/clipping and make status beacons work on every type. Verify no-data, normal, critical, at-risk and recovery states.  
P1: landing narrative, contrasting section compositions, animated model and working CTA.  
P1: Digital Twin inspector, navigation rail, and Simulation Lab visual workflow.  
P2: refine table, incident list, analytics, settings and accessibility; complete responsive tests.  

Visual QA: inspect each route, at actual resolution; test real fault injection → red source → amber at-risk dependents → restoration → resolved timeline. Verify that all markers update without reload and no other asset's material is unintentionally changed. Test loading, failed model, no data, stopped simulation, viewport resizing and reduced motion. Record actual browser performance/console evidence rather than invented FPS.

Do not restart the project or regenerate all backend code. V2 is a frontend/model overhaul. Keep Implementation.md authoritative for engineering, and record any real implementation deviations in the project report.

**Design choices added in V2:** graphite navigation, alternate charcoal landing stage, brighter model health beacons, layered exposed underfloor architecture, stronger technical contrast and a two-region simulation workspace. These preserve the original Ivory & Vermilion identity, fourteen existing operational assets and the one-primary-focus rule. Validate rendering and adapt if needed.
