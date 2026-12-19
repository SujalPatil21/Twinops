# TwinOps — Design Specification

**Version:** 1.0  
**Product:** TwinOps / Infrastructure Intelligence  
**Owner:** Sujal Patil  
**Companion:** Implementation.md (functional requirements and engineering source of truth)  
**Audience:** Antigravity, frontend developers, 3D asset generation and visual QA

This specification governs the visual expression, layout, interaction and motion of TwinOps. It does not introduce new backend features. Where a visual idea exceeds the functional scope or deadline in Implementation.md, implement the simpler accessible version first. Every operational component must be connected to real application state; never use mock readings to make the UI look finished.

## 1. Creative direction

**Architectural editorial × industrial minimalism × technical workspace.**

TwinOps must feel deliberately designed by a product designer for an industrial engineering team, not like a generic AI-generated SaaS dashboard. Draw inspiration from architectural models, Swiss grid systems, industrial product catalogues, technical instrument design and editorial typography. Do not imitate any existing proprietary interface.

The visual hierarchy is built on three things:
- A warm, quiet ivory canvas with precise charcoal typography.
- A single clear focal point, often a large interactive architectural model.
- Vermilion accents used selectively to communicate action, selection and narrative.

The application is light by default and consistently light throughout. Do not revert to navy/teal, dark glass, a blue cybersecurity palette or random page-specific themes.

### Non-negotiable layout principles

1. One primary task or visual focus per page; a maximum of two major sections in a viewport.
2. Give the main content generous breathing room. Details appear when a user selects something.
3. Prefer meaningful lists, tables, dividers, and contextual inspectors to grids of decorative cards.
4. Keep repeated navigation consistent. No redundant page headings, labels, intro banners or fake status badges.
5. A 3D scene must be a useful instrument, not an illustration buried in a small card.
6. No gratuitous gradients, glows, glassmorphism, pill-shaped everything, heavy drop shadows, decorative stats, hero badges, emoji in UI labels, filler copy or template-like marketing sections.
7. Motion tells a clear story on the landing page and stays restrained during operational work.
8. Make the hierarchy clear both with and without colour or motion.

## 2. Brand identity

### Wordmark

Use the lowercase wordmark **twinops.** in semibold/bold charcoal, with compact optical letter spacing. The terminal dot may use Vermilion on the landing header. Use the same wordmark in the application header and login. Avoid a large logo/wordmark block above navigation.

An optional standalone symbol may use a simple custom axonometric cube with one open plane or a solid square with a diagonal cut. Maintain a clean silhouette at 16–24 px. Do not delay engineering to produce a complex brand mark. If a symbol is added, design it as an original vector with consistent stroke weight. The favicon can use that symbol.

### Voice and copy

Direct, technical and calm. Use active verbs: Inspect asset, Acknowledge, Start simulation, Restore conditions. Keep useful units and timestamps visible. Avoid generic marketing jargon such as "revolutionize", "seamless" and "AI-powered platform." Do not label the anomaly engine as AI.

Public landing hero copy:
- Heading: **Infrastructure, alive.**
- Supporting line option: "Explore infrastructure health, dependencies and incidents in one interactive digital twin."
- Primary action: **Launch demo**
- Secondary navigation: The platform, Sign in.

Headline may break at the comma on wide screens. Do not add a second slogan, large eyebrow, trust badges or unverified performance claims.

## 3. Design tokens

### Palette — Ivory & Vermilion (selected direction)

| Token | Hex | Role |
|---|---|---|
| canvas | #F5F0E6 | Dominant app/landing background |
| surface | #FBF8F1 | Subtle inspector, input and elevated panel backdrop |
| stone | #D8D0C5 | Warm neutral surfaces, model materials |
| line | #D8D0C5 | Fine decorative dividers |
| lineStrong | #A8A097 | Control outlines and clearer boundaries where needed |
| ash | #8A8881 | Decorative / disabled elements only |
| text | #262626 | Primary text |
| textSecondary | #625F59 | Secondary readable copy |
| accent | #E54830 | Brand colour, selected object outline, large highlights |
| accentInk | #A92D1C | Accessible small link text and primary filled controls with ivory text |
| accentHover | #8F2618 | Primary hover/active control |
| accentTint | #F1DFD7 | Subtle selected row or navigation background |
| healthyInk | #3C6850 | Healthy text and icon |
| healthyTint | #E5EDE1 | Healthy status background |
| warningInk | #825314 | Warning text and icon |
| warningTint | #F3E6CC | Warning status background |
| criticalInk | #A12A25 | Critical text and icon |
| criticalTint | #F2DDDA | Critical status background |
| offlineInk | #625F59 | Offline/unknown text and icon |
| offlineTint | #E6E1D7 | Offline status background |

