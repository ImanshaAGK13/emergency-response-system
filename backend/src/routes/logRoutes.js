import express from 'express';
import { requireAuth } from '../middleware/authMiddleware.js';
import { notImplemented } from '../utils/stubResponse.js';

const router = express.Router();

// TODO (Member 7 - IncidentLogs, Advisories & Audit):
// Mount at /api/logs, /api/advisories, /api/audit (or separate routers)
// Emit `log:created` and `advisory:created` via req.app.get('io')
export const logsRouter = express.Router();
logsRouter.get('/', notImplemented('Member 7', 'GET /api/logs'));
logsRouter.post('/', requireAuth, notImplemented('Member 7', 'POST /api/logs'));

export const advisoriesRouter = express.Router();
advisoriesRouter.get('/', notImplemented('Member 7', 'GET /api/advisories'));
advisoriesRouter.post('/', requireAuth, notImplemented('Member 7', 'POST /api/advisories'));
advisoriesRouter.delete('/:id', requireAuth, notImplemented('Member 7', 'DELETE /api/advisories/:id'));

export const auditRouter = express.Router();
auditRouter.get('/', requireAuth, notImplemented('Member 7', 'GET /api/audit'));

export default router;
