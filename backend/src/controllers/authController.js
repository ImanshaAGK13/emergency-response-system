import bcrypt from 'bcryptjs';
import User, { USER_ROLES, getServiceForRole } from '../models/User.js';
import {
  ROLE_PERMISSIONS,
  signOperatorToken,
} from '../middleware/authMiddleware.js';

const BCRYPT_ROUNDS = 10;
const MIN_PASSWORD_LENGTH = 8;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const PUBLIC_REGISTER_ROLES = Object.freeze(
  USER_ROLES.filter((role) => role !== 'Admin')
);

const RESTRICTED_PROFILE_FIELDS = Object.freeze([
  'role',
  'isActive',
  'active',
  'serviceType',
  'email',
  'password',
  'passwordHash',
  'tokenVersion',
  'deactivatedAt',
]);

export function sanitizeUser(user) {
  const id = typeof user._id === 'string' ? user._id : user._id.toString();
  const isActive = typeof user.isActive === 'boolean' ? user.isActive : Boolean(user.active);
  return {
    id,
    _id: id,
    name: user.name,
    username: user.username || user.email.split('@')[0],
    email: user.email,
    role: user.role,
    serviceType: user.serviceType || getServiceForRole(user.role),
    active: isActive,
    isActive,
    sector: user.sector || 'Central Command Sector · Multi-Agency Operations',
    terminal: user.terminal || 'CMD-DESK-01',
    deactivatedAt: user.deactivatedAt || null,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

export function buildSession(user) {
  const now = new Date();
  const expires = new Date(now.getTime() + 8 * 60 * 60 * 1000);
  return {
    sessionId: `SES-${Date.now().toString(36).toUpperCase()}`,
    userId: typeof user._id === 'string' ? user._id : user._id.toString(),
    accessToken: signOperatorToken(user),
    signedInAt: now.toISOString(),
    expiresAt: expires.toISOString(),
  };
}

export const register = async (req, res) => {
  try {
    const { name, username, email, password, role = 'Dispatcher', sector, terminal } =
      req.body || {};

    if (!name || typeof name !== 'string' || name.trim().length < 2) {
      return res.status(400).json({
        success: false,
        message: 'Name is required and must be at least 2 characters.',
      });
    }

    if (!email || typeof email !== 'string' || !EMAIL_REGEX.test(email.trim())) {
      return res.status(400).json({
        success: false,
        message: 'A valid email address is required.',
      });
    }

    if (!password || typeof password !== 'string' || password.length < MIN_PASSWORD_LENGTH) {
      return res.status(400).json({
        success: false,
        message: `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`,
      });
    }

    if (role === 'Admin') {
      return res.status(403).json({
        success: false,
        message:
          'Administrator role cannot be self-assigned during public registration. Contact an existing Admin.',
      });
    }

    if (!PUBLIC_REGISTER_ROLES.includes(role)) {
      return res.status(400).json({
        success: false,
        message: `Invalid role. Permitted self-registration roles: ${PUBLIC_REGISTER_ROLES.join(', ')}.`,
      });
    }

    const normalizedEmail = email.toLowerCase().trim();
    const existing = await User.findOne({ email: normalizedEmail });
    if (existing) {
      return res.status(409).json({
        success: false,
        message: 'An operator with this email already exists.',
      });
    }

    const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
    const normalizedUsername =
      typeof username === 'string' && username.trim()
        ? username.trim().toLowerCase()
        : normalizedEmail.split('@')[0];

    const user = await User.create({
      name: name.trim(),
      username: normalizedUsername,
      email: normalizedEmail,
      passwordHash,
      role,
      serviceType: getServiceForRole(role),
      isActive: true,
      ...(typeof sector === 'string' && sector.trim() ? { sector: sector.trim() } : {}),
      ...(typeof terminal === 'string' && terminal.trim() ? { terminal: terminal.trim() } : {}),
    });

    return res.status(201).json({
      success: true,
      data: {
        user: sanitizeUser(user),
        session: buildSession(user),
      },
    });
  } catch (error) {
    if (error?.code === 11000) {
      return res.status(409).json({
        success: false,
        message: 'An operator with this email already exists.',
      });
    }
    return res.status(400).json({
      success: false,
      message: error.message || 'Registration failed.',
    });
  }
};

export const login = async (req, res) => {
  try {
    const { email, password } = req.body || {};
    if (
      !email ||
      typeof email !== 'string' ||
      !password ||
      typeof password !== 'string'
    ) {
      return res.status(400).json({
        success: false,
        message: 'Email and password are required.',
      });
    }

    const normalizedEmail = email.toLowerCase().trim();
    const user = await User.findOne({ email: normalizedEmail }).select(
      '+passwordHash +tokenVersion'
    );

    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.',
      });
    }

    if (!user.isActive) {
      return res.status(403).json({
        success: false,
        message: 'Operator account is deactivated. Contact a Command Administrator.',
      });
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.',
      });
    }

    return res.status(200).json({
      success: true,
      data: {
        user: sanitizeUser(user),
        session: buildSession(user),
      },
    });
  } catch {
    return res.status(500).json({
      success: false,
      message: 'Authentication service error.',
    });
  }
};