The five selected core colours are retained exactly: #F5F0E6, #D8D0C5, #8A8881, #262626 and #E54830. Supporting colours exist for contrast and semantic states, not to create a multicoloured theme.

Contrast checks on the ivory canvas: charcoal 13.32:1, secondary text 5.60:1, original Vermilion 3.49:1, accessible deep accent 6.00:1. Ash is 3.12:1 and is not for normal body copy. Use deep accent with ivory text for small primary buttons, original Vermilion for larger display accent and non-text selection shapes. These are calculated colour-pair ratios; verify actual components and states during frontend QA. Aim for WCAG AA contrast (4.5:1 normal text, 3:1 large text and meaningful visual boundaries); use a darker control border if the thin decorative line does not sufficiently distinguish controls. Never rely on colour alone.

Example allocation: ~75% warm ivory/neutral, ~20% charcoal/stone, ~5% accent and state indicators. This is an art direction guideline, not a literal area requirement.

### Typography

| Token | Desktop size / line height | Weight | Purpose |
|---|---|---|---|
| display | clamp(48px, 6.8vw, 108px) / 1.0 | 650–750 | Hero only |
| editorial | 48px / 1.06 | 600–700 | Landing section titles |
| page | 32px / 1.15 | 600 | Operational page title |
| section | 22px / 1.3 | 550–600 | Major component header |
| title | 17px / 1.35 | 600 | Inspector / dialog |
| body | 15px / 1.55 | 400 | Standard copy |
| control | 14px / 1.35 | 500–600 | Buttons, form controls |
| caption | 13px / 1.45 | 400–500 | Metadata and essential hints |
| data | 14px / 1.4 | 400–500 | Table data |
| metric | 32–40px / 1.1 | 500–600 | One key statistic, not every cell |

- Primary font: Inter, variable if available. Fallback system-ui, sans-serif.
- Numerical/technical font: JetBrains Mono for equipment codes, values, timestamps, units where useful. Fallback ui-monospace, monospace.
- Use tabular figures for live values to avoid horizontal jitter.
- Prefer sentence case. Reserve uppercase for short real asset IDs or a genuinely necessary compact technical label.
- Hero headings have compact letter spacing (approximately -0.045em); operational headings approximately -0.025em. Avoid tight tracking on small text.
- Use no more than two font families, and optimize font loading with local assets or system fallback. Body text should never shrink to squeeze content.

### Spacing and shape

Base grid: 4px with 8px main rhythm. Tokens: 4, 8, 12, 16, 24, 32, 40, 48, 64, 80, 96, 128px.

- Desktop operational content padding: 40–56px; compact desktop: 24–32px; mobile: 16–20px.
- Operational header-to-content gap: 24–32px.
- Landing lateral gutters: clamp(20px, 6vw, 96px); section separation 96–144px desktop, 56–80px mobile.
- Standard controls: 40–44px minimum height, at least 44px touch target on touch layouts.
- Table row: 52–60px, with 12–16px internal padding. Never manually scale down an entire page to fit a table.
- Corner radii: 0–2px for architectural surfaces, 4px for controls, 6px maximum for standard overlays. Circular indicators only when semantically meaningful.
- Border: 1px. Restrict shadow to overlays requiring depth (e.g., 0 12px 40px rgba(38,38,38,.10)). No card on every block.
- Focus outline: 2px accessible dark accent with 2px offset; retain browser keyboard navigation.

## 4. Layout systems

### Public landing

