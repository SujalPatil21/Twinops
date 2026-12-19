# TwinOps — Final UI Polish & Release Readiness

**Owner:** Sujal Patil  
**Stage:** Final refinement of the existing MERN application  
**Purpose:** Frigga Cloud Software Developer Intern technical assessment  
**Workspace:** `C:\Friega` (on the developer's machine)  
**Design direction:** Ivory, Vermilion & Electric Cobalt — living architectural control instrument  
**Model baseline:** V5.1, three operational floors and passive utility trench  
**Revision:** 3 — Electric Cobalt, expanded motion and floating top capsule navigation

## 1. Instructions to Antigravity

You are completing the final polish of an existing application, not building a replacement. Read the repository, current routes, components, styles, shared manifest, `Implementation.md`, `Design.md`, `Design_V2.md` and current model `INTEGRATION.md` before editing. Inspect the running application in a real browser. Treat actual implementation and model contracts as authoritative where older specifications describe superseded versions.

Execute this brief in order. Do not stop after proposing a plan. First record a baseline of current functionality, changes in the working tree, installed asset version and actual visual issues. Preserve user changes. Make focused, reviewable edits, verify each group, and leave a working application at the end. Do not publish, reset databases, alter credentials, or push changes to GitHub without the user's approval.

### Non-negotiable boundaries

- Keep MongoDB, Express, React, Node, TypeScript/shared workspaces, existing API/authentication contracts, Socket.IO, validation and incident business logic.
- Retain the V5.1 Blender architectural model. No additional floors, assets, database services or new model redesigns for this release.
- Preserve the current database inventory and existing history. Do not reseed, wipe Atlas data, overwrite custom records or change dependency semantics for aesthetics.
- Fix genuinely discovered integration bugs with tests; do not rewrite functioning backend modules just to polish the frontend.
- Never fake real-time metrics, successful API responses, incident records, health statuses or test results.
- One primary task per page, at most two major content regions. Do not fill empty space with widgets.
- No new feature scope, decorative dashboards, unnecessary packages, fake enterprise claims or marketing filler.

## 2. Visual identity — make it cohesive, not generic

The application should look like an intentional engineering product: warm architectural materials, precise typography, visible physical infrastructure and purposeful motion. The 3D facility is the signature visual, not a background ornament.

Use the existing font families (Inter and JetBrains Mono where already installed). Large editorial typography belongs on the landing page; use calm, readable typography in the application.

| Token | Proposed value | Application |
|---|---|---|
| Canvas | #F5F0E6 | Warm ivory main surface |
| Paper | #FBF8F1 | Forms, drawers, table surface |
| Sand | #E7DFD1 | Secondary stage / section |
| Border | #D8D0C5 | Quiet dividers |
| Ink / charcoal | #262626 | Primary text, dark rail |
| Graphite | #343A37 | Contrast stage |
| Muted ink | #625F59 | Secondary text on light |
| Vermilion | #E54830 | Brand accent / selection |
| Action | #A92D1C | Primary button on light |
| Accent on dark | #FF806D | Readable accent on graphite |
| Electric cobalt | #2454D6 | Secondary brand color, navigation, data exploration, selection |
| Cobalt deep | #173B9B | Accessible blue text and selected controls on ivory |
| Cobalt tint | #E1E9FF | Quiet selected surfaces, architecture annotations |
| Cobalt light | #83A9FF | Blue highlights and traces on dark stages |
| Healthy model | #00F04C | Bright green signal |
| Warning / risk model | #FFB000 | Bright amber signal |
| Critical model | #FF1515 | Bright red signal |
| No data / offline model | #848A8A | Neutral signal |

The exact light/dark surface values are refinement proposals, not a mandate to replace an already consistent updated theme. Consolidate into shared CSS tokens, and adjust text/control colors where contrast fails. Use darker accessible status text on ivory; the neon colors are intended for 3D markers, not body text.

### Third color: Electric Cobalt

Make cobalt a visible part of the brand, not a token added to the CSS and never used. Ivory is the architectural canvas, vermilion is the primary action and brand punctuation, and cobalt introduces the digital/data layer. Keep these three hues visually distinguishable.

- Approximate composition on light pages: 70% ivory/paper, 20% charcoal and structural neutrals, 7% cobalt accents or selected surfaces, 3% vermilion actions. These are visual targets, not rigid ratios. Dark stages use a separate balance.
- Use a confident cobalt technical stage for the architecture exploration scene, with ivory typography and a lighter blue annotation system; place the existing model on a contained complementary surface so its dark cabinets and wiring remain legible. Transition from warm ivory to cobalt, then to charcoal during the failure example, then return to ivory.
- Apply cobalt to active navigation, keyboard focus, selected asset/floor controls, informative links, normal analytical traces, and neutral topology/data-flow visualization. Use pale cobalt on light surfaces and lighter cobalt on dark surfaces.
- Keep the wordmark and primary CTA vermilion. Red remains reserved for actual critical status or clearly labeled illustrative failure; amber means warning/risk, green means healthy, grey means unknown/offline. Cobalt is not a health severity. Never let a blue selection overwrite a red, amber or green status marker.
- Avoid an all-blue dashboard, multicolored card grids, rainbow cables, gradients and generic cyberpunk glow. Prefer flat color blocks, thin technical rules and a deliberate balance of warm and cool surfaces.
- Check WCAG AA text/control contrast in every actual light/dark state. Blue on blue is not acceptable; use ivory on deep cobalt, deep cobalt on pale surfaces, and light cobalt on graphite. Check red/vermilion buttons on colored sections independently.

### Layout and component rules

- Consistent outer gutters (approximately 32–48px desktop, 16–24px mobile); 8px spacing rhythm with smaller steps where necessary.
- Replace the authenticated app sidebar with the floating top capsule navigation specified below. Reclaim the full former sidebar width on every route.
- Operational titles around 28–34px, labels/body 14–16px, compact real metrics with tabular numerals, meaningful mono asset identifiers.
- Related controls share height, padding, radius and focus treatment. Primary action filled; secondary action quieter; destructive actions unmistakably labelled.
- Use understated borders and surface contrast instead of cards inside cards and heavy shadows.
- All loading, empty, error and disabled states must have useful feedback. Avoid raw error stacks, fake values, unexplained blank panels and duplicate notifications.
- No purple gradient blobs, glassmorphism, giant pill buttons, excessive icons, generic feature grids, decorative badges, redundant headings, or random animated particles.

### Floating top capsule navigation — approved final layout (P0)

This replaces all previous authenticated sidebar/rail requirements in earlier design documents. Do not leave a duplicate side navigation or unused left gutter.

**Desktop composition:** TwinOps wordmark on the left, compact centered charcoal capsule, real connection/simulation state and operator menu on the right. The application content spans the width below the header. Use a three-column grid or equivalent layout with a truly centered dock that does not collide with the outer items.

- Capsule: charcoal #262626, approximately 52–60px tall, full oval radius, 6px inset padding, quiet border/shadow, content-sized width. Do not make a full-width dark header. Keep the surrounding canvas ivory.
- Preserve all seven existing destinations in order: Overview, Digital Twin, Assets, Incidents, Analytics, Simulation Lab, Settings. Use existing actual routes/authentication and a consistent line icon set. At rest inactive items are compact icons; the active item expands to reveal its short text label (e.g. Twin or Simulation) while remaining recognizably labelled to assistive technology.
- Use a single moving Electric Cobalt #2454D6 active pill behind the selected destination. Ivory icon/label, lighter blue visible keyboard focus treatment. Selection must be distinct from red/amber/green operational status. Do not use fake live or incident badges.
- Smooth shared-layout spring or controlled easing moves the pill to the newly active item over roughly 250–350ms; expansion/collapse is coordinated without flicker, multiple pills, or excessive bounce. Preserve one persistent nav instance across route changes. Derive active destination from the actual route, including nested detail pages, deep links and browser history.
- Initial entry: subtle downward slide/fade (250–350ms) once per app-shell mount; hover/focus: small icon lift and tooltip with full destination name; keep the hit area stable and at least 44×44 CSS pixels where practical. Tooltips are supplementary; links retain accessible names and aria-current. Keyboard navigation, Enter, focus order and reduced-motion variants must work.
- Route content can fade in quickly, but navigation and controls never wait for animations. Prefer existing motion tooling; if a shared-layout animation dependency is not already installed, use a small CSS/measurement-based implementation rather than adding a large package solely for the pill.
- Keep the capsule available in a sticky top header with a stable reserved height; do not allow it to cover page titles, filters, sticky table headers, model controls, inspector, or fullscreen canvas. Use ordinary layout/sticky containment rather than a loose fixed overlay. Adjust all existing sidebar-based width calculations and camera sizing.
- At tablet widths move outer status/account controls into a compact secondary area or menu as needed. At phone widths use a centered top compact icon dock with nonoverflowing target sizes, or an accessible top overflow menu if seven targets cannot fit. Keep every route reachable; do not revert to a permanent left sidebar. Avoid clipping on 375px widths or 200% browser zoom.
- Keep sign-out and true connection/simulation indicators available in the top header/account menu. The public landing retains its own minimal public navigation; do not expose operator controls on the landing.
- Digital Twin benefits from the reclaimed width: recalculate camera fit on actual container dimensions, ensure the 3D stage does not extend underneath the header, and preserve the selection inspector's responsive behavior.

**Acceptance:** every destination works by click, keyboard, deep link and browser back/forward. Exactly one active pill follows the correct route; no remount-driven flashes or route-transition layout jumps. On all target viewports the bar does not obscure content or create horizontal page overflow. Reduced motion retains instantaneous clear selection. Verify account and simulation state are real, and confirm no sidebar remains on authenticated routes.

## 3. Public landing page (P0 visual priority)

Keep the selected architectural-exhibition composition. Use the existing original facility model, not stock imagery or another asset redesign. The narrative is about seeing a fault, understanding its dependencies, and acting.

### Scene 1 — Infrastructure, alive.

- Compact header: TwinOps wordmark, Architecture anchor and Sign in; clear hierarchy, readable in both light/dark stages.
- Familiar headline, concise supporting sentence and one prominent Launch demo CTA connected to the existing supported flow.
- Give the three-storey facility a large, centered dedicated visual stage beneath or adjacent to the headline according to viewport. On desktop the model should dominate without clipping or colliding with the text.
- Camera fits the true bounds of the assembled model, including the upper level, stairs, plinth and utility trench. Add soft contact shadow and balanced lighting to reveal rack faces.
- Choreograph a premium first impression: headline reveals by line (approximately 450–650ms), model fades and rises a short distance into place (700–950ms), CTA becomes prominent without delaying interaction, and selected technical guide lines draw in once. Use a subtle slow camera settle and a restrained pointer-responsive view shift, not continuous full rotation. Skip introduction on reduced motion or when returning via navigation where practical.
- Where model grouping already permits safe animation, reveal the utility trench and operational levels sequentially during entry. Do not rebuild or detach equipment from the actual operational model for this effect. Public preview only.
- Add deliberate drag-to-rotate and hover/focus highlighting. Do not run competing camera timelines while users are interacting.
- Keep a small interaction hint near the stage. Display inventory summaries only if derived from the actual preview manifest.

### Scene 2 — Explore the architecture

Show one coherent view and one detail at a time. Let users select the trench or operational floor, or filter by system using existing controls where appropriate. This is the cobalt architectural section: a deep blue field, ivory heading, restrained lighter-blue guide lines and a spacious dedicated model stage.

Animate a smooth camera move between floors, with a short staggered reveal of relevant annotations. If the model's groups support it, implement a restrained, reversible exploded-floor preview on the public landing page to clarify vertical relationships. Keep beams, floor equipment and labels synchronized; restore the assembled geometry before changing scenes. If that cannot be implemented reliably, use floor isolation and camera focus instead.

- Level 00: passive infrastructure; no health record.
- Level 01: compute and cooling.
- Level 02: core networking and power.
- Level 03: resilience and reserve equipment.
- Selection genuinely highlights/focuses the matching geometry; nonselected geometry may become muted but should retain spatial context.
- Use a concise caption explaining the selected region. Don't repeat long technical explanations below the model.

### Scene 3 — When infrastructure fails

Use a scoped charcoal/graphite stage with readable ivory text. Clearly mark the example as an illustrative simulation, separate from the authenticated backend.

Provide a replayable deterministic narrative using actual V5.1 preview asset and route names:

1. Normal: healthy equipment glows green.
2. NET-01 becomes critical and visibly red; the camera may focus on its floor.
3. Direct downstream dependents (RACK-01 through RACK-04 and NET-03) become amber at risk; after that, RACK-09 and RACK-10 are shown as transitive risk via NET-03, provided the current preview contract matches V5.1.
4. Reveal only the relevant graph routes; pause briefly so the outcome is understandable.
5. Restore illustrative state or offer Replay. No database writes, operational mutations or real incident creation.

Use captions that correspond to the actual playback phase. Avoid hardcoded affected counts where manifest-derived data is available. Do not show an imaginary red source if no visual material changes.

Give this sequence a deliberate cinematic rhythm: use cobalt for the neutral data path before the failure demonstration, then a red source pulse, followed by amber traveling highlights along the verified affected paths. Move the camera smoothly toward the origin, hold the affected region long enough to understand the result, then return to the assembled view. Approximate 10–14 second replay, with pause/replay and a reduced-motion static outcome. This is illustrative flow, not a measurement of network traffic. In the operational application, route animation must represent an actual graph selection or observed state transition, not fictional packet traffic.

### Scene 4 — Take control.

Give the closing CTA its own unobstructed section, then a simple footer. The facility should settle or leave the stage naturally. Animate the return from charcoal to ivory, let technical guides disappear, and introduce the final CTA with a short reveal. Clicking Launch demo must work without waiting for animations to finish.

### Fix the previously observed landing defects

Earlier screenshots showed the canvas crossing over headings, text hidden behind the model, clipped floors, and low-contrast captions during dark sections. Reproduce these conditions in the current app before fixing them.

- Reserve space for the canvas in normal layout. If using sticky positioning, constrain it to its containing narrative region, below the measured header; make sure it releases before the next content/CTA. Never leave an unbounded fixed canvas over the page.
- Use a stable canvas container/aspect ratio, explicit stacking order and section-aware camera transitions. Avoid solving overlap by constantly increasing z-index.
- Ensure the model never covers headings, tabs, captions, buttons or footer at ordinary scrolling positions. Check intermediate scroll positions and both scroll directions, not just section ends.
- Do not hijack scroll. Preserve page navigation and anchors. Stop idle offscreen animation when practical.
- On narrow screens, choose a stacked layout and simple section-contained visuals instead of forcing the desktop pinned animation.
- If the current scroll choreography cannot be made robust quickly, prefer a simpler, reliable contained stage with animated view changes.

## 4. Digital Twin — the product's main demonstration (P0 functional priority)

This route must make backend telemetry and graph analysis visible within the model itself.

### Composition

- Large technical viewport; use its available size rather than leaving the facility as a small object in an empty page.
- Compact floor/zone selector, reset camera, fullscreen and dependency display control if implemented. Keep the controls out of the model's silhouette.
- A selection-triggered inspector (roughly 300–340px desktop; sheet/drawer on smaller screens) showing actual asset identity, floor, status, measurements, health score where available, last update and valid incident/asset links.
- Clicking an equipment mesh selects its actual MongoDB asset. Clicking architecture must not select unrelated equipment.
- Clearly show the difference between socket connection, simulation running/stopped, and timestamp of last received telemetry. Disconnected/stale data must be labelled, not presented as freshly live.
- Provide accessible equipment list/fallback if WebGL is unavailable.

### V5.1 rendering contract

Verify the installed version before editing. V5.1 preserves the V5 inventory: 19 baseline equipment records, 37 dependency edges, three operational floors plus a passive trench. Added/archived user assets may make runtime counts differ.

- Operational route: load the static `facility.glb` and separate equipment templates once. Public preview: use the assembled `facility_preview.glb`. Never draw overlapping complete assemblies.
- Use manifest coordinates and rotations in Three.js Y-up, retaining level elevations. Match stable asset codes and existing IDs, not array order.
- For V5.1, locate all eight `StatusIndicator*` meshes per equipment subtree, including suffixed or prefixed names (152 at the original 19-asset baseline). Independently clone mutable materials per equipment instance; never recolor the cached GLTF source.
- Check the actual V5.1 `DependencyRoute__SOURCE_CODE__TARGET_CODE` names/extras and compare them against the current graph before using them. Hide stale baked routes if dependencies have changed.
- Cooling rotors use local glTF Z axis as documented. Animate only when suitable to current operational state. Do not imply a failed/offline machine is working normally.
- Ensure materials, model geometry, camera near/far, lighting and shadows do not produce duplicate faces, z-fighting, clipping or crushed detail.

### Bright breathing status signals

Use small status lights, side strips and footprint outlines, not whole-cabinet neon recolors.

| State | 3D signal | Operational meaning |
|---|---|---|
| Normal | Bright green, slow soft breathing | Confirmed normal telemetry |
| Warning | Bright amber, subtle breathing | Actual abnormal warning |
| Critical | Bright red, visible gentle pulse | Confirmed critical state |
| At risk | Amber outline/path, separate text label | Potential downstream effect, not confirmed failure |
| No data / offline | Steady grey | Unknown or unavailable data |

Use dedicated emissive or unlit markers, with localized small halos and controlled tone mapping if appropriate. Do not disable tone mapping scene-wide, add huge bloom or change all materials. Preserve nonzero visibility through the entire pulse. Suggested periods: green 4s, amber 3.2s, red 2.6s. Offset phases by stable asset identity. No strobe. Integrate the supplied `useStatusBreathing.ts` only if compatible, rather than duplicating existing status rendering logic; remove unnecessary duplicated animation.

Authoritative severity wins over derived risk. Selection uses a separate cobalt nonseverity outline or spatial bracket, paired with an accessible selected-state label; preserve the status beacon and risk marker independently. When a critical origin is selected, highlight its reachable route edges red/amber as appropriate, with a distinct downstream risk marker. Keep other equipment's actual statuses untouched. Restore original route appearance when selection/incident changes.

Freeze decorative motion when stopped or reduced-motion is requested; retain readable last-known statuses and explicitly label stale/no-data conditions. Operational state changes must come through actual backend events and persist correctly after refresh; use the existing reconnect/refetch strategy.

## 5. Authenticated pages — one task each (P1)

| Route / page | Final composition and interactions |
|---|---|
| Overview | One compact facility health summary, plus priority incidents or the existing main infrastructure view. Real counts, last update, clear action to inspect the twin. If there is no data, link to the authorized simulation workflow. |
| Assets | Refine the inventory table: paper surface, useful column hierarchy, aligned timestamps, status text and readable filters. Preserve add, inspect/edit, archive and validation. Avoid card-based inventory. |
| Asset inspector/detail | Real metrics and one useful recent trend, followed by existing edit/configuration action. Explain no-data and risk states. |
| Incidents | Prioritized list with severity, origin, state and time. Detail area shows actual event timeline, affected assets, relevant graph information and permitted lifecycle actions. Don't invent events. |
| Analytics | One principal chart with real readings, clear units, selected metric, time range and tooltips. Hide empty traces and explain missing data. Stabilize axes during updates. |
| Simulation Lab | A testing instrument, not a raw form. Left region: start/stop, scenario/target, inject/restore. Right region: actual active faults, live result/status and links to twin/incident. Reuse existing API state; show pending and error feedback. |
| Settings | Focused operator and simulation timing form. Explain valid limits, show save result; no made-up preferences. |
| Sign in | Restrained branded layout and functional form, optionally using the existing facility image/model preview. Clear loading and authentication errors, accessible labels, no exposed secrets. |

Apply common spacing, button treatments, headers, semantics and state behavior. Do not add a second full dashboard to the Simulation Lab or a large widget grid to Overview.

## 6. Motion, accessibility and responsive QA

### Motion design system — make the product feel alive

Implement a consistent motion vocabulary rather than scattering unrelated animations across components. Use existing animation tooling first; CSS transforms/opacity and the current Three.js render loop are sufficient where practical. Do not introduce multiple competing animation libraries.

| Interaction | Motion direction | Target duration |
|---|---|---|
| Landing introduction | Staggered headline and architectural reveal, subtle camera settle | 0.7–1.2s total |
| Section scroll | Scroll-linked camera composition, contained color transition, one-time text reveal | Scroll-driven; interruptible |
| Floor/zone selection | Cobalt selection outline draws in; camera eases to the selected region | 450–750ms |
| Public dependency demo | Red origin pulse, amber path propagation, staged downstream highlights | 10–14s total, replayable |
| Operational dependency inspection | Cobalt guide on normal selected routes; red/amber impact emphasis only when applicable | 400–800ms |
| Top capsule navigation | Shared cobalt pill glides to active destination; coordinated icon/label expansion | 250–350ms |
| App route change | Very short fade/translate on content, persistent top navigation capsule | 140–220ms |
| Inspector opening | Slide/fade drawer while preserving visible model area | 200–300ms |
| Button/focus/filter | Tactile hover/press, animated active indicator; immediate input feedback | 120–180ms |
| Actual new telemetry | Brief localized blue change emphasis; chart transitions between real samples | 180–350ms |
| Live equipment | Existing green/amber/red breathing, fans where operationally appropriate | Per state; 2.6–4s pulses |
| Incident state update | Brief status/timeline emphasis after confirmed backend response | 200–350ms |
| Loading | Static or gentle skeleton only during actual pending operations | Actual request duration |

All durations are tuning targets. No animation may delay input, hide an error, block navigation or make live values misleading. Numeric values display the latest actual sample immediately, not invented interpolated data. Avoid reanimating the entire table or page each time a WebSocket event arrives. Animate chart transitions only where stable and legible; keep units, time axes and real data points correct.

### Implementation and QA

- Use motion to reveal architecture, indicate state or confirm interaction, never just to occupy space. Keep the landing noticeably richer than the operational workspace: public motion tells the story, application motion supports work.
- Implement scroll choreography within the relevant container; use clamped progress and smooth interpolation, no scroll hijacking, conflicting orbit controls or global fixed canvas. Test rapid scrolling, reverse scrolling, interrupted animation and route unmount.
- Coordinate motion with actual state and stable component keys. Do not animate on initial render as though an incident has just occurred. Use one frame loop for 3D signals where practical and pause offscreen effects. Clean up all timers, subscriptions, event listeners and animation handles.
- On lower-power/mobile devices, fall back to simpler contained camera moves and fewer effects, not broken or inaccessible content. Preserve the existing static fallback.
- Respect prefers-reduced-motion; disable breathing, assembly motion and camera choreography without removing functionality.
- Reuse loaded geometry and textures, isolate mutable materials and dispose resources/listeners on unmount. Avoid multiple actively rendering full facility canvases.
- Cap/adapt DPR and shadows to reasonable hardware. Check actual rendering performance on available hardware; do not invent frame rates.
- Ensure keyboard access, focus visibility, semantic headings, form labels, status text independent of color, sufficient text contrast and non-WebGL alternatives. Do not rely on hover alone.
- Inspect desktop at 1920×1080, 1440×900 and 1366×768; tablet around 768px and mobile at 390×844 (also 375px). Test real scrolling, resizing, drawers, touch, long equipment names, keyboard and browser zoom.
- Inspect every route for horizontal overflow, clipping, canvas/control overlap, error/empty states and console/network errors. Capture only actual completed UI, no generated mockup submitted as screenshot.

## 7. Engineering regression gate (P0 before submission)

Use actual repo scripts. Record command, result and counts in `docs/TESTING.md`. Do not call skipped tests passed. Integration tests must use a dedicated, isolated test database—not the Atlas application database. If the integration environment is unavailable, report it honestly.

Run from the repository root after edits:
 
```sh
npm run lint
npm run typecheck
npm test
npm run build
```

Verify at least these flows in the running app:

- [ ] Login, invalid credentials, protected routes, sign out and session handling.
- [ ] Asset CRUD and validation; search/filter; archive constraints; dependency cycle/slot validation.
- [ ] Seeded inventory reconciles to model contract (verify baseline and note any custom changes).
- [ ] Start simulation; observe genuine readings and green/other authoritative signals.
- [ ] Inject a supported NET-01 or COOL-01 fault; wait for existing threshold/debounce rules.
- [ ] Origin becomes critical red when detection confirms it; graph-derived risk appears amber, including transitive dependencies where applicable. No duplicate active incident for repeated abnormal samples.
- [ ] Observe live updates in twin, assets, incidents and analytics without requiring reload.
- [ ] Acknowledge/investigate as supported; restore fault conditions; wait for recovery; resolve with notes under the existing lifecycle rules.
- [ ] Refresh and confirm persisted incident history/telemetry. Stop/start simulation and test reconnect without duplicate timers/listeners.
- [ ] Verify public landing replay works without authenticated mutations or database changes.
- [ ] Loading failures, no data, disconnected socket, reduced motion, model fallback and viewport resizing are handled clearly.
- [ ] Cobalt is visibly integrated into the landing page and app controls, without confusing normal/warning/critical colors; verify both light and dark contrast.
- [ ] Sidebar removed, top capsule tested on all seven routes, nested detail views, refresh and back/forward; shared active pill, keyboard labels, operator menu, narrow-screen overflow, reduced motion, and unobstructed viewport verified.
- [ ] Landing intro, architecture camera focus and fault replay animate without overlap; rapid/reverse scroll, keyboard navigation and mobile layouts remain usable.
- [ ] App motion does not replay on every telemetry tick, interfere with controls, or leak listeners/timers.
- [ ] No regressions in backend API contracts, data, or security protections.

Record the exact observed test sequence and evidence, and distinguish automated tests from manual checks. If a P0 regression fails, fix it before aesthetic extras.

## 8. Mandatory Code0 evidence — user participation

The assessment explicitly requires Code0 VS Code Extension, not merely Antigravity usage. Use the existing authentic Code0 records where available. If fewer than 3–5 real activities are documented, ask Sujal to perform the missing activities in Code0 in VS Code. Antigravity must not pretend to have used it.

Possible genuine final activities: review per-instance GLTF materials, debug the actual canvas overlap, review Socket.IO reconnect/incident integration, or design a meaningful regression test. These are prompts to try, not completed activity claims.

For each actual activity, document in `docs/CODE0_USAGE.md`:

- Date and actual task/prompt.
- Actual response or relevant suggestion.
- What was accepted or rejected and why.
- Relevant files and changes.
- What Sujal independently verified, with real commands or observations.
- Final outcome; optional genuine screenshot with secrets hidden.

Summarize 3–5 completed activities in README. Mark anything pending. Do not manufacture prompts, evidence, screenshots, bug histories or independent verification.

## 9. Submission assets and README (release gate)

Prepare the existing public-repository candidate. Do not publish it until Sujal approves. The assessment values engineering more than decorative visual complexity.

- [ ] README describes practical infrastructure monitoring problem, features, MERN stack, architecture/data flow, database setup and actual install/run/seed commands, local demo access instructions, test results, screenshots/demo, Code0 experience and known limitations.
- [ ] Clearly disclose synthetic telemetry, illustrative public playback, rule-based detection and risk traversal where implemented; do not claim production IoT/AI prediction or actual live infrastructure.
- [ ] Include current screenshots: hero, normal digital twin, critical origin + amber dependencies, and real incident or simulation workflow. Capture from the running app at consistent size.
- [ ] Prepare a concise 90–150 second demonstration script: problem → start simulation → healthy view → inject fault → red/amber cross-floor impact → incident → recovery → persistence. Record an actual demo if feasible.
- [ ] Verify environment examples, lockfile, seed instructions, Git ignore rules and current Git changes. No MongoDB URI credentials, JWT secrets, real private data, extension configuration secrets, or unnecessary Blender backups. If secrets were ever committed, flag immediately and rotate appropriately before making the repository public.
- [ ] Optional: validate a real deployment if available. A reproducible local setup plus recorded demo is preferable to an unverified or broken deployment URL.
- [ ] Sujal can explain the actual request/response flow, Mongoose models/indexes, simulation loop, anomaly logic, BFS dependency traversal, Socket.IO updates and 3D mapping/material isolation.

## 10. Execution order and final report

1. **Baseline:** inspect running routes, workspace and actual model contract; identify current visual and functional regressions.
2. **P0:** fix 3D status binding, graph highlights, camera and landing overlap; prove an end-to-end fault/recovery sequence.
3. **P1:** refine visual system, landing choreography and operational page layouts; preserve workflows.
4. **QA:** verify responsive rendering, error states and engineering commands; fix failures.
5. **Release:** update documentation, gather actual evidence and prepare submission assets.

Do not keep redesigning once acceptance is met. Cosmetic motion and optional deployment may be simplified if they endanger the deadline. Prioritize tested MERN functionality, honest documentation and independent understanding.

At completion, return one concise report:

| Report item | Required content |
|---|---|
| UI changes | Route-by-route, files changed, visual issues fixed |
| Model integration | Verified version, status mapping, graph behavior |
| Verification | Commands, actual pass/fail/skip counts, browser checks performed |
| Remaining issues | Severity, reproduction, workaround or next action |
| Code0 | Completed genuine activities and pending user checkpoints |
| Submission | README/docs/screenshots/demo readiness, deployment status |
| Git | Actual diff summary; no push/publish without approval |

**Definition of done:** a coherent, responsive, animated but uncluttered product that convincingly demonstrates real MERN data flow and fault impact through the original 3D facility, with reproducible setup, honest verification and complete assessment documentation. A polished static screen is not sufficient.

---

*This brief is based on earlier screenshots and existing specifications, not a fresh inspection of the completed Windows repository. Exact layout dimensions, the newly selected Electric Cobalt palette, and animation timings are proposed targets; the third-color and richer-motion direction supersedes conflicting older visual guidance. Antigravity must first verify the current state and preserve working behavior.*
