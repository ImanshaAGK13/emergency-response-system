import mongoose from 'mongoose';

// Member 3 (ResponseUnits): Vehicles & response teams across all 4 agencies
const responseUnitSchema = new mongoose.Schema(
  {
    code: { type: String, required: true, unique: true, trim: true },
    callsign: { type: String },
    vehicle: { type: String, required: true },
    team: { type: String, required: true },
    service: { type: String, enum: ['POLICE', 'FIRE', 'HOSPITAL', 'COAST_GUARD'], required: true },
    stationName: { type: String, required: true },
    capabilities: [{ type: String }],
    availability: { type: String, enum: ['Available', 'Busy', 'Maintenance', 'Offline'], default: 'Available' },
    mapX: { type: Number, default: 50 },
    mapY: { type: Number, default: 50 },
    latitude: { type: Number },
    longitude: { type: Number },
  },
  { timestamps: true }
);

export default mongoose.model('ResponseUnit', responseUnitSchema);