Use an editorial 12-column grid within a maximum width of roughly 1600px, with generous outer margins. The hero can exceed the inner column grid on the model side with controlled clipping only of non-critical decoration. Keep the actual facility, controls and text within view.

Header: wordmark left, two concise nav actions on right, thin bottom rule, 64–76px high. No giant navigation, theme switcher or elaborate account menu.

Hero desktop proportion: text ~40%; 3D model ~60%. Text vertically centred, model prominent and surrounded by negative space. Hero may occupy around 85–95vh, not a mandatory fixed pixel height. Preserve meaningful text and CTA on a 1366×768 viewport. On mobile, hero text and CTA appear first, then a spacious model; avoid shrinking the model into a decorative thumbnail.

### Application shell

Desktop persistent left rail 208–232px; optionally collapse to a 64–72px icon rail. Main content is light ivory with an aligned content edge. A compact 64px header hosts only context and real actions. Sidebar divider, not shadow. Navigation: Overview, Digital Twin, Assets, Incidents, Analytics; separated Simulation Lab and Settings (only if implemented). Operator/logout at bottom.

Use real short labels with Lucide outline icons (18–20px, same stroke thickness). Active item uses a modest tinted background, small accent rule or accent text; not a pill with a giant icon. Tabular badges/counts only when relevant and sourced. The logo returns to Overview within app; public header returns to landing.

No sticky inspector that covers main content. Details are a right-side panel 300–360px on wide desktops, overlay drawer with normal focus management on smaller screens. Long content scrolls within the panel without pushing main controls out of sight. Allow Escape and explicit close; return focus.

Use a simple mobile navigation/menu and single-column content. Do not attempt to squeeze a desktop dashboard into a phone screen. For 3D, make the canvas explorable using touch, with typed asset-list fallback.

## 5. Page composition

The following are layout specifications rather than new backend requirements. Use data and actions only as specified in Implementation.md.

### Landing / public introduction

Public page is a cinematic narrative, not a dashboard or marketing template. Four sections only:

1. **Hero — Infrastructure, alive.** Left heading/CTA; right large interactive model. No cards or statistics over the model. Small controls for motion or reset only if genuinely useful.
2. **Infrastructure layers.** Main visual is an exploded axonometric facility; an adjacent minimal description changes with compute, cooling, power and network. One explanatory label per active system; no feature-grid of four cards.
3. **Failure and impact.** Model highlights one illustrative fault and its affected dependencies. A short caption describes the relationship. An optional replay button resets the illustrative sequence, not live application data.
4. **Closing.** Facility reassembles; restrained headline "See the whole system." and Launch demo CTA. Small footer with relevant project/source link if available, no filler sitemap.

Detailed motion is in section 8. A simplified hero plus static content is preferable to a broken, blocking scroll sequence.

### Login

Two-part desktop composition: a concise form with heading "Sign in" on one side and a quiet cropped architectural model on the other. One form only, clear input labels and actions, demo access below. No multiple sign-in providers, testimonials or generic onboarding progress. Mobile uses the form first and omits decorative model if it distracts.

### Overview

One operational summary and one main visual. A restrained horizontal text summary (e.g., overall health and active incidents) separated by thin dividers, not standalone cards. Main visual may be reduced facility overview or a succinct prioritized issue list; do not repeat the full Digital Twin experience unnecessarily. The summary links to real incidents/asset details.

Title may say "Overview" once. No "Welcome back" banner, redundant uptime claims or chart wall. The main CTA can be "Open digital twin." Keep metric values labelled and derived from API.

### Digital Twin — flagship workspace

Main canvas uses the majority of available content area. Provide a compact top toolbar with zone filter, display/reset controls, connection/simulation state, and full-screen action if implemented. Do not overlay multiple floating menus on the model.

Default: full model with room around edges, labels only for selected or notable assets. Selecting a model opens a single inspector, not another dashboard. Inspector: asset name/code, status label, small critical/current data values, last updated, and a link to details or active incident. Secondary history in separate view. When nothing is selected, use the large canvas, not empty cards. A small legend must explain state shapes/colours without obscuring the model.

