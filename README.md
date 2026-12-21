# Aegis Command — Emergency Response Management System (PUSL3120)

A distributed, real-time Multi-Agency Emergency Response & Dispatch Management System built for **PUSL3120: Full-Stack Development** covering **Police**, **Hospital / Ambulance**, **Fire & Rescue**, and **Coast Guard** operations.

---

## Tech Stack
- **Frontend:** React 19 + TypeScript + Vite + Tailwind CSS + Leaflet + Socket.IO Client (`frontend/`)
- **Backend:** Node.js + Express.js + Mongoose + JWT + Socket.IO (`backend/`)
- **Database:** MongoDB 7
- **Containers & CI/CD:** Docker, Docker Compose, GitHub Actions (`.github/workflows/ci.yml`)

---

## Getting Started

### Option 1: Run Everything with Docker (Recommended for All 7 Members)
Make sure [Docker Desktop](https://www.docker.com/products/docker-desktop/) is installed and running:

```bash
git clone https://github.com/ImanshaAGK13/emergency-response-system.git
cd emergency-response-system
docker compose up --build
```

- **Frontend:** `http://localhost:5173`
- **Backend API:** `http://localhost:5000` (`/api/health`)
- **MongoDB:** `mongodb://localhost:27017/emergency_db`

### Option 2: Run Frontend Only (Offline Simulation Mode)
If you want to preview/test UI pages without running MongoDB/Backend:
```bash
cd frontend
npm install
npm run dev
```
*(When `VITE_API_BASE_URL` is unset/blank, the frontend automatically runs in local browser simulation mode.)*

### Option 3: Run Backend Locally
```bash
cd backend
cp .env.example .env
npm install
npm run dev
```

---

## Member Ownership & Backend Contracts (7 Members)

Each team member owns **1 CRUD entity** end-to-end (Backend Model + Controller + Routes + Tests + Frontend API Verification):

| Member | Entity | Backend Files | API Endpoints | Frontend Module |
| :--- | :--- | :--- | :--- | :--- |
| **Member 1** | **Users & Auth** | `models/User.js`, `controllers/authController.js`, `controllers/userController.js`, `middleware/authMiddleware.js`, `routes/authRoutes.js`, `routes/userRoutes.js` | `/api/auth/*`, `/api/users/*` | `frontend/src/modules/member1-users/` ([Member 1 Docs](docs/member1-users.md)) |
| **Member 2** | **Incidents** | `models/Incident.js`, `controllers/incidentController.js`, `routes/incidentRoutes.js` | `/api/incidents/*` | `frontend/src/modules/member2-incidents/` |
| **Member 3** | **ResponseUnits** | `models/ResponseUnit.js`, `routes/unitRoutes.js` | `/api/units/*` | `frontend/src/modules/member3-units/` |
| **Member 4** | **Stations** | `models/Station.js`, `routes/stationRoutes.js` | `/api/stations/*` | `frontend/src/modules/member4-stations/` |
| **Member 5** | **Dispatches** | `models/Dispatch.js`, `routes/dispatchRoutes.js` | `/api/dispatches/*` | `frontend/src/modules/member5-dispatches/` |
| **Member 6** | **Casualties** | `models/Casualty.js`, `routes/casualtyRoutes.js` | `/api/casualties/*` | `frontend/src/modules/member6-casualties/` |
| **Member 7** | **IncidentLogs & Advisories** | `models/IncidentLog.js`, `routes/logRoutes.js` | `/api/logs/*`, `/api/advisories/*`, `/api/audit` | `frontend/src/modules/member7-logs/` |

> **Important:** Unimplemented backend routes currently return `HTTP 501 (TODO)` so the app runs without crashing while each member implements their own endpoints on a feature branch.

---

## Git Workflow (Required for Team Collaboration)
1. Never push directly to `main` or `dev`.
2. Create a branch for your entity:
   ```bash
   git checkout -b feat/member5-dispatches
   ```
3. Commit small, meaningful changes regularly using your real-name GitHub account.
4. Before opening a Pull Request to `dev`, run local checks:
   ```bash
   cd frontend && npm run typecheck && npm run lint && npm test && npm run build
   cd ../backend && npm test
   ```
