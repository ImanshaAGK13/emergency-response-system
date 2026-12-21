import assert from 'node:assert/strict';
import test, { after, before, beforeEach, mock } from 'node:test';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { createApp } from '../src/app.js';
import {
  USER_ROLES,
  getJwtSecret,
  signOperatorToken,
} from '../src/middleware/authMiddleware.js';
import { authRateLimiter } from '../src/middleware/rateLimitMiddleware.js';
import User, { getServiceForRole } from '../src/models/User.js';

// In-memory store backing Mongoose User model methods so CI runs full HTTP + Express + JWT + RBAC + bcrypt tests without requiring an external MongoDB daemon.
const store = new Map();

function makeDoc(raw) {
  const doc = {
    _id: raw._id,
    name: raw.name,
    username: raw.username,
    email: raw.email,
    passwordHash: raw.passwordHash,
    role: raw.role,
    serviceType: raw.serviceType,
    isActive: raw.isActive,
    get active() {
      return this.isActive;
    },
    set active(val) {
      this.isActive = val;
    },
    deactivatedAt: raw.deactivatedAt ?? null,
    tokenVersion: raw.tokenVersion ?? 0,
    sector: raw.sector,
    terminal: raw.terminal,
    createdAt: raw.createdAt,
    updatedAt: raw.updatedAt,
    async save() {
      this.updatedAt = new Date();
      store.set(this._id.toString(), {
        ...this,
        _id: this._id,
      });
      return this;
    },
  };
  return doc;
}

function projectDoc(doc, selectExpr) {
  if (!doc) return null;
  const copy = makeDoc(doc);
  if (!selectExpr || !selectExpr.includes('+passwordHash')) {
    delete copy.passwordHash;
  }
  if (!selectExpr || !selectExpr.includes('+tokenVersion')) {
    delete copy.tokenVersion;
  }
  return copy;
}

function makeQuery(resolver) {
  let selectExpr = '';
  return {
    select(expr) {
      selectExpr = expr;
      return this;
    },
    sort() {
      return this;
    },
    then(onFulfilled, onRejected) {
      return Promise.resolve()
        .then(() => resolver(selectExpr))
        .then(onFulfilled, onRejected);
    },
  };
}

let server;
let baseUrl;
let adminUser;
let adminToken;
let dispatcherUser;
let dispatcherToken;

async function api(path, options = {}) {
  const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
  if (options.token) {
    headers.Authorization = `Bearer ${options.token}`;
  }
  const res = await fetch(`${baseUrl}${path}`, {
    method: options.method || 'GET',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });
  const json = await res.json().catch(() => null);
  return { status: res.status, json, headers: res.headers };
}

before(async () => {
  process.env.JWT_SECRET = 'test_suite_jwt_secret_key_for_ci_only';

  mock.method(User, 'findOne', (query = {}) =>
    makeQuery((selectExpr) => {
      for (const item of store.values()) {
        if (query.email && item.email === query.email) {
          return projectDoc(item, selectExpr);
        }
      }
      return null;
    })
  );

  mock.method(User, 'findById', (id) =>
    makeQuery((selectExpr) => {
      const found = store.get(String(id));
      return projectDoc(found, selectExpr);
    })
  );

  mock.method(User, 'find', (filter = {}) =>
    makeQuery((selectExpr) => {
      const matches = [];
      for (const item of store.values()) {
        if (filter.role && item.role !== filter.role) continue;
        if (filter.serviceType && item.serviceType !== filter.serviceType) continue;
        if (typeof filter.isActive === 'boolean' && item.isActive !== filter.isActive) continue;
        if (Array.isArray(filter.$or)) {
          const hit = filter.$or.some((cond) =>
            Object.entries(cond).some(([k, regex]) => regex.test(String(item[k] || '')))
          );
          if (!hit) continue;
        }
        matches.push(projectDoc(item, selectExpr));
      }
      return matches.sort((a, b) => b.createdAt - a.createdAt);
    })
  );

  mock.method(User, 'create', async (payload) => {
    const email = payload.email.toLowerCase().trim();
    for (const item of store.values()) {
      if (item.email === email) {
        const err = new Error('Duplicate email');
        err.code = 11000;
        throw err;
      }
    }
    const id = new mongoose.Types.ObjectId();
    const now = new Date();
    const record = {
      _id: id,
      name: payload.name,
      username: payload.username || email.split('@')[0],
      email,
      passwordHash: payload.passwordHash,
      role: payload.role || 'Dispatcher',
      serviceType: payload.serviceType || getServiceForRole(payload.role || 'Dispatcher'),
      isActive: payload.isActive !== undefined ? payload.isActive : true,
      deactivatedAt: null,
      tokenVersion: 0,
      sector: payload.sector || 'Central Command Sector · Multi-Agency Operations',
      terminal: payload.terminal || 'CMD-DESK-01',
      createdAt: now,
      updatedAt: now,
    };
    store.set(id.toString(), record);
    return makeDoc(record);
  });

  mock.method(User, 'findByIdAndUpdate', async (id, update = {}) => {
    const existing = store.get(String(id));
    if (!existing) return null;
    const next = { ...existing };
    if (update.$set) {
      Object.assign(next, update.$set);
    }
    if (update.$inc) {
      for (const [key, delta] of Object.entries(update.$inc)) {
        next[key] = (next[key] || 0) + delta;
      }
    }
    next.updatedAt = new Date();
    store.set(String(id), next);
    return makeDoc(next);
  });

  mock.method(User, 'countDocuments', async (filter = {}) => {
    let count = 0;
    for (const item of store.values()) {
      if (filter.role && item.role !== filter.role) continue;
      if (typeof filter.isActive === 'boolean' && item.isActive !== filter.isActive) continue;
      if (filter._id?.$ne && item._id.toString() === filter._id.$ne.toString()) continue;
      count += 1;
    }
    return count;
  });

  const app = createApp();
  server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  const { port } = server.address();
  baseUrl = `http://127.0.0.1:${port}`;
});

