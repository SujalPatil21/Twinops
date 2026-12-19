# TwinOps — Testing & Verification Report

## Automated Test Commands

Run the full quality gate from the repository root:

```powershell
npm run lint
npm run typecheck
npm test
npm run build
```

## Actual Verified Test Results (2026-12-19)

| Workspace | Command | Test Files | Results | Notes |
|---|---|---:|---|---|
| `@twinops/shared` | `npm test -w shared` | 1 passed | **3 passed** | Manifest slots, unique codes, 37 dependency edges, threshold ordering |
| `@twinops/backend` | `npm test -w backend` | 6 passed | **19 passed** | Unit tests (health, anomaly, warning-preset metrics, graph incl. Level 01–03 `NET-01` propagation, auth/CSRF) + live Atlas `twinops_test` integration tests |
| `@twinops/frontend` | `npm test -w frontend` | 2 passed | **8 passed** | Landing, Login blueprint, `StatusTag`, provider hierarchy, Socket lifecycle, `ErrorBoundary`, `/app/settings` redirect & interval persistence, `350×637` mobile |
| **Total** | `npm test` | **9 passed** | **30 passed** | **0 failed, 0 skipped** |

- `npm run lint`: **Passed** (0 errors, with external `.github/modernize/**` excluded in `eslint.config.mjs`)
- `npm run typecheck`: **Passed** (`@twinops/shared`, `@twinops/backend`, `@twinops/frontend`)
- `npm run build`: **Passed** (`shared`, `backend`, `frontend` Vite production bundle)

## Verified Live Workflows (API & MongoDB Atlas)

- **Authentication & CSRF:** `POST /api/v1/auth/login`, `GET /api/v1/auth/me`, `HttpOnly` cookie + `twinops_csrf` validation verified.
- **Simulation & Fault Lifecycle:** `start`, `stop` (preserving last-known equipment state), `injectFault` (`NET-01` `NETWORK_FAILURE` -> `CRITICAL`, `healthScore: 0`), `clearFault` (recovery -> `NORMAL`, `healthScore: 100`, `recoveryEligible: true`), `PATCH /incidents/:id` (`ACKNOWLEDGED` -> `RESOLVED`), and `PATCH /settings` (`3000` ms -> `5000` ms).
- **Mixed-Health Presets:** `NORMAL_OPERATIONS` (`19 NORMAL`), `DEGRADED_INFRASTRUCTURE` (`15 NORMAL, 4 WARNING, openInc=4`), `MULTI_SYSTEM_FAILURE` (`13 NORMAL, 4 WARNING, 2 CRITICAL, openInc=9, critInc=2`), and `RECOVERY` (`19 NORMAL, recoveryEligible=9`, resolved to `0` open incidents).

## Known Limitations & Unresolved Items

- **Chrome Browser Verification:** Verified all 14 application routes/states (`docs/screenshots/`) and 7 3D model views (`docs/models/`) in headless Google Chrome `159` at `1920×1080` with WebGL (`SwiftShader`).
- **Known React 19 + R3F Console Error on Route Unmount:** `@react-three/fiber@9.8.2` logs `"Attempted to synchronously unmount a root while React was already rendering"` when navigating away from a route that unmounts `<Canvas>`.
- **Code0 Checkpoints 2–5:** Activity 1 (Architecture Review) is genuinely completed; Activities 2–5 remain pending manual execution in the Code0 VS Code extension.
- **Architecture Constraints:** Single-process in-memory `SimulationScheduler` (volatile streak counters reset on restart), synthetic telemetry only, and rule-based threshold detection.
