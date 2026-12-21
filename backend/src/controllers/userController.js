import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import User, { SERVICE_TYPES, USER_ROLES, getServiceForRole } from '../models/User.js';
import { sanitizeUser } from './authController.js';

const BCRYPT_ROUNDS = 10;
const MIN_PASSWORD_LENGTH = 8;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function isValidObjectId(id) {
  return mongoose.Types.ObjectId.isValid(id);
}

async function hasAnotherActiveAdmin(excludeUserId) {
  const count = await User.countDocuments({
    role: 'Admin',
    isActive: true,
    _id: { $ne: excludeUserId },
  });
  return count > 0;
}

export const listUsers = async (req, res) => {
  try {
    const { search, role, serviceType, active, isActive } = req.query || {};
    const filter = {};

    if (role && USER_ROLES.includes(role)) {
      filter.role = role;
    }
    if (serviceType && SERVICE_TYPES.includes(serviceType)) {
      filter.serviceType = serviceType;
    }

    const activeParam = isActive !== undefined ? isActive : active;
    if (activeParam === 'true' || activeParam === true) {
      filter.isActive = true;
    } else if (activeParam === 'false' || activeParam === false) {
      filter.isActive = false;
    }

    if (typeof search === 'string' && search.trim()) {
      const pattern = new RegExp(escapeRegex(search.trim()), 'i');
      filter.$or = [
        { name: pattern },
        { email: pattern },
        { username: pattern },
        { sector: pattern },
        { terminal: pattern },
      ];
    }

    const users = await User.find(filter).sort({ createdAt: -1 });
    return res.status(200).json({
      success: true,
      count: users.length,
      data: users.map(sanitizeUser),
    });
  } catch {
    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve operator directory.',
    });
  }
};

export const getUserById = async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid user ID format.' });
    }
    const user = await User.findById(req.params.id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'Operator not found.' });
    }
    return res.status(200).json({
      success: true,
      data: sanitizeUser(user),
    });
  } catch {
    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve operator record.',
    });
  }
};

export const createUser = async (req, res) => {
  try {
    const {
      name,
      username,
      email,
      password,
      role = 'Dispatcher',
      sector,
      terminal,
    } = req.body || {};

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
    if (!USER_ROLES.includes(role)) {
      return res.status(400).json({
        success: false,
        message: `Invalid role. Allowed roles: ${USER_ROLES.join(', ')}.`,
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
    const created = await User.create({
      name: name.trim(),
      username:
        typeof username === 'string' && username.trim()
          ? username.trim().toLowerCase()
          : normalizedEmail.split('@')[0],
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
      data: sanitizeUser(created),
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
      message: error.message || 'Could not create operator account.',
    });
  }
};

export const updateUser = async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid user ID format.' });
    }

    const body = req.body || {};
    const isAdmin = req.user.role === 'Admin';

    // Prevent non-Admins from escalating privileges or tampering with restricted fields
    const privilegedFields = ['role', 'isActive', 'active', 'serviceType', 'passwordHash', 'password', 'tokenVersion'];
    if (!isAdmin) {
      const attempted = privilegedFields.filter((field) => body[field] !== undefined);
      if (attempted.length > 0) {
        return res.status(403).json({
          success: false,
          message: `Forbidden: only Administrators can modify ${attempted.join(', ')}.`,
        });
      }
    }

    if (body.passwordHash !== undefined || body.password !== undefined || body.tokenVersion !== undefined) {
      return res.status(400).json({
        success: false,
        message: 'Password and token state cannot be modified through this endpoint.',
      });
    }

    const target = await User.findById(req.params.id).select('+tokenVersion');
    if (!target) {
      return res.status(404).json({ success: false, message: 'Operator not found.' });
    }

    if (body.name !== undefined) {
      if (typeof body.name !== 'string' || body.name.trim().length < 2) {
        return res.status(400).json({ success: false, message: 'Name must be at least 2 characters.' });
      }
      target.name = body.name.trim();
    }

    if (body.sector !== undefined) {
      if (typeof body.sector !== 'string' || !body.sector.trim()) {
        return res.status(400).json({ success: false, message: 'Sector must be a non-empty string.' });
      }
      target.sector = body.sector.trim();
    }

    if (body.terminal !== undefined) {
      if (typeof body.terminal !== 'string' || !body.terminal.trim()) {
        return res.status(400).json({ success: false, message: 'Terminal must be a non-empty string.' });
      }
      target.terminal = body.terminal.trim();
    }

    if (isAdmin && body.username !== undefined) {
      if (typeof body.username !== 'string' || !body.username.trim()) {
        return res.status(400).json({ success: false, message: 'Username must be a non-empty string.' });
      }
      target.username = body.username.trim().toLowerCase();
    }

    if (isAdmin && body.role !== undefined) {
      if (!USER_ROLES.includes(body.role)) {
        return res.status(400).json({
          success: false,
          message: `Invalid role. Allowed roles: ${USER_ROLES.join(', ')}.`,
        });
      }
      if (target.role === 'Admin' && target.isActive && body.role !== 'Admin') {
        const hasOther = await hasAnotherActiveAdmin(target._id);
        if (!hasOther) {
          return res.status(400).json({
            success: false,
            message: 'Cannot demote the last active Admin account.',
          });
        }
      }
      target.role = body.role;
      target.serviceType = getServiceForRole(body.role);
    }

    const requestedActive =
      body.isActive !== undefined ? body.isActive : body.active;
    if (isAdmin && requestedActive !== undefined) {
      if (typeof requestedActive !== 'boolean') {
        return res.status(400).json({
          success: false,
          message: 'Active status must be a boolean value.',
        });
      }
      if (!requestedActive && target._id.toString() === req.user._id.toString()) {
        return res.status(400).json({
          success: false,
          message: 'Administrators cannot deactivate their own active session.',
        });
      }
      if (!requestedActive && target.role === 'Admin' && target.isActive) {
        const hasOther = await hasAnotherActiveAdmin(target._id);
        if (!hasOther) {
          return res.status(400).json({
            success: false,
            message: 'Cannot deactivate the last active Admin account.',
          });
        }
      }
      target.isActive = requestedActive;
      if (!requestedActive) {
        target.deactivatedAt = new Date();
        target.tokenVersion = (target.tokenVersion || 0) + 1;
      } else {
        target.deactivatedAt = null;
      }
    }

    await target.save();
    return res.status(200).json({
      success: true,
      data: sanitizeUser(target),
    });
  } catch (error) {
    return res.status(400).json({
      success: false,
      message: error.message || 'Could not update operator record.',
    });
  }
};

