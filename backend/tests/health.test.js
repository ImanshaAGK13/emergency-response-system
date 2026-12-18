import assert from 'node:assert/strict';
import test from 'node:test';
import { signOperatorToken } from '../src/middleware/authMiddleware.js';
import { notImplemented } from '../src/utils/stubResponse.js';

test('signOperatorToken generates a 3-part JWT string', () => {
  const token = signOperatorToken({
    _id: '6600a1b2c3d4e5f6',
    email: 'dispatcher@aegis-sim.edu',
    role: 'Dispatcher',
  });
  assert.equal(typeof token, 'string');
  assert.equal(token.split('.').length, 3);
});

test('notImplemented returns HTTP 501 with member TODO message', () => {
  let statusCode = 0;
  let body = null;
  const res = {
    status(code) {
      statusCode = code;
      return this;
    },
    json(payload) {
      body = payload;
    },
  };
  notImplemented('Member 5', 'POST /api/dispatches')({}, res);
  assert.equal(statusCode, 501);
  assert.equal(body.success, false);
  assert.match(body.message, /Member 5/);
});