Use a distinct Vermilion outline for selection; critical status uses critical-red indicator, icon and text, so selection itself never implies danger. Show potential impacts with amber outlined nodes/dashed paths labelled "At risk"; do not paint them as confirmed failures. Offline equipment has muted grey indicator and an explicit label.

### Assets

Page heading with Add asset and one compact search/filter row. Main content is a spacious table: code/name, type, zone, status, last updated, and actions. No equipment-card grid. Keep column headers aligned; numeric and dates stable. Row click opens inspector or asset detail route; edit/archive via labelled actions.

Asset detail: left or main area focused on selected metric trend and a smaller configuration/details area, using tabs or sections on demand instead of simultaneous charts and tables. Forms use stacked labels and grouped related inputs; validation shown inline.

### Incidents

Main element is the incident list/table. A compact filter selects open/resolved/severity. List rows emphasize severity, origin asset, title, status and last seen. Active state transitions are clear and case-specific. Selecting a row opens a contextual detail page or drawer with incident history and potentially affected assets. One primary valid state transition action at a time, with confirmation and notes where needed.

Timeline appears as a chronological list with timestamps and thin line (only if time is present). Don't use fictional fake steps. Dependency relationships can be a small graph or list, with an action to locate in the full 3D view.

### Analytics

One large, readable metric chart at a time with asset/type/metric selection and date range. Optional small aggregate summary above or alongside within the two-section rule. Secondary charts are switchable by tab, not arranged into a grid. Appropriate axes with units, time labels, and empty state. Thin grid lines and restrained series palette; emphasize selected series, not rainbow colours.

Charts use charcoal labels, muted neutral grid, vermilion for emphasis, distinct restrained secondary hues only if comparing series. Tooltip shows real timestamp, value and unit. Never interpolate missing readings as facts; gaps should stay visible where appropriate.

### Simulation Lab

Visually separate and clearly label "Simulation lab" so users do not confuse simulated failures with physical infrastructure control. Main section is scenario controls (asset selection, compatible failure type, inject/restore). Supporting section shows current simulation status and active overrides. Keep a clear start/stop control and destructive/reset confirmation if applicable. No cartoon game-like UI or fake consoles. Feedback describes actual backend response.

### Settings

Plain labelled form or simple list with operator identity and implemented settings only. No large preferences dashboard. If dropped for deadline, hide navigation.

## 6. Component standards

- **Buttons:** flat firm rectangle, 4px radius. One primary deep-accent filled action per functional area. Secondary outlined charcoal/strong warm border. Tertiary text link with clear affordance. Destructive action explicitly labelled and confirmed; do not conflate brand accent with severity.
- **Inputs:** real labels above or beside controls; placeholder complements label, never replaces it. Strong outline on focus, inline readable error, correct disabled states.
- **Tables:** single header, thin horizontal rules, generous row spacing, optional subtle hover and selected tint. Avoid vertical cell borders unless required. Accessible sorting/filtering labels. Responsive overflow or concise stacked row detail.
- **Tags/status:** restrained fixed-size indicator/icon plus text. Tints are optional, not every label needs a badge. Critical and warning names stay visible; do not use colour as sole state.
- **Tabs:** plain underlined active item; no rounded segmented container if text links suffice. Accessible selection.
- **Panels/drawers:** simple surface, one dividing rule and natural grouping. Clear close, escape, logical focus. No nested modal stacks.
- **Feedback:** inline for forms and critical actions, small toast for non-blocking confirmation only. No fabricated success while requests pending. Loading skeleton mirrors actual shape, no shimmering overload. Empty state contains useful explanation and available next action.
- **Charts:** no glossy effects, fake 3D plots or oversized labels. Ensure charts readable at actual widths. Provide textual totals/detail where chart unavailable.
- **Icons:** consistent 18–20px Lucide line icons, avoid mixing emoji and icon systems. For icon-only controls include accessible name and tooltip.

## 7. 3D art direction and asset interface

### Style

An architectural scale model / axonometric data centre cutaway, presented as a high-quality physical miniature on warm ivory. Intentional handcrafted geometry, clean silhouettes and realistic equipment proportions without photorealism. Simplified server faces, grills, cable trays, UPS panels, cooling fans, switch ports, vents and cabling. No noisy textures, neon, metallic chrome or science-fiction holograms.

