import express from 'express';
import {
  changeMyPassword,
  getMe,
  login,
  logout,
  refreshSession,
  register,
  updateMe,
} from '../controllers/authController.js';
import { requireAuth } from '../middleware/authMiddleware.js';
import { authRateLimiter } from '../middleware/rateLimitMiddleware.js';

const router = express.Router();

router.post('/register', authRateLimiter, register);
router.post('/login', authRateLimiter, login);
router.get('/me', requireAuth, getMe);
router.patch('/me', requireAuth, updateMe);
router.patch('/me/password', requireAuth, changeMyPassword);
router.post('/logout', requireAuth, logout);
router.post('/refresh', requireAuth, refreshSession);

export default router;
