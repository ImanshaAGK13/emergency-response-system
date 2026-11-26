import Incident from '../models/Incident.js';

export const getIncidents = async (req, res) => {
  try {
    const incidents = await Incident.find().sort({ createdAt: -1 });
    res.json({ success: true, count: incidents.length, data: incidents });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const getIncidentById = async (req, res) => {
  try {
    const incident = await Incident.findById(req.params.id);
    if (!incident) {
      return res.status(404).json({ success: false, message: 'Incident not found' });
    }
    res.json({ success: true, data: incident });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const createIncident = async (req, res) => {
  try {
    const incident = await Incident.create(req.body);

    // Broadcast to connected WebSocket clients via io instance attached to app
    const io = req.app.get('io');
    if (io) {
      io.emit('incident:new', incident);
    }

    res.status(201).json({ success: true, data: incident });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

export const updateIncidentStatus = async (req, res) => {
  try {
    const { status, note } = req.body;
    const incident = await Incident.findByIdAndUpdate(
      req.params.id,
      { status, ...(note && { notes: note }) },
      { new: true }
    );

    if (!incident) {
      return res.status(404).json({ success: false, message: 'Incident not found' });
    }

    const io = req.app.get('io');
    if (io) {
      io.emit('incident:updated', incident);
    }

    res.json({ success: true, data: incident });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};
