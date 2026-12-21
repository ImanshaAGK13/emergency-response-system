import assert from 'node:assert/strict';
import test, { after, before, beforeEach } from 'node:test';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { createApp } from '../src/app.js';
import { signOperatorToken } from '../src/middleware/authMiddleware.js';
import { authRateLimiter } from '../src/middleware/rateLimitMiddleware.js';
import User from '../src/models/User.js';

const TEST_MONGO_URI = process.env.TEST_MONGO_URI;

test(
  'MongoDB real persistence end-to-end suite (Auth + Users CRUD + RBAC + Indexes)',
  { skip: !TEST_MONGO_URI ? 'Set TEST_MONGO_URI to run live MongoDB integration tests' : false },
  async (t) => {
    let server;
    let baseUrl;

    before(async () => {
      process.env.JWT_SECRET = 'mongo_integration_jwt_secret_2026';
      await mongoose.connect(TEST_MONGO_URI);
      await User.syncIndexes();
      const app = createApp();
      server = app.listen(0);
      await new Promise((resolve) => server.once('listening', resolve));
      const { port } = server.address();
      baseUrl = `http://127.0.0.1:${port}`;
    });

    beforeEach(async () => {
      authRateLimiter.reset();
      await User.deleteMany({});
    });

    after(async () => {
      if (server) {
        await new Promise((resolve) => server.close(resolve));
      }
      await User.deleteMany({});
      await mongoose.disconnect();
    });

    async function api(path, options = {}) {
      const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
      if (options.token) headers.Authorization = `Bearer ${options.token}`;
      const res = await fetch(`${baseUrl}${path}`, {
        method: options.method || 'GET',
        headers,
        body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
      });
      const json = await res.json().catch(() => null);
      return { status: res.status, json };
    }

    await t.test('persists registered user in MongoDB with hashed password and enforces unique email index', async () => {
      const reg = await api('/api/auth/register', {
        method: 'POST',
        body: {
          name: 'Dr. Aris Thorne',
          email: 'A.Thorne@Aegis-Sim.EDU',
          password: 'HospitalLead!2026',
          role: 'HospitalLead',
        },
      });
      assert.equal(reg.status, 201);
      assert.equal(reg.json.data.user.role, 'HospitalLead');
      assert.equal(reg.json.data.user.serviceType, 'HOSPITAL');
      assert.equal(reg.json.data.user.passwordHash, undefined);

      // Default Mongoose query must NOT return passwordHash (select: false)
      const defaultDoc = await User.findById(reg.json.data.user.id);
      assert.equal(defaultDoc.passwordHash, undefined);

      // Explicit +passwordHash query confirms bcrypt hash stored in MongoDB
      const withHash = await User.findById(reg.json.data.user.id).select('+passwordHash');
      assert.ok(withHash.passwordHash.startsWith('$2'));
      assert.equal(await bcrypt.compare('HospitalLead!2026', withHash.passwordHash), true);

      // Duplicate email rejected with 409
      const dup = await api('/api/auth/register', {
        method: 'POST',
        body: {
          name: 'Duplicate',
          email: 'a.thorne@aegis-sim.edu',
          password: 'HospitalLead!2026',
        },
      });
      assert.equal(dup.status, 409);
    });

    await t.test('executes full Admin CRUD lifecycle, role change, deactivation, and login verification against MongoDB', async () => {
      const admin = await User.create({
        name: 'Root Admin',
        email: 'admin@aegis-sim.edu',
        passwordHash: await bcrypt.hash('RootAdmin!2026', 4),
        role: 'Admin',
        serviceType: 'ALL',
        isActive: true,
      });
      const adminToken = signOperatorToken(admin);

      // CREATE
      const created = await api('/api/users', {
        method: 'POST',
        token: adminToken,
        body: {
          name: 'Capt. Maya Lin',
          email: 'm.lin@aegis-sim.edu',
          password: 'PoliceLead!2026',
          role: 'PoliceLead',
        },
      });
      assert.equal(created.status, 201);
      const createdId = created.json.data.id;

      // LOGIN as created user
      const loginRes = await api('/api/auth/login', {
        method: 'POST',
        body: { email: 'm.lin@aegis-sim.edu', password: 'PoliceLead!2026' },
      });
      assert.equal(loginRes.status, 200);
      const userToken = loginRes.json.data.session.accessToken;

      // READ list & profile
      const list = await api('/api/users?search=Maya', { token: adminToken });
      assert.equal(list.status, 200);
      assert.equal(list.json.count, 1);

      const me = await api('/api/auth/me', { token: userToken });
      assert.equal(me.status, 200);
      assert.equal(me.json.data.email, 'm.lin@aegis-sim.edu');

      // UPDATE details & role
      const patched = await api(`/api/users/${createdId}`, {
        method: 'PATCH',
        token: adminToken,
        body: { sector: 'Zone A · Downtown Precinct' },
      });
      assert.equal(patched.status, 200);
      assert.equal(patched.json.data.sector, 'Zone A · Downtown Precinct');

      const roleChanged = await api(`/api/users/${createdId}/role`, {
        method: 'PATCH',
        token: adminToken,
        body: { role: 'FireLead' },
      });
      assert.equal(roleChanged.status, 200);
      assert.equal(roleChanged.json.data.role, 'FireLead');
      assert.equal(roleChanged.json.data.serviceType, 'FIRE');

      // DELETE (soft deactivation) & verify token + login blocked in MongoDB
      const deactivated = await api(`/api/users/${createdId}`, {
        method: 'DELETE',
        token: adminToken,
      });
      assert.equal(deactivated.status, 200);
      assert.equal(deactivated.json.data.isActive, false);

      const blockedApi = await api('/api/auth/me', { token: userToken });
      assert.equal(blockedApi.status, 403);

      const blockedLogin = await api('/api/auth/login', {
        method: 'POST',
        body: { email: 'm.lin@aegis-sim.edu', password: 'PoliceLead!2026' },
      });
      assert.equal(blockedLogin.status, 403);
    });
  }
);
