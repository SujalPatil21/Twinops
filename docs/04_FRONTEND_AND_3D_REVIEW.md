# Activity 4 — Frontend and 3D rendering review

TwinOps · Frigga Cloud Software Developer Intern Assessment · Working-tree review in this session.

## 2. Actual task requested

Inspect layout, React data flow, renderer lifetimes, selection, dependency highlighting, camera fit, responsive use and the V5.1 export contract.

## 3. Actual prompt used

Verbatim excerpt from the single combined request. This activity was part of that request.

> Review the actual React frontend and Three.js /
> React Three Fiber integration.

## 4. Files inspected

Paths are relative to the repository root. `frontend/src/{App.tsx,main.tsx,components/layout/AppShell.tsx,app/SocketContext.tsx,services/api.ts,services/socket.ts,hooks/useStatusBreathing.ts}`, landing pages, digital-twin and simulation feature modules, `frontend/public/models/{INTEGRATION.md,layout.json}` and all six GLBs, `shared/src/constants/facilityManifest.ts`, `models/verify_twinops_v5.py`.

## 5. Relevant functions and modules

`SocketProvider`, `LandingPreviewScene`, `FacilityScene`, `EquipmentInstance`, `EquipmentInspectionScene`, `MultiLevelCameraController`, `computeFacilityEdgeHighlights`, `extractBakedRoutes` and `useStatusBreathing`.

## 6. Implemented behavior

The authenticated shell provides named navigation and a skip link. The API client sends cookies and CSRF. TanStack Query supplies inventory and historical state. R3F renders an operational facility and a separate public illustration. The simulation view keeps its Canvas outside the branch that switches between equipment and facility. See [mapping and colors](3D_INTEGRATION.md).

## 7. Code0 findings

The socket effect unregisters listeners and disconnects on cleanup. Selected equipment has cloned materials and explicit disposal in the inspection view. The simulation switch alone does not demand a new React root. Source inspection cannot rule out nested renderer warnings, WebGL context leaks or clipped geometry.

## 8. Code0 recommendations

Keep the existing layout. Separate selected graph exploration from active risk, make camera effects depend on stable ID and transform values, and profile material lifetime and request frequency before optimizing.

## 9. Issues and severity

- **Important** — Selecting a healthy provider can turn normal descendants amber. Historical impact snapshots can also outlive changes to the graph.
- **Important** — Old live metrics can override a fresher REST inspector after reconnect. Asset refreshes may reset an operator's chosen camera.
- **Important** — Route fallback lines can duplicate baked connections or miss new edges. Unchanged codes do not establish unchanged positions.
- **Optional investigation** — Facility and preview material ownership, WebGL probes and narrow viewport clipping require browser checks. No reproducible synchronous unmount error is established.

## 10. Suggested improvements and applied changes

**Pending engineering changes** — Use separate guide and risk sets. Reconcile live/REST timestamps. Compare live and baked edges including transforms. Dispose only owned materials. Confirm cleanup using repeated view switches, without forcing a key change on every frame.

**Applied in this activity** — Created the 3D integration reference and this review. Application source, tests and configuration remain unchanged.

## 11. Source evidence

`frontend/src/features/digital-twin/DigitalTwinPage.tsx:118` merges selected impact. `frontend/src/features/simulation/SimulationLabPage.tsx:111` repeats it. `frontend/src/features/simulation/EquipmentInspectionScene.tsx:552` keeps Canvas around the branch at line 585. `frontend/src/features/digital-twin/FacilityScene.tsx:437` depends on the selected object.

## 12. Expected outcome

Healthy exploration remains visually distinct from operational risk, and switching modes preserves selection without introducing additional persistent rendering contexts.

## 13. Verification commands and manual checks

Run `python -B models/verify_twinops_v5.py frontend/public/models`. Compare shared and exported placements. Exercise mobile, keyboard, reduced motion, fallback and live mode changes in the browser.

## 14. Actual verification results

Validator passed with 19 assets, 152 preview indicators, 37 edges, unique slots and no cycles. The separate manifest comparison matched all 19 initial placements and dependencies. Each template contained eight status meshes.

## 15. Known limitations

DOM tests mock the GLB scenes. Structural validation cannot prove colors, camera behavior, visual quality, animation cleanup or performance.

### Developer verification pending

Verify actual browser context count and console messages across repeated changes. Confirm amber risk, red failure, selection, and grey missing data with labels. No independent verification by Sujal is claimed.

[Session evidence](CODE0_USAGE.md) · [Verification log](TESTING.md)