export const getMe = async (req, res) => {
  return res.status(200).json({
    success: true,
    data: {
      ...sanitizeUser(req.user),
      permissions: ROLE_PERMISSIONS[req.user.role] || [],
    },
  });
};

export const updateMe = async (req, res) => {
  try {
    const body = req.body || {};
    const attemptedRestricted = RESTRICTED_PROFILE_FIELDS.filter(
      (field) => body[field] !== undefined
    );
    if (attemptedRestricted.length > 0) {
      return res.status(403).json({
        success: false,
        message: `Forbidden: cannot modify restricted fields (${attemptedRestricted.join(', ')}).`,
      });
    }

    const updates = {};
    if (body.name !== undefined) {
      if (typeof body.name !== 'string' || body.name.trim().length < 2) {
        return res.status(400).json({
          success: false,
          message: 'Name must be at least 2 characters.',
        });
      }
      updates.name = body.name.trim();
    }
    if (body.sector !== undefined) {
      if (typeof body.sector !== 'string' || !body.sector.trim()) {
        return res.status(400).json({
          success: false,
          message: 'Sector must be a non-empty string.',
        });
      }
      updates.sector = body.sector.trim();
    }
    if (body.terminal !== undefined) {
      if (typeof body.terminal !== 'string' || !body.terminal.trim()) {
        return res.status(400).json({
          success: false,
          message: 'Terminal must be a non-empty string.',
        });
      }
      updates.terminal = body.terminal.trim();
    }

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Provide at least one permitted field to update (name, sector, terminal).',
      });
    }

    const updated = await User.findByIdAndUpdate(
      req.user._id,
      { $set: updates },
      { new: true, runValidators: true }
    );

    return res.status(200).json({
      success: true,
      data: sanitizeUser(updated),
    });
  } catch (error) {
    return res.status(400).json({
      success: false,
      message: error.message || 'Could not update profile.',
    });
  }
};

export const changeMyPassword = async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body || {};
    if (!currentPassword || !newPassword) {
      return res.status(400).json({
        success: false,
        message: 'Current password and new password are required.',
      });
    }
    if (typeof newPassword !== 'string' || newPassword.length < MIN_PASSWORD_LENGTH) {
      return res.status(400).json({
        success: false,
        message: `New password must be at least ${MIN_PASSWORD_LENGTH} characters.`,
      });
    }

    const user = await User.findById(req.user._id).select('+passwordHash +tokenVersion');
    if (!user) {
      return res.status(404).json({ success: false, message: 'Operator not found.' });
    }

    const matches = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!matches) {
      return res.status(401).json({
        success: false,
        message: 'Current password is incorrect.',
      });
    }

    user.passwordHash = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);
    user.tokenVersion = (user.tokenVersion || 0) + 1;
    await user.save();

    return res.status(200).json({
      success: true,
      message: 'Password updated and previous sessions invalidated.',
      data: {
        user: sanitizeUser(user),
        session: buildSession(user),
      },
    });
  } catch {
    return res.status(500).json({
      success: false,
      message: 'Could not update password.',
    });
  }
};

export const logout = async (req, res) => {
  try {
    await User.findByIdAndUpdate(req.user._id, { $inc: { tokenVersion: 1 } });
    return res.status(200).json({
      success: true,
      message: 'Signed out successfully. Active session token has been invalidated.',
    });
  } catch {
    return res.status(500).json({
      success: false,
      message: 'Could not complete logout.',
    });
  }
};

export const refreshSession = async (req, res) => {
  try {
    const user = await User.findById(req.user._id).select('+tokenVersion');
    if (!user || !user.isActive) {
      return res.status(403).json({
        success: false,
        message: 'Operator account is deactivated.',
      });
    }
    return res.status(200).json({
      success: true,
      data: {
        user: sanitizeUser(user),
        session: buildSession(user),
      },
    });
  } catch {
    return res.status(500).json({
      success: false,
      message: 'Could not refresh session.',
    });
  }
};
