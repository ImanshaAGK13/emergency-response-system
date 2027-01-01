import mongoose from 'mongoose';

const incidentSchema = new mongoose.Schema(
  {
    id: {
      type: String,
      trim: true,
      unique: true,
      sparse: true,
    },
    title: {
      type: String,
      required: [true, 'Description is required'],
      trim: true,
      minlength: [3, 'Description must be at least 3 characters'],
    },
    location: {
      type: String,
      required: [true, 'Location is required'],
      trim: true,
      minlength: [3, 'Location must be at least 3 characters'],
    },
    sectorId: {
      type: String,
      required: [true, 'Sector ID is required'],
      trim: true,
      default: 'SECTOR METRO-01',
    },
    service: {
      type: String,
      required: [true, 'Service type is required'],
      enum: ['POLICE', 'FIRE', 'HOSPITAL', 'COAST_GUARD'],
    },
    severity: {
      type: String,
      required: [true, 'Severity is required'],
      enum: ['Critical', 'High', 'Medium', 'Low'],
      default: 'Medium',
    },
    status: {
      type: String,
      required: [true, 'Status is required'],
      enum: ['Open', 'On Hold', 'Dispatched', 'On Scene', 'Resolved'],
      default: 'Open',
    },
    reportedAt: {
      type: String,
      trim: true,
    },
    createdAtIso: {
      type: String,
      trim: true,
    },
    callerName: {
      type: String,
      trim: true,
    },
    callerPhone: {
      type: String,
      trim: true,
    },
    archived: {
      type: Boolean,
      default: false,
    },
    summary: {
      type: String,
      trim: true,
      default: '',
    },
    mapX: {
      type: Number,
      min: [0, 'mapX must be between 0 and 100'],
      max: [100, 'mapX must be between 0 and 100'],
      default: 50,
    },
    mapY: {
      type: Number,
      min: [0, 'mapY must be between 0 and 100'],
      max: [100, 'mapY must be between 0 and 100'],
      default: 50,
    },
    latitude: {
      type: Number,
      min: [-90, 'Latitude must be between -90 and 90'],
      max: [90, 'Latitude must be between -90 and 90'],
    },
    longitude: {
      type: Number,
      min: [-180, 'Longitude must be between -180 and 180'],
      max: [180, 'Longitude must be between -180 and 180'],
    },
    reportedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
  },
  { timestamps: true }
);

incidentSchema.index({ service: 1, status: 1, severity: 1, archived: 1 });
incidentSchema.index({ archived: 1, createdAt: -1 });

export default mongoose.model('Incident', incidentSchema);
