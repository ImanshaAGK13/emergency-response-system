import express from 'express';
import { requireAuth } from '../middleware/authMiddleware.js';
import { notImplemented } from '../utils/stubResponse.js';

const router = express.Router();

// TODO (Member 6 - Casualties): Implement casualties CRUD + emit `casualty:updated` via req.app.get('io')
router.get('/', notImplemented('Member 6', 'GET /api/casualties'));
router.post('/', requireAuth, notImplemented('Member 6', 'POST /api/casualties'));
router.patch('/:id', requireAuth, notImplemented('Member 6', 'PATCH /api/casualties/:id'));
router.delete('/:id', requireAuth, notImplemented('Member 6', 'DELETE /api/casualties/:id'));

export default router;
