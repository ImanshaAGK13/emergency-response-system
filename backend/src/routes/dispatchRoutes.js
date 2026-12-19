import express from 'express';
import { requireAuth } from '../middleware/authMiddleware.js';
import { notImplemented } from '../utils/stubResponse.js';

const router = express.Router();

// TODO (Member 5 - Dispatches):
// 1. Validate Incident is open & ResponseUnit is Available (prevent duplicate/concurrent assignment)
// 2. Update unit availability -> Busy and incident status -> Dispatched / On Scene
// 3. Emit Socket.IO events: `dispatch:created`, `dispatch:updated`, `dispatch:stageChanged`, `dispatch:cancelled`
router.get('/', notImplemented('Member 5', 'GET /api/dispatches'));
router.post('/', requireAuth, notImplemented('Member 5', 'POST /api/dispatches'));
router.patch('/:id', requireAuth, notImplemented('Member 5', 'PATCH /api/dispatches/:id'));
router.patch('/:id/stage', requireAuth, notImplemented('Member 5', 'PATCH /api/dispatches/:id/stage'));
router.delete('/:id', requireAuth, notImplemented('Member 5', 'DELETE /api/dispatches/:id'));

export default router;
