# TwinOps

**Real-time infrastructure monitoring and 3D digital twin platform.**

TwinOps combines an interactive data centre model with synthetic telemetry, anomaly detection, dependency analysis and incident management. Built with the MERN stack for the Frigga Cloud Software Developer Internship technical assessment.

[![TwinOps landing page](docs/screenshots/01-landing-hero.png)](https://drive.google.com/file/d/1rdvXWmjJM2jFySxehav39RWqthPOGRea/view?usp=sharing)

**[▶ Watch the 5-Minute Project Demonstration](https://drive.google.com/file/d/1rdvXWmjJM2jFySxehav39RWqthPOGRea/view?usp=sharing)**

*Click the image above to watch the demonstration video.*
## Overview

Traditional infrastructure monitoring tools present equipment and alerts in disconnected tables. TwinOps connects operational health with physical equipment locations and infrastructure dependencies, helping operators identify faults, understand downstream impact and track recovery.

The application contains 19 equipment assets across three operational floors and a utility trench, with 37 dependency routes.

## Features

- **Interactive digital twin:** inspect equipment, filter floors and systems, and visualize changing health indicators and dependency routes.
- **Simulation Lab:** generate synthetic telemetry, inject compatible faults, apply demonstration presets and switch between individual equipment and full-facility views.
- **Anomaly detection:** identify sustained threshold violations while suppressing transient spikes and duplicate open incidents.
- **Dependency impact analysis:** use breadth-first traversal of the asset graph to identify downstream risk separately from confirmed failures.
- **Asset management:** create, inspect, update and archive equipment records with server-side validation.
- **Incident management:** acknowledge, investigate and resolve incidents, with recovery validation.
- **Analytics:** explore historical telemetry, incident summaries and mean time to resolution.

![Live digital twin with mixed equipment health](docs/screenshots/07-digital-twin-mixed-health.png)

> TwinOps uses synthetic telemetry and rule-based anomaly detection. The public landing-page failure sequence is illustrative and does not modify operational data.

## Application Screenshots

| Overview | Asset inventory |
| --- | --- |
| ![Overview](docs/screenshots/05-overview.png) | ![Assets](docs/screenshots/09-asset-management.png) |
| **Individual equipment simulation** | **Full-facility simulation** |
| ![Equipment simulation](docs/screenshots/10-simulation-equipment.png) | ![Facility simulation](docs/screenshots/11-simulation-full-facility.png) |
| **Incident management** | **Historical analytics** |
| ![Incidents](docs/screenshots/12-incident-management.png) | ![Analytics](docs/screenshots/13-analytics.png) |

[Additional application screenshots](docs/screenshots/)

### 3D Equipment

The original Blender facility uses independently selectable GLB equipment models and status materials. Permanent category colors are separate from dynamic health indicators.

| Compute rack | Cooling unit |
| --- | --- |
| ![Compute rack](docs/models/compute-rack.png) | ![Cooling unit](docs/models/cooling-unit.png) |
| **UPS power unit** | **Network switch** |
| ![UPS unit](docs/models/ups-unit.png) | ![Network switch](docs/models/network-switch.png) |

## Technology Stack

| Layer | Technologies |
| --- | --- |
| Frontend | React, TypeScript, Vite, React Router, TanStack Query |
| Visualization | Three.js, React Three Fiber, Drei, Recharts, Blender |
| Backend | Node.js, Express.js, TypeScript, Socket.IO |
| Database | MongoDB Atlas, Mongoose |
| Security and validation | JWT, HttpOnly cookies, CSRF protection, bcrypt, Zod |
| Development and testing | ESLint, Prettier, Vitest, Supertest, React Testing Library, GitHub Actions |

## Architecture

![TwinOps system architecture](docs/architecture.svg)

### Data Flow

1. An operator starts the simulation or injects a fault through the React interface.
2. Express validates the request and updates simulation conditions.
3. The scheduler generates telemetry and evaluates equipment health.
4. The anomaly detector evaluates sustained threshold violations. The dependency graph identifies downstream equipment at risk.
5. MongoDB persists telemetry and operational state using transactions. Socket.IO broadcasts updates after the transaction commits.
6. React updates the interface and per-asset 3D status indicators.

The anomaly detector requires three consecutive warning samples or two consecutive critical samples. Recovery requires three consecutive normal samples. A partial unique index prevents duplicate open incidents for an asset and anomaly key.

[Architecture details](docs/ARCHITECTURE.md) · [Mermaid source](docs/architecture.mmd) · [Database design](docs/DATABASE_SCHEMA.md) · [API reference](docs/API_REFERENCE.md)

## Repository Structure

```text
TwinOps/
├── frontend/          # React application, 3D assets and frontend tests
├── backend/           # Express APIs, simulation, database and backend tests
├── shared/            # Shared domain types, contracts and validation metadata
├── scripts/           # Database seed and migration scripts
├── models/            # Blender generation and validation tooling
├── docs/              # Technical documentation and screenshots
├── .github/           # CI workflows
├── .env.example
├── docker-compose.yml
├── package.json
└── README.md
```

## Getting Started

### Prerequisites

- Node.js and npm
- MongoDB Atlas cluster or MongoDB replica set with transaction support

### 1. Install dependencies

```sh
npm install
```

### 2. Configure the environment

Copy `.env.example` to `.env` and configure the values listed in the example file.

| Variable | Purpose |
| --- | --- |
| `MONGODB_URI` | Application database connection |
| `MONGODB_TEST_URI` | Separate integration-test database |
| `JWT_SECRET` | Authentication signing secret |
| `DEMO_OPERATOR_EMAIL` | Seeded demo operator email |
| `DEMO_OPERATOR_PASSWORD` | Seeded demo operator password |

Keep real credentials out of version control. The test database must be isolated from the application database.

### 3. Build shared packages and seed the database

```sh
npm run build -w shared
npm run seed
```

### 4. Start the application

```sh
npm run dev
```

- Frontend: http://localhost:5173
- Backend health endpoint: http://127.0.0.1:4000/api/v1/health

For an existing older facility database, review the migration script and back up your data before applying the V5 migration. A fresh seeded database does not need the older-inventory migration.

## Demonstration

1. Sign in with the configured demo operator.
2. Open **Simulation Lab** and start synthetic telemetry generation.
3. Select **Full facility** view.
4. Apply **Multi-system failure** or inject a compatible fault on individual equipment.
5. Observe warning and critical states after the required detection samples, and inspect affected dependencies.
6. Open **Incidents** to review and investigate detected anomalies.
7. Apply **Recovery**, wait for normal readings and resolve eligible incidents.
8. Open **Analytics** to inspect the recorded telemetry.

![Simulation Lab full-facility view](docs/screenshots/11-simulation-full-facility.png)

[Detailed demonstration guide](docs/DEMO_GUIDE.md)

## Testing

The project testing report records the following results on 19 December 2026:

| Command | Result |
| --- | --- |
| `npm run lint` | Passed |
| `npm run typecheck` | Passed |
| `npm test` | 30 passed, 0 failed, 0 skipped |
| `npm run build` | Passed |

The reported test run contains 3 shared, 19 backend and 8 frontend tests, including isolated MongoDB integration tests.

Run the same commands from the repository root to reproduce the checks.

[Testing report](docs/TESTING.md)

## AI Development Experience

The [Code0 VS Code extension](https://marketplace.visualstudio.com/items?itemName=frigga.code0) was used for architecture review during development. The documented review considered scheduler concurrency, database transaction boundaries, incident deduplication, post-commit Socket.IO events and authentication safeguards. These recommendations informed the architecture; the project reports integration testing as verification.

[Code0 activity log](docs/CODE0_USAGE.md) · [AI development experience](docs/CODE0_EXPERIENCE.md)

## Limitations

- Telemetry is synthetic; the application does not connect to physical data centre sensors.
- Anomaly detection uses thresholds and consecutive samples rather than machine learning.
- Simulation scheduling and detection streaks are maintained in a single backend process.
- The demo uses shared single-tenant state across authenticated operators.
- A React Three Fiber root-unmount warning has been reported during navigation from Canvas routes.

Potential extensions include a real telemetry ingestion adapter, distributed simulation coordination and more efficient route-level bundle loading.

## Author

**Sujal Patil**

Developed for the Frigga Cloud Software Developer Internship technical assessment.
