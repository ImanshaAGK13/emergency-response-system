import mongoose from 'mongoose';

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    username: { type: String, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    password: { type: String, required: true },
    role: {
      type: String,
      enum: ['Admin', 'Dispatcher', 'PoliceLead', 'HospitalLead', 'FireLead', 'CoastGuardLead'],
      default: 'Dispatcher',
    },
    serviceType: {
      type: String,
      enum: ['ALL', 'POLICE', 'FIRE', 'HOSPITAL', 'COAST_GUARD'],
      default: 'ALL',
    },
    active: { type: Boolean, default: true },
    sector: { type: String, default: 'Central Command Sector · Multi-Agency Operations' },
    terminal: { type: String, default: 'CMD-DESK-01' },
  },
  { timestamps: true }
);

export default mongoose.model('User', userSchema);
