import express from 'express';
import {
  getIncidents,
  getIncidentById,
  createIncident,
  updateIncidentStatus,
} from '../controllers/incidentController.js';

const router = express.Router();

router.route('/').get(getIncidents).post(createIncident);
router.route('/:id').get(getIncidentById);
router.route('/:id/status').patch(updateIncidentStatus);

export default router;
