import mongoose from 'mongoose';

// Member 7 (IncidentLogs & Advisories): Real-time timeline logs & safety advisories
const incidentLogSchema = new mongoose.Schema(
  {
    incidentId: { type: String, required: true, index: true },
    timestamp: { type: String, required: true },
    actor: { type: String, required: true },
    role: { type: String, required: true },
    service: { type: String, enum: ['POLICE', 'FIRE', 'HOSPITAL', 'COAST_GUARD'], required: true },
    logType: { type: String, enum: ['SYSTEM_AUDIT', 'FIELD_NOTE', 'SAFETY_ADVISORY'], default: 'FIELD_NOTE' },
    severityLevel: { type: String, enum: ['INFO', 'WARNING', 'CRITICAL'], default: 'INFO' },
    message: { type: String, required: true },
  },
  { timestamps: true }
);

const advisorySchema = new mongoose.Schema(
  {
    title: { type: String, required: true },
    sector: { type: String, required: true },
    service: { type: String, enum: ['POLICE', 'FIRE', 'HOSPITAL', 'COAST_GUARD'], required: true },
    category: { type: String, enum: ['Public', 'Marine', 'Hazmat', 'Traffic'], default: 'Public' },
    severity: { type: String, enum: ['Critical', 'High', 'Medium', 'Low'], required: true },
    timestamp: { type: String, required: true },
    message: { type: String, required: true },
  },
  { timestamps: true }
);

export const IncidentLog = mongoose.model('IncidentLog', incidentLogSchema);
export const Advisory = mongoose.model('Advisory', advisorySchema);