Use a warm stone floor plinth, neutral off-white structural elements, charcoal racks and small matte vermilion details. Distinguish zones through placement and equipment geometry rather than large colour-coded floors. Model uses mostly matte materials; metalness low/moderate, roughness high enough to avoid glossy glare. Soft directional/key/fill lights, ambient contact shadow, unobtrusive ground. Use shadows efficiently and disable costly effects on low-end devices.

### Facility composition

One open-sided rectangular room or removable cutaway: visible entire floor from an orthographic/near-orthographic camera; rear/side walls and flooring establish structure without hiding assets. Eight server racks arranged in clear two rows of four with a central aisle; two cooling units placed on one side, two UPS units on another, two switches distinguishable in network area. Preserve four zones A/B/C/D and codes from Implementation.md. Do not add interactive mystery equipment or extra unregistered assets. Incidental pipes/cables are non-interactive unless linked to actual data.

### Model/scene mapping

- Export separate grouped equipment models or reusable templates for SERVER, COOLING, UPS, NETWORK, plus non-interactive facility base/walls. GLB preferred. Provide layout manifest for stable initial IDs, model keys, coordinates, rotations and placement slots; reconcile with seed script.
- Use metres or clearly documented units; consistent origin, orientation, scale and transform application. Asset mesh names or metadata should make mapping unambiguous. Blender and browser axes must be reconciled; do not assume identical up-axis without export verification.
- Landing and app reuse the same model templates. Landing uses illustrative animation only; app positions/statuses derive from backend data.
- Keep each asset independently selectable. Model hierarchy must support per-asset status materials, selected outline and optional subtle fan movement.
- Prefer small reusable geometry, practical low-poly meshes, few materials, no giant textures. Target combined compressed transfer <=5 MB if practical, actual file sizes to be verified; avoid blocking page navigation until a model finishes loading.
- Frames: target smooth interaction on a normal laptop; adapt DPR (e.g. max 1.5), simplify shadows and suspend rendering when hidden/static. Do not claim measured FPS until tested.
- Fallback: static render/placeholder with working equipment list and meaningful status; show accessible list for keyboard users. Provide load failure retry.

### Camera and interaction

Default view 3/4 isometric-like, elevated 35–50 degrees, enough to see the floor and equipment. Orthographic projection is preferred for technical clarity. Fit all assets with margins based on scene bounds; reset recenters camera. Allow controlled orbital rotation/pan/zoom; constrain camera floor clipping and zoom limits. Avoid sudden flips, excessive auto-rotate while investigating, or scroll capture on the public page. Camera remains stable when telemetry updates. Selection is a subtle outline/highlight and inspector, not aggressive zoom unless user opts in. Live operational alerts use quiet pulse once or steady marker, not flashing.

## 8. Landing-page motion choreography

Use React Three Fiber for model transforms; optional GSAP ScrollTrigger or a small scroll-driven controller. One reusable scene/asset system with different landing/app presentations. Never add an animation library just for one decorative effect.

### Opening (first ~1.5–2 s, CTA immediately usable)

- Text and header visible immediately, with optional short opacity/translate (150–250 ms); avoid loading gates.
- Facility plinth settles into place; rack/equipment groups assemble in staggered clusters from short vertical offsets (roughly 200–400 ms each, 40–80 ms stagger).
- Ease out, no spring bounce, cinematic fly-through, or spinning headline.
- Start low-amplitude idle motion after assembly: slow fan rotation, sparse subtle current/path pulse, slight camera drift only while idle. Stop drift when user interacts.

### Scroll sequence (normal scrolling)

- Section 2: gently separate layers/zones along vertical offsets or horizontal grouping, keeping each label adjacent to its model. One active highlighted system at a time, in compute/cooling/power/network order. The actual separation distance depends on model scale and viewport; reserve whitespace so parts never overlap headings.
- Section 3: settle toward facility layout; one cooling unit receives a critical marker in the illustrative scenario. Trace dependency lines to at-risk racks one group at a time. Distinguish "Simulated example" from application data.
- Section 4: regroup models to initial positions; final CTA appears with restrained fade. No endless scroll or pinned viewport that traps a user.

