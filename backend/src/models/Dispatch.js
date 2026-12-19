import mongoose from 'mongoose';

// Member 5 (Dispatches): Unit-to-Incident assignment + real-time stage progression
const dispatchSchema = new mongoose.Schema(
  {
    incidentId: { type: String, required: true, index: true },
    unitCode: { type: String, required: true, index: true },
    service: { type: String, enum: ['POLICE', 'FIRE', 'HOSPITAL', 'COAST_GUARD'], required: true },
    location: { type: String, required: true },
    assignedTime: { type: String, required: true },
    etaMinutes: { type: Number, required: true, min: 0 },
    stage: {
      type: String,
      enum: ['Assigned', 'Accepted', 'En Route', 'On Scene', 'Completed'],
      default: 'Assigned',
    },
    routeMode: { type: String, enum: ['Land', 'Marine', 'Air-Med'], default: 'Land' },
    notes: { type: String, default: '' },
  },
  { timestamps: true }
);

export default mongoose.model('Dispatch', dispatchSchema);
