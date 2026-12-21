import mongoose from 'mongoose';

export const USER_ROLES = Object.freeze([
  'Admin',
  'Dispatcher',
  'PoliceLead',
  'HospitalLead',
  'FireLead',
  'CoastGuardLead',
]);

export const SERVICE_TYPES = Object.freeze([
  'ALL',
  'POLICE',
  'FIRE',
  'HOSPITAL',
  'COAST_GUARD',
]);

export function getServiceForRole(role) {
  switch (role) {
    case 'PoliceLead':
      return 'POLICE';
    case 'FireLead':
      return 'FIRE';
    case 'HospitalLead':
      return 'HOSPITAL';
    case 'CoastGuardLead':
      return 'COAST_GUARD';
    default:
      return 'ALL';
  }
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Operator name is required.'],
      trim: true,
      minlength: [2, 'Name must be at least 2 characters.'],
      maxlength: [100, 'Name must be at most 100 characters.'],
    },
    username: {
      type: String,
      trim: true,
      lowercase: true,
      maxlength: [50, 'Username must be at most 50 characters.'],
    },
    email: {
      type: String,
      required: [true, 'Email address is required.'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [EMAIL_REGEX, 'Please provide a valid email address.'],
    },
    passwordHash: {
      type: String,
      required: [true, 'Password hash is required.'],
      select: false,
    },
    role: {
      type: String,
      enum: {
        values: USER_ROLES,
        message: `Role must be one of: ${USER_ROLES.join(', ')}`,
      },
      default: 'Dispatcher',
      required: true,
      index: true,
    },
    serviceType: {
      type: String,
      enum: {
        values: SERVICE_TYPES,
        message: `Service type must be one of: ${SERVICE_TYPES.join(', ')}`,
      },
      default: 'ALL',
      required: true,
    },
    isActive: {
      type: Boolean,
      default: true,
      alias: 'active',
      index: true,
    },
    deactivatedAt: {
      type: Date,
      default: null,
    },
    tokenVersion: {
      type: Number,
      default: 0,
      select: false,
    },
    sector: {
      type: String,
      trim: true,
      default: 'Central Command Sector · Multi-Agency Operations',
      maxlength: [150, 'Sector must be at most 150 characters.'],
    },
    terminal: {
      type: String,
      trim: true,
      default: 'CMD-DESK-01',
      maxlength: [100, 'Terminal must be at most 100 characters.'],
    },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      transform: (_doc, ret) => {
        ret.id = ret._id ? ret._id.toString() : ret.id;
        ret.active = ret.isActive;
        delete ret.passwordHash;
        delete ret.password;
        delete ret.tokenVersion;
        delete ret.__v;
        return ret;
      },
    },
    toObject: {
      virtuals: true,
      transform: (_doc, ret) => {
        ret.id = ret._id ? ret._id.toString() : ret.id;
        ret.active = ret.isActive;
        delete ret.passwordHash;
        delete ret.password;
        delete ret.tokenVersion;
        delete ret.__v;
        return ret;
      },
    },
  }
);

userSchema.index({ role: 1, isActive: 1 });
userSchema.index({ serviceType: 1, isActive: 1 });

userSchema.pre('validate', function syncDerivedFields(next) {
  if (this.email && !this.username) {
    this.username = this.email.split('@')[0].toLowerCase();
  }
  if (this.isModified('role') || !this.serviceType) {
    this.serviceType = getServiceForRole(this.role);
  }
  next();
});

export default mongoose.model('User', userSchema);
