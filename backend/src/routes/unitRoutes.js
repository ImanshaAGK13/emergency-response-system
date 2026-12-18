import express from 'express';
import { requireAuth } from '../middleware/authMiddleware.js';
import { notImplemented } from '../utils/stubResponse.js';

const router = express.Router();

// TODO (Member 3 - ResponseUnits): Implement fleet CRUD + emit `unit:updated` via req.app.get('io')
router.get('/', notImplemented('Member 3', 'GET /api/units'));
router.post('/', requireAuth, notImplemented('Member 3', 'POST /api/units'));
router.patch('/:code', requireAuth, notImplemented('Member 3', 'PATCH /api/units/:code'));
router.delete('/:code', requireAuth, notImplemented('Member 3', 'DELETE /api/units/:code'));

export default router;