after(async () => {
  mock.restoreAll();
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
});

beforeEach(async () => {
  store.clear();
  authRateLimiter.reset();

  const adminHash = await bcrypt.hash('AdminPass!2026', 4);
  adminUser = await User.create({
    name: 'SysAdmin Nolan Park',
    username: 'npark',
    email: 'n.park@aegis-sim.edu',
    passwordHash: adminHash,
    role: 'Admin',
    serviceType: 'ALL',
    isActive: true,
    sector: 'System Infrastructure',
    terminal: 'ADM-ROOT-01',
  });
  adminToken = signOperatorToken(adminUser);

  const dispHash = await bcrypt.hash('DispatchPass!2026', 4);
  dispatcherUser = await User.create({
    name: 'Cmdr. Elena Vance',
    username: 'evance',
    email: 'e.vance@aegis-sim.edu',
    passwordHash: dispHash,
    role: 'Dispatcher',
    serviceType: 'ALL',
    isActive: true,
    sector: 'Central Command Sector',
    terminal: 'CMD-DESK-04',
  });
  dispatcherToken = signOperatorToken(dispatcherUser);
});

test('1. Successful user registration hashes password, persists user, and never exposes passwordHash', async () => {
  const res = await api('/api/auth/register', {
    method: 'POST',
    body: {
      name: 'Lt. Jordan Reyes',
      username: 'jreyes',
      email: 'J.Reyes@Aegis-Sim.EDU',
      password: 'SecurePassword123',
      role: 'FireLead',
    },
  });

  assert.equal(res.status, 201);
  assert.equal(res.json.success, true);
  assert.equal(res.json.data.user.email, 'j.reyes@aegis-sim.edu');
  assert.equal(res.json.data.user.role, 'FireLead');
  assert.equal(res.json.data.user.serviceType, 'FIRE');
  assert.equal(res.json.data.user.isActive, true);
  assert.equal(res.json.data.user.passwordHash, undefined);
  assert.equal(res.json.data.user.password, undefined);
  assert.equal(typeof res.json.data.session.accessToken, 'string');

  const stored = store.get(res.json.data.user.id);
  assert.ok(stored.passwordHash);
  assert.notEqual(stored.passwordHash, 'SecurePassword123');
  assert.equal(await bcrypt.compare('SecurePassword123', stored.passwordHash), true);
});

test('2. Invalid registration payloads and public Admin self-assignment are rejected', async () => {
  const shortPass = await api('/api/auth/register', {
    method: 'POST',
    body: { name: 'Bad Pass', email: 'badpass@aegis-sim.edu', password: '123' },
  });
  assert.equal(shortPass.status, 400);

  const badEmail = await api('/api/auth/register', {
    method: 'POST',
    body: { name: 'Bad Email', email: 'not-an-email', password: 'ValidPassword123' },
  });
  assert.equal(badEmail.status, 400);

  const invalidRole = await api('/api/auth/register', {
    method: 'POST',
    body: {
      name: 'Bad Role',
      email: 'badrole@aegis-sim.edu',
      password: 'ValidPassword123',
      role: 'SuperHacker',
    },
  });
  assert.equal(invalidRole.status, 400);

  // Privilege escalation attempt: self-assigning Admin on public register
  const adminSelfAssign = await api('/api/auth/register', {
    method: 'POST',
    body: {
      name: 'Rogue Admin',
      email: 'rogue@aegis-sim.edu',
      password: 'ValidPassword123',
      role: 'Admin',
    },
  });
  assert.equal(adminSelfAssign.status, 403);
  assert.match(adminSelfAssign.json.message, /Admin/i);
});

