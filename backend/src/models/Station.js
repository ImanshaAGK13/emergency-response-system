import mongoose from 'mongoose';

// Member 4 (Stations): Police stations, hospitals, fire stations, and coast guard bases
const stationSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    service: { type: String, enum: ['POLICE', 'FIRE', 'HOSPITAL', 'COAST_GUARD'], required: true },
    zone: { type: String, required: true },
    address: { type: String },
    contact: { type: String, required: true },
    operationalStatus: { type: String, enum: ['Active', 'Inactive'], default: 'Active' },
    capacityUsed: { type: Number, default: 0 },
    capacityTotal: { type: Number, required: true },
    capacityUnit: { type: String, required: true },
    mapX: { type: Number, default: 50 },
    mapY: { type: Number, default: 50 },
    latitude: { type: Number },
    longitude: { type: Number },
  },
  { timestamps: true }
);

export default mongoose.model('Station', stationSchema);
