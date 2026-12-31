import express from 'express';
import { getMe, login, register } from '../controllers/authController.js';
import { requireAuth } from '../middleware/authMiddleware.js';
import { notImplemented } from '../utils/stubResponse.js';

const router = express.Router();

router.post('/register', register);
router.post('/login', login);
router.get('/me', requireAuth, getMe);

// TODO (Member 1 - Auth Enhancements): Implement logout token revocation, refresh, profile & password endpoints
router.post('/logout', requireAuth, notImplemented('Member 1', 'POST /api/auth/logout'));
router.post('/refresh', requireAuth, notImplemented('Member 1', 'POST /api/auth/refresh'));
router.patch('/me', requireAuth, notImplemented('Member 1', 'PATCH /api/auth/me'));
router.patch('/me/password', requireAuth, notImplemented('Member 1', 'PATCH /api/auth/me/password'));

export default router;
