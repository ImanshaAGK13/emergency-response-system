import mongoose from 'mongoose';

const incidentSchema = new mongoose.Schema(
  {
    title: { type: String, required: true },
    type: {
      type: String,
      enum: ['accident', 'fire', 'crime', 'medical_emergency', 'hazard'],
      required: true,
    },
    severity: {
      type: String,
      enum: ['low', 'medium', 'high', 'critical'],
      default: 'medium',
    },
    status: {
      type: String,
      enum: ['pending', 'dispatched', 'on_scene', 'resolved'],
      default: 'pending',
    },
    location: {
      address: { type: String, required: true },
      latitude: { type: Number },
      longitude: { type: Number },
    },
    callerDetails: {
      name: { type: String },
      phone: { type: String },
    },
    assignedAgencies: [
      {
        type: String,
        enum: ['police', 'medical', 'fire'],
      },
    ],
    assignedUnits: [
      {
        unitId: { type: String },
        unitName: { type: String },
        agency: { type: String },
        status: { type: String, default: 'assigned' },
      },
    ],
    notes: { type: String },
    reportedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

export default mongoose.model('Incident', incidentSchema);