test('3. Duplicate email registration returns HTTP 409', async () => {
  const res = await api('/api/auth/register', {
    method: 'POST',
    body: {
      name: 'Duplicate User',
      email: 'E.VANCE@AEGIS-SIM.EDU',
      password: 'ValidPassword123',
      role: 'Dispatcher',
    },
  });
  assert.equal(res.status, 409);
  assert.equal(res.json.success, false);
});

test('4 & 5. Login succeeds with valid credentials and fails with incorrect password or unknown email', async () => {
  const ok = await api('/api/auth/login', {
    method: 'POST',
    body: { email: 'e.vance@aegis-sim.edu', password: 'DispatchPass!2026' },
  });
  assert.equal(ok.status, 200);
  assert.equal(ok.json.data.user.role, 'Dispatcher');
  assert.equal(ok.json.data.user.passwordHash, undefined);
  assert.equal(ok.json.data.session.accessToken.split('.').length, 3);

  const wrongPass = await api('/api/auth/login', {
    method: 'POST',
    body: { email: 'e.vance@aegis-sim.edu', password: 'WrongPassword999' },
  });
  assert.equal(wrongPass.status, 401);

  const missingUser = await api('/api/auth/login', {
    method: 'POST',
    body: { email: 'ghost@aegis-sim.edu', password: 'DispatchPass!2026' },
  });
  assert.equal(missingUser.status, 401);
});

test('6, 7 & 8. Missing, invalid, and expired JWTs are rejected with HTTP 401', async () => {
  const missing = await api('/api/auth/me');
  assert.equal(missing.status, 401);

  const malformed = await api('/api/auth/me', { token: 'not.a.valid.jwt' });
  assert.equal(malformed.status, 401);

  const wrongSig = await api('/api/auth/me', {
    token: jwt.sign({ sub: dispatcherUser._id.toString() }, 'completely_wrong_secret'),
  });
  assert.equal(wrongSig.status, 401);

  const expiredToken = jwt.sign(
    { sub: dispatcherUser._id.toString(), email: dispatcherUser.email, role: 'Dispatcher', tv: 0 },
    getJwtSecret(),
    { expiresIn: -10 }
  );
  const expired = await api('/api/auth/me', { token: expiredToken });
  assert.equal(expired.status, 401);
  assert.match(expired.json.message, /expired/i);
});

test('9 & 10. Admin can create users across all 6 roles and change roles; non-Admin role modification is blocked with 403', async () => {
  assert.equal(USER_ROLES.length, 6);

  // Admin creates a CoastGuardLead account
  const created = await api('/api/users', {
    method: 'POST',
    token: adminToken,
    body: {
      name: 'Lt. Cmdr. Kai Sato',
      email: 'k.sato@aegis-sim.edu',
      password: 'CoastGuard!2026',
      role: 'CoastGuardLead',
    },
  });
  assert.equal(created.status, 201);
  assert.equal(created.json.data.role, 'CoastGuardLead');
  assert.equal(created.json.data.serviceType, 'COAST_GUARD');
  assert.equal(created.json.data.passwordHash, undefined);

  // Dispatcher attempts to create a user -> 403
  const forbiddenCreate = await api('/api/users', {
    method: 'POST',
    token: dispatcherToken,
    body: {
      name: 'Unauthorized Create',
      email: 'unauth@aegis-sim.edu',
      password: 'Password!2026',
      role: 'Dispatcher',
    },
  });
  assert.equal(forbiddenCreate.status, 403);

  // Dispatcher attempts to change role -> 403
  const forbiddenRole = await api(`/api/users/${dispatcherUser._id.toString()}/role`, {
    method: 'PATCH',
    token: dispatcherToken,
    body: { role: 'Admin' },
  });
  assert.equal(forbiddenRole.status, 403);

  // Dispatcher attempts privilege escalation via PATCH /api/users/:id -> 403
  const escalation = await api(`/api/users/${dispatcherUser._id.toString()}`, {
    method: 'PATCH',
    token: dispatcherToken,
    body: { role: 'Admin' },
  });
  assert.equal(escalation.status, 403);

  // Admin promotes Dispatcher to PoliceLead -> 200 & serviceType synced to POLICE
  const promoted = await api(`/api/users/${dispatcherUser._id.toString()}/role`, {
    method: 'PATCH',
    token: adminToken,
    body: { role: 'PoliceLead' },
  });
  assert.equal(promoted.status, 200);
  assert.equal(promoted.json.data.role, 'PoliceLead');
  assert.equal(promoted.json.data.serviceType, 'POLICE');
});

