# Member 1 — Users Management & Authentication (`feat/member1-users`)

- **Course:** PUSL3120 Full-Stack Development
- **System:** Aegis Command — Multi-Agency Emergency Response & Dispatch Management System
- **Module Owner:** Member 1 (Users, JWT Authentication, and Role-Based Access Control)

---

## 1. Features Implemented

- **User Registration (`POST /api/auth/register`)**: Input validation, normalized unique email enforcement, salted `bcryptjs` password hashing, strict prevention of public `Admin` self-assignment (`403 Forbidden`), and automatic JWT session issuance.
- **User Login (`POST /api/auth/login`)**: Email/password verification against stored `passwordHash`, deactivated-account blocking (`403`), rate limiting (`429`), and signed JWT token issuance.
- **JWT Authentication & Server-Side Revocation**: Stateless HS256 JWTs signed with `JWT_SECRET` + `JWT_EXPIRES_IN`, combined with a per-user `tokenVersion` counter in MongoDB so `POST /api/auth/logout`, password rotation (`PATCH /api/auth/me/password`), and account deactivation immediately revoke previously issued tokens.
- **Role-Based Access Control (6 Exact Roles)**: Reusable middleware (`requireAuth`, `optionalAuth`, `requireRole`, `requirePermission`, `requireActiveUser`, `requireSelfOrAdmin`) enforcing least-privilege access across all 7 team modules.
- **Complete Users CRUD**:
  - **Create**: Public registration (`POST /api/auth/register`) and Admin-only operator provisioning across all 6 roles (`POST /api/users`).
  - **Read**: Filtered/searchable operator directory (`GET /api/users`), single-user lookup (`GET /api/users/:id`), and authenticated profile + permissions (`GET /api/auth/me`).
  - **Update**: Self-service authorized profile editing (`PATCH /api/auth/me`), password rotation (`PATCH /api/auth/me/password`), Admin operator editing (`PATCH /api/users/:id`), Admin role reassignment (`PATCH /api/users/:id/role`), and Admin activation/suspension (`PATCH /api/users/:id/status`).
  - **Delete (Controlled Soft Deactivation)**: `DELETE /api/users/:id` marks the account inactive (`isActive: false`, sets `deactivatedAt`, increments `tokenVersion`), preserving referential integrity with Incidents, Dispatches, and Audit Logs while immediately blocking login and protected API access.
- **Frontend Module (`frontend/src/modules/member1-users/`)**:
  - `LoginPage.tsx` — Operator authentication with validation, loading/error states, password visibility toggle, and clean separation between Live Backend API mode and Offline Simulation mode.
  - `RegisterPage.tsx` — Registration form with full name, username, email, password, confirm password, and non-Admin role selection.
  - `UsersAuthPage.tsx` — Operator Management Dashboard with KPI cards, 6-role RBAC permission matrix, search/role/division/status filters, paginated responsive directory table, View Details modal, and Admin-only Create, Edit, Change Role, Activate/Suspend, and Deactivate modals.
  - `UserProfilePage.tsx` — Authenticated operator profile editor, password change form, active JWT session details (Renew Token / Sign Out), and role clearance permissions view.

---

## 2. Users Database Schema (MongoDB / Mongoose)

Defined in [`backend/src/models/User.js`](../backend/src/models/User.js):

| Field | Type | Constraints & Notes |
| :--- | :--- | :--- |
| `_id` | `ObjectId` | Auto-generated MongoDB primary key |
| `name` | `String` | Required, trimmed, 2–100 chars |
| `username` | `String` | Trimmed, lowercase, auto-derived from email if omitted |
| `email` | `String` | Required, **unique**, lowercase, trimmed, email regex validated |
| `passwordHash` | `String` | Required, `bcryptjs` salted hash, **`select: false`** (excluded from queries and JSON transforms) |
| `role` | `String` | Enum of 6 roles, default `'Dispatcher'`, indexed |
| `serviceType` | `String` | Enum `ALL`, `POLICE`, `FIRE`, `HOSPITAL`, `COAST_GUARD`, auto-synced from `role` |
| `isActive` | `Boolean` | Default `true`, aliased as `active`, indexed |
| `deactivatedAt` | `Date \| null` | Timestamp set when account is deactivated |
| `tokenVersion` | `Number` | Default `0`, `select: false`, incremented on logout/password change/deactivation |
| `sector` | `String` | Operational command sector |
| `terminal` | `String` | Assigned console terminal ID |
| `createdAt` | `Date` | Managed automatically via `{ timestamps: true }` |
| `updatedAt` | `Date` | Managed automatically via `{ timestamps: true }` |

**MongoDB Indexes:**
- Unique index on `{ email: 1 }`
- Single-field indexes on `{ role: 1 }` and `{ isActive: 1 }`
- Compound indexes on `{ role: 1, isActive: 1 }` and `{ serviceType: 1, isActive: 1 }`

---

## 3. Role-Based Access Control (6 Roles)