Progress is reversible and scroll-linked, not a mandatory timed journey. Keep labels legible on phones. Avoid multiple heavy 3D canvases simultaneously; reuse one within sticky section only where it does not block reading/focus, or mount separate lightweight static previews. Do not force smooth-scroll overrides. Pause when tab hidden or canvas offscreen.

### Motion elsewhere

- UI hover/focus 120–160ms, drawer transition 180–240ms, selected object emphasis 150–250ms, scene reset 300–500ms. Ease out; no bouncing.
- Live numbers update discretely with stable width; no rolling counters on every sample. Status changes can use one subtle fade/pulse, not continuous flashing.
- Respect prefers-reduced-motion: no parallax, idle orbit, scroll-scrub or staggered assembly; show final positions and sequential static sections. Keep all actions available. Optional motion toggle for landing only. No autoplay audio.
- Use transform/opacity for typical transitions. Avoid high-frequency React state updates for every animation frame; use scene refs/renderer where appropriate.

## 9. Responsive and accessibility QA

| Width | Expected treatment |
|---|---|
| >=1440px | Full rail, generous canvas/main width, contextual inspector |
| 1024–1439px | Compact gutters, collapsible rail, inspector adapts to remaining space |
| 768–1023px | Rail can collapse; inspector becomes controlled drawer; canvas retained |
| <768px | Compact header/menu, one column, accessible asset list, natural scroll |

Verify desktop 1366×768, wide 1440/1920, tablet, and 375–430px phone widths. Breakpoints are starting ranges, not rigid commitments. Layout must respond to content. Keep controls accessible at 200% zoom, avoid page-level horizontal overflow (table-specific overflow only). Mobile 3D can be simplified or optional; all workflows remain available.

- Keyboard access and visible focus for links/buttons/inputs, focus return after dialogs, semantic landmark regions, meaningful control labels and skip link.
- Real headings in logical order; no duplicate redundant titles. Images/scene have useful alternative description. Canvas actions must have an HTML alternative.
- Text contrast check against actual backgrounds for default, hover, active, disabled, error and semantic status. No state indicated by colour alone.
- Keep error messages associated with fields; announce important asynchronous status without flooding assistive tech on every telemetry tick.
- Never fake connection/simulation health; show stale data timestamp and reconnect message when actual state requires.
- Test model load failure, loading/empty/error states, keyboard flow, reduced motion and responsive navigation.

## 10. Final visual acceptance checklist

- [ ] Ivory/Vermilion core palette applied consistently, no default blue/purple SaaS theme.
- [ ] Brand accent remains selective; normal text and actions use accessible contrast.
- [ ] One principal task or visual focus per page; no more than two large focal sections.
- [ ] Margins, typography, lines and control states feel like one intentionally designed system.
- [ ] Landing has a focused four-section narrative, functional CTA and non-blocking motion.
- [ ] Scene is a single coherent physical facility, no mismatched geometry or oversaturated lighting.
- [ ] The Digital Twin canvas is substantial and inspectable; selection aligns with genuine asset records.
- [ ] Tables, filters, charts, incident details and simulation controls are readable and functional.
- [ ] No fake metrics, dead controls, empty placeholders presented as finished, or misleading AI claims.
- [ ] No unintended overflow, clipped text, overlapping inspectors, inaccessible controls or scrolling traps.
- [ ] Reduced-motion and WebGL fallback verified; static alternatives still support essential tasks.
- [ ] Final screenshots show an actual working application and actual data states, not mockups passed off as implementation.

**Design defaults added during specification:** supporting accessible deep accent/semantic colours, compact neutral typography tokens, warm matte model materials, restrained shape language, adaptive inspector and camera behavior. These extend the approved Ivory & Vermilion direction and do not change the five original palette colours. Specific animation timings, asset size targets and responsive ranges are starting targets; validate in the real app and simplify if performance or the assessment deadline requires. Functional testing and Code0 evidence take priority over advanced motion.