export const updateUserRole = async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid user ID format.' });
    }

    const { role } = req.body || {};
    if (!role || !USER_ROLES.includes(role)) {
      return res.status(400).json({
        success: false,
        message: `Invalid role. Allowed roles: ${USER_ROLES.join(', ')}.`,
      });
    }

    const target = await User.findById(req.params.id);
    if (!target) {
      return res.status(404).json({ success: false, message: 'Operator not found.' });
    }

    if (target.role === 'Admin' && target.isActive && role !== 'Admin') {
      const hasOther = await hasAnotherActiveAdmin(target._id);
      if (!hasOther) {
        return res.status(400).json({
          success: false,
          message: 'Cannot demote the last active Admin account.',
        });
      }
    }

    target.role = role;
    target.serviceType = getServiceForRole(role);
    await target.save();

    return res.status(200).json({
      success: true,
      data: sanitizeUser(target),
    });
  } catch (error) {
    return res.status(400).json({
      success: false,
      message: error.message || 'Could not update operator role.',
    });
  }
};

export const updateUserStatus = async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid user ID format.' });
    }

    const body = req.body || {};
    const nextActive = body.isActive !== undefined ? body.isActive : body.active;
    if (typeof nextActive !== 'boolean') {
      return res.status(400).json({
        success: false,
        message: 'Boolean active/isActive status is required.',
      });
    }

    if (!nextActive && req.params.id === req.user._id.toString()) {
      return res.status(400).json({
        success: false,
        message: 'Administrators cannot deactivate their own active account.',
      });
    }

    const target = await User.findById(req.params.id).select('+tokenVersion');
    if (!target) {
      return res.status(404).json({ success: false, message: 'Operator not found.' });
    }

    if (!nextActive && target.role === 'Admin' && target.isActive) {
      const hasOther = await hasAnotherActiveAdmin(target._id);
      if (!hasOther) {
        return res.status(400).json({
          success: false,
          message: 'Cannot deactivate the last active Admin account.',
        });
      }
    }

    target.isActive = nextActive;
    if (!nextActive) {
      target.deactivatedAt = new Date();
      target.tokenVersion = (target.tokenVersion || 0) + 1;
    } else {
      target.deactivatedAt = null;
    }
    await target.save();

    return res.status(200).json({
      success: true,
      data: sanitizeUser(target),
    });
  } catch (error) {
    return res.status(400).json({
      success: false,
      message: error.message || 'Could not update operator status.',
    });
  }
};

export const deleteUser = async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid user ID format.' });
    }

    if (req.params.id === req.user._id.toString()) {
      return res.status(400).json({
        success: false,
        message: 'Administrators cannot deactivate or delete their own active account.',
      });
    }

    const target = await User.findById(req.params.id).select('+tokenVersion');
    if (!target) {
      return res.status(404).json({ success: false, message: 'Operator not found.' });
    }

    if (target.role === 'Admin' && target.isActive) {
      const hasOther = await hasAnotherActiveAdmin(target._id);
      if (!hasOther) {
        return res.status(400).json({
          success: false,
          message: 'Cannot deactivate the last active Admin account.',
        });
      }
    }

    // Controlled soft deactivation preserves referential integrity with Incidents, Logs, and Dispatches
    target.isActive = false;
    target.deactivatedAt = new Date();
    target.tokenVersion = (target.tokenVersion || 0) + 1;
    await target.save();

    return res.status(200).json({
      success: true,
      message: 'Operator account deactivated and active tokens revoked.',
      data: sanitizeUser(target),
    });
  } catch {
    return res.status(500).json({
      success: false,
      message: 'Could not deactivate operator account.',
    });
  }
};
