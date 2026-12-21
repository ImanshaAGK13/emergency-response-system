import express from 'express';
import {
  createUser,
  deleteUser,
  getUserById,
  listUsers,
  updateUser,
  updateUserRole,
  updateUserStatus,
} from '../controllers/userController.js';
import {
  requireAuth,
  requireRole,
  requireSelfOrAdmin,
} from '../middleware/authMiddleware.js';

const router = express.Router();

// Member 1 — Users CRUD & Role-Based Access Control
router.get('/', requireAuth, listUsers);
router.post('/', requireAuth, requireRole('Admin'), createUser);
router.get('/:id', requireAuth, requireSelfOrAdmin('id'), getUserById);
router.patch('/:id/role', requireAuth, requireRole('Admin'), updateUserRole);
router.patch('/:id/status', requireAuth, requireRole('Admin'), updateUserStatus);
router.patch('/:id', requireAuth, requireSelfOrAdmin('id'), updateUser);
router.delete('/:id', requireAuth, requireRole('Admin'), deleteUser);

export default router;