test('11 & 12. User listing, filtering, profile retrieval, and passwordHash protection', async () => {
  const list = await api('/api/users?role=Admin', { token: dispatcherToken });
  assert.equal(list.status, 200);
  assert.equal(list.json.count, 1);
  assert.equal(list.json.data[0].email, 'n.park@aegis-sim.edu');
  assert.equal(list.json.data[0].passwordHash, undefined);

  const me = await api('/api/auth/me', { token: dispatcherToken });
  assert.equal(me.status, 200);
  assert.equal(me.json.data.email, 'e.vance@aegis-sim.edu');
  assert.ok(Array.isArray(me.json.data.permissions));
  assert.equal(me.json.data.passwordHash, undefined);

  // Non-Admin cannot inspect another user by ID directly -> 403
  const otherUser = await api(`/api/users/${adminUser._id.toString()}`, {
    token: dispatcherToken,
  });
  assert.equal(otherUser.status, 403);

  // Admin can inspect any user by ID
  const adminRead = await api(`/api/users/${dispatcherUser._id.toString()}`, {
    token: adminToken,
  });
  assert.equal(adminRead.status, 200);
  assert.equal(adminRead.json.data.email, 'e.vance@aegis-sim.edu');
  assert.equal(adminRead.json.data.passwordHash, undefined);
});

test('13. User update via PATCH /api/users/:id and PATCH /api/auth/me enforces permissions', async () => {
  // User updates own permitted fields
  const selfUpdate = await api('/api/auth/me', {
    method: 'PATCH',
    token: dispatcherToken,
    body: { name: 'Cmdr. Elena Vance II', sector: 'Metro Command Hub' },
  });
  assert.equal(selfUpdate.status, 200);
  assert.equal(selfUpdate.json.data.name, 'Cmdr. Elena Vance II');
  assert.equal(selfUpdate.json.data.sector, 'Metro Command Hub');

  // Attempting to escalate role via PATCH /api/auth/me -> 403
  const selfEscalate = await api('/api/auth/me', {
    method: 'PATCH',
    token: dispatcherToken,
    body: { role: 'Admin' },
  });
  assert.equal(selfEscalate.status, 403);

  // Admin updates another user
  const adminUpdate = await api(`/api/users/${dispatcherUser._id.toString()}`, {
    method: 'PATCH',
    token: adminToken,
    body: { terminal: 'CMD-DESK-99' },
  });
  assert.equal(adminUpdate.status, 200);
  assert.equal(adminUpdate.json.data.terminal, 'CMD-DESK-99');
});

test('14 & 15. DELETE soft-deactivates account, blocks login & active JWT access, and protects last active Admin', async () => {
  // Cannot demote or deactivate the last active Admin
  const demoteLastAdmin = await api(`/api/users/${adminUser._id.toString()}/role`, {
    method: 'PATCH',
    token: adminToken,
    body: { role: 'Dispatcher' },
  });
  assert.equal(demoteLastAdmin.status, 400);
  assert.match(demoteLastAdmin.json.message, /last active Admin/i);

  const selfDelete = await api(`/api/users/${adminUser._id.toString()}`, {
    method: 'DELETE',
    token: adminToken,
  });
  assert.equal(selfDelete.status, 400);

  // Non-Admin cannot delete users -> 403
  const unauthDelete = await api(`/api/users/${adminUser._id.toString()}`, {
    method: 'DELETE',
    token: dispatcherToken,
  });
  assert.equal(unauthDelete.status, 403);

  // Admin deactivates Dispatcher via DELETE /api/users/:id
  const del = await api(`/api/users/${dispatcherUser._id.toString()}`, {
    method: 'DELETE',
    token: adminToken,
  });
  assert.equal(del.status, 200);
  assert.equal(del.json.data.isActive, false);
  assert.equal(del.json.data.active, false);

  // Previously issued Dispatcher JWT is now rejected on protected routes
  const blockedMe = await api('/api/auth/me', { token: dispatcherToken });
  assert.equal(blockedMe.status, 403);

  // Deactivated Dispatcher cannot log in
  const blockedLogin = await api('/api/auth/login', {
    method: 'POST',
    body: { email: 'e.vance@aegis-sim.edu', password: 'DispatchPass!2026' },
  });
  assert.equal(blockedLogin.status, 403);
});

test('16. Logout invalidates active JWT server-side via tokenVersion increment', async () => {
  const beforeLogout = await api('/api/auth/me', { token: dispatcherToken });
  assert.equal(beforeLogout.status, 200);

  const out = await api('/api/auth/logout', {
    method: 'POST',
    token: dispatcherToken,
  });
  assert.equal(out.status, 200);

  const afterLogout = await api('/api/auth/me', { token: dispatcherToken });
  assert.equal(afterLogout.status, 401);
  assert.match(afterLogout.json.message, /invalidated/i);
});
