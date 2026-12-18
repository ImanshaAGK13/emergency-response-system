import express from 'express';
import {
  getIncidents,
  getIncidentById,
  createIncident,
  updateIncidentStatus,
} from '../controllers/incidentController.js';
import { notImplemented } from '../utils/stubResponse.js';

const router = express.Router();

router.route('/').get(getIncidents).post(createIncident);
router.route('/:id').get(getIncidentById).patch(notImplemented('Member 2', 'PATCH /api/incidents/:id')).delete(notImplemented('Member 2', 'DELETE /api/incidents/:id'));
router.route('/:id/status').patch(updateIncidentStatus);
router.route('/:id/archive').patch(notImplemented('Member 2', 'PATCH /api/incidents/:id/archive'));

export default router;
