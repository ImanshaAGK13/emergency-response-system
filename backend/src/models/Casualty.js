import mongoose from 'mongoose';

export const CARE_STAGES = [
  'ON_SCENE',
  'IN_TRANSIT',
  'ADMITTED',
  'STABILIZED',
  'DISCHARGED',
];

// Member 6 (Casualties): Medical/hospital cases & injured persons linked to an incident
const casualtySchema = new mongoose.Schema(
  {
    incidentId: { type: String, required: true, index: true },
    patientName: { type: String, required: true },
    age: { type: Number, required: true, min: 0 },
    gender: { type: String, enum: ['Male', 'Female', 'Other', 'Unspecified'], default: 'Unspecified' },
    injurySummary: { type: String, required: true },
    triage: { type: String, enum: ['Critical', 'Urgent', 'Moderate', 'Minor', 'Deceased'], required: true },
    hospital: { type: String, required: true },
    assignmentType: { type: String, enum: ['Hospital', 'Shelter'], default: 'Hospital' },
    careStatus: { type: String, required: true },
    careStage: {
      type: String,
      enum: CARE_STAGES,
      default: 'ON_SCENE',
    },
    rescueStatus: {
      type: String,
      enum: ['Rescued', 'In Transit', 'Critical Care', 'Stable', 'Sheltered', 'Missing'],
    },
  },
  { timestamps: true }
);

export default mongoose.model('Casualty', casualtySchema);
