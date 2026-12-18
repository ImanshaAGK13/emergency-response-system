import express from 'express';
import { requireAuth, requireRole } from '../middleware/authMiddleware.js';
import { notImplemented } from '../utils/stubResponse.js';

const router = express.Router();

// TODO (Member 1 - Users): Implement user directory, role updates, active toggle, and delete
router.get('/', requireAuth, notImplemented('Member 1', 'GET /api/users'));
router.patch('/:id/role', requireAuth, requireRole('Admin'), notImplemented('Member 1', 'PATCH /api/users/:id/role'));
router.patch('/:id/status', requireAuth, requireRole('Admin'), notImplemented('Member 1', 'PATCH /api/users/:id/status'));
router.patch('/:id', requireAuth, requireRole('Admin'), notImplemented('Member 1', 'PATCH /api/users/:id'));
router.delete('/:id', requireAuth, requireRole('Admin'), notImplemented('Member 1', 'DELETE /api/users/:id'));

export default router;