| Role | `serviceType` | Authorized Scope |
| :--- | :--- | :--- |
| `Admin` | `ALL` | Full Users CRUD, create accounts in any role, assign/change roles, activate/deactivate users, and system governance |
| `Dispatcher` | `ALL` | Multi-agency incident intake, dispatch coordination, read-only user directory, casualty triage |
| `PoliceLead` | `POLICE` | Police patrol unit management, precinct stations, incident archiving, police dispatch |
| `HospitalLead` | `HOSPITAL` | Ambulance fleet, hospital bed capacity, full patient PHI & casualty deletion |
| `FireLead` | `FIRE` | Fire suppression units, firehouse stations, hazmat incident command |
| `CoastGuardLead` | `COAST_GUARD` | Marine rescue vessels, coastal bases, maritime advisories |

---

## 4. API Endpoints Reference

### Authentication (`/api/auth`)
| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/register` | Public (rate-limited) | Register non-Admin operator account, returns sanitized user + JWT session (`201`) |
| `POST` | `/api/auth/login` | Public (rate-limited) | Authenticate active operator, returns sanitized user + JWT session (`200`) |
| `GET` | `/api/auth/me` | Bearer JWT | Retrieve authenticated user profile & permissions (`200`) |
| `PATCH` | `/api/auth/me` | Bearer JWT | Update permitted profile fields (`name`, `sector`, `terminal`); blocks privileged field tampering (`403`) |
| `PATCH` | `/api/auth/me/password` | Bearer JWT | Verify current password, hash new password, revoke old tokens, issue fresh JWT |
| `POST` | `/api/auth/logout` | Bearer JWT | Increment `tokenVersion` to immediately invalidate active JWTs |
| `POST` | `/api/auth/refresh` | Bearer JWT | Issue a refreshed 8-hour JWT session for active operators |

### Users Management (`/api/users`)
| Method | Endpoint | Auth & Role | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/users` | Bearer JWT | List operators with optional `?search=`, `?role=`, `?serviceType=`, `?isActive=` filters |
| `POST` | `/api/users` | Bearer JWT + `Admin` | Create an authorized operator in any of the 6 roles (`201`) |
| `GET` | `/api/users/:id` | Bearer JWT + Self or `Admin` | Retrieve user details by MongoDB ID (`200` / `403` / `404`) |
| `PATCH` | `/api/users/:id` | Bearer JWT + Self or `Admin` | Update permitted operator details (non-Admin attempts to alter `role`/`isActive` return `403`) |
| `PATCH` | `/api/users/:id/role` | Bearer JWT + `Admin` | Reassign role and auto-sync `serviceType` (protects last active Admin) |
| `PATCH` | `/api/users/:id/status` | Bearer JWT + `Admin` | Activate or deactivate account (blocks self-deactivation & last active Admin) |
| `DELETE` | `/api/users/:id` | Bearer JWT + `Admin` | Soft-deactivate operator & revoke active tokens (blocks self & last active Admin) |

---

## 5. Integration Guide for Members 2–7

Import shared authentication and RBAC middleware from `backend/src/middleware/authMiddleware.js`:

```js
import express from 'express';
import {
  requireAuth,
  requireRole,
  requirePermission,
  requireActiveUser,
  optionalAuth,
} from '../middleware/authMiddleware.js';

const router = express.Router();

// Protect a route for any active authenticated operator (req.user and req.auth are populated)
router.get('/', requireAuth, listRecords);

// Restrict a route to specific roles
router.post('/', requireAuth, requireRole('Admin', 'Dispatcher', 'FireLead'), createRecord);

// Or authorize by configurable permission key
router.delete('/:id', requireAuth, requirePermission('casualties:delete'), deleteRecord);

// Public/hybrid endpoint that attaches req.user when a valid Bearer token is present
router.post('/public-sos', optionalAuth, submitSosReport);
```

When `requireAuth` succeeds, downstream controllers receive:
- `req.user`: Mongoose User document (`_id`, `name`, `email`, `role`, `serviceType`, `isActive`, `sector`, `terminal`; `passwordHash` excluded).
- `req.auth`: `{ userId, role, serviceType, jti, exp }`.

---

## 6. Security Protections Implemented

1. **Salted Password Hashing**: `bcryptjs` (cost 10); plaintext passwords are never persisted or logged.
2. **Sensitive Field Protection**: `passwordHash` and `tokenVersion` use `select: false`, Mongoose `toJSON`/`toObject` transforms strip them, and `sanitizeUser()` whitelists output fields.
3. **Privilege Escalation Prevention**: Public registration rejects `role: 'Admin'` with `403`; self-update endpoints reject `role`, `isActive`, `active`, `serviceType`, `passwordHash`, and `tokenVersion` with `403`.
4. **Last Active Admin Protection**: Demoting, suspending, or deactivating the sole remaining active `Admin` is blocked (`400`), as is self-deactivation.
5. **Deactivated-User Blocking**: Deactivated users receive `403` on login and on any protected API route, and their `tokenVersion` is incremented immediately.
6. **Token Invalidation**: `POST /api/auth/logout` and password changes increment `tokenVersion`, rejecting replayed old JWTs with `401`.
7. **CORS & Rate Limiting**: Origin allowlist via `CLIENT_URL` and sliding-window rate limiting (`429 Too Many Requests` + `Retry-After`) on `/api/auth/login` and `/api/auth/register`.
8. **Safe Initial Admin Provisioning**: No hardcoded default Admin credentials exist in the backend. Provision the first Admin securely via environment variables:

```bash
cd backend
INITIAL_ADMIN_NAME="System Administrator" \
INITIAL_ADMIN_EMAIL="admin@aegis-sim.edu" \
INITIAL_ADMIN_PASSWORD="ChangeThisStrongPass!2026" \
npm run provision:admin
```

---

## 7. Environment Variables

### Backend (`backend/.env`)
- `PORT` — API server port (default `5000`)
- `MONGO_URI` — MongoDB connection string (default `mongodb://localhost:27017/emergency_db`)
- `JWT_SECRET` — Secret key for signing/verifying JWTs (required in production)
- `JWT_EXPIRES_IN` — Token lifetime (default `8h`)
- `CLIENT_URL` — Allowed frontend origin(s), comma-separated (default `http://localhost:5173`)
- `NODE_ENV` — `development` | `production` | `test`
- `INITIAL_ADMIN_NAME`, `INITIAL_ADMIN_EMAIL`, `INITIAL_ADMIN_PASSWORD` — Used only when running `npm run provision:admin`

### Frontend (`frontend/.env`)
- `VITE_API_BASE_URL` — Backend REST API base URL (e.g., `http://localhost:5000`; leave blank for offline simulation mode)
- `VITE_WS_URL` — Socket.IO URL (defaults to `VITE_API_BASE_URL`)

---

## 8. Setup, Run & Automated Testing Commands

```bash
# Backend tests (unit + Express HTTP + JWT + RBAC, runs without MongoDB)
cd backend && npm test

# Backend tests WITH live MongoDB persistence integration suite
TEST_MONGO_URI=mongodb://127.0.0.1:27017/aegis_member1_test npm test

# Frontend typecheck, lint, Vitest tests, and production build
cd frontend && npm run typecheck && npm run lint && npm test && npm run build
```

### Verified Test Results
- **Backend Unit & API Integration Suite (`backend/tests/users-auth.unit.test.js` & `health.test.js`)**: 12/12 passed.
- **Backend Live MongoDB Persistence Suite (`backend/tests/users-auth.mongo.integration.test.js`)**: 2/2 passed against local MongoDB 8.2.1 (plus `npm run provision:admin` verified).
- **Frontend Vitest Suite (`frontend/src/modules/member1-users/__tests__/member1-users.test.tsx` + shared baseline suites)**: 5/5 files, 20/20 tests passed.
- **Frontend Checks**: `tsc -b` (0 errors), `eslint src` (0 errors), `vite build` (succeeded).

---

## 9. Known Limitations

- The built-in authentication rate limiter stores sliding-window counters in process memory (sufficient for single-node coursework deployments; multi-replica production deployments should use a shared Redis store).
- When `VITE_API_BASE_URL` is intentionally left blank, the frontend runs in the team's offline browser simulation mode backed by `localStorage`. Set `VITE_API_BASE_URL=http://localhost:5000` in `frontend/.env` to connect directly to Express + MongoDB.

---

## 10. Step-by-Step Coursework Demonstration Guide

1. **Start Stack**: Start MongoDB, configure `backend/.env` and `frontend/.env` (`VITE_API_BASE_URL=http://localhost:5000`), provision the initial Admin with `npm run provision:admin`, and run `npm run dev` in both `backend/` and `frontend/`.
2. **Registration**: Open `#/register`, enter a new operator (e.g., `Dispatcher` or `FireLead`), verify password mismatch validation, submit, and confirm the new document exists in MongoDB with a bcrypt `passwordHash` (no plaintext password). Also verify `POST /api/auth/register` with `"role": "Admin"` is rejected with `403`.
3. **Login**: Sign out, open `#/login`, verify invalid password returns `401`, then log in with valid credentials and inspect the issued JWT session on `#/profile`.
4. **JWT Protection**: Call `GET /api/auth/me` without an `Authorization` header (`401`), with a tampered token (`401`), and after `POST /api/auth/logout` (`401` revoked).
5. **Unauthorized Access Rejection**: While signed in as `Dispatcher`, open `#/users` to show read-only mode (no Create/Edit/Role/Deactivate controls), and confirm `PATCH /api/users/:id/role` returns `403 Forbidden`.
6. **Admin User Management & Role Changes**: Log in as the provisioned `Admin`, open `#/users`, create a new operator (`POST /api/users`), filter/search operators, edit details (`PATCH /api/users/:id`), view the 6-role RBAC matrix, and reassign the operator's role (`PATCH /api/users/:id/role`) observing `serviceType` auto-sync.
7. **Deactivation & Persistence**: Click **Deactivate** (`DELETE /api/users/:id`), confirm the account switches to `Deactivated` in MongoDB, verify the deactivated user can no longer log in (`403`) or use their existing JWT (`403`), and confirm the system blocks deactivating/demoting the last active Admin (`400`).
