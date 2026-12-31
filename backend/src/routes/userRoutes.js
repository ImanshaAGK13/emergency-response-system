import express from 'express';
import { requireAuth, requireRole } from '../middleware/authMiddleware.js';
import { notImplemented } from '../utils/stubResponse.js';

const router = express.Router();

// TODO (Member 1 - Users): Implement user directory, create, role updates, active toggle, and delete
router.get('/', requireAuth, notImplemented('Member 1', 'GET /api/users'));
router.get('/:id', requireAuth, notImplemented('Member 1', 'GET /api/users/:id'));
router.post('/', requireAuth, requireRole('Admin'), notImplemented('Member 1', 'POST /api/users'));
router.patch('/:id/role', requireAuth, requireRole('Admin'), notImplemented('Member 1', 'PATCH /api/users/:id/role'));
router.patch('/:id/status', requireAuth, requireRole('Admin'), notImplemented('Member 1', 'PATCH /api/users/:id/status'));
router.patch('/:id', requireAuth, requireRole('Admin'), notImplemented('Member 1', 'PATCH /api/users/:id'));
router.delete('/:id', requireAuth, requireRole('Admin'), notImplemented('Member 1', 'DELETE /api/users/:id'));

export default router;
