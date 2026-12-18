import express from 'express';
import { requireAuth } from '../middleware/authMiddleware.js';
import { notImplemented } from '../utils/stubResponse.js';

const router = express.Router();

// TODO (Member 4 - Stations): Implement stations CRUD + emit `station:updated` via req.app.get('io')
router.get('/', notImplemented('Member 4', 'GET /api/stations'));
router.post('/', requireAuth, notImplemented('Member 4', 'POST /api/stations'));
router.patch('/:id', requireAuth, notImplemented('Member 4', 'PATCH /api/stations/:id'));
router.delete('/:id', requireAuth, notImplemented('Member 4', 'DELETE /api/stations/:id'));

export default router;
