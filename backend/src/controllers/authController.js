import bcrypt from 'bcryptjs';
import User from '../models/User.js';
import { signOperatorToken } from '../middleware/authMiddleware.js';

function getServiceForRole(role) {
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

function sanitizeUser(user) {
  return {
    id: user._id.toString(),
    name: user.name,
    username: user.username || user.email.split('@')[0],
    email: user.email,
    role: user.role,
    serviceType: user.serviceType || getServiceForRole(user.role),
    active: user.active,
    sector: user.sector,
    terminal: user.terminal,
  };
}

function buildSession(user) {
  const now = new Date();
  const expires = new Date(now.getTime() + 8 * 60 * 60 * 1000);
  return {
    sessionId: `SES-${Date.now().toString(36).toUpperCase()}`,
    userId: user._id.toString(),
    accessToken: signOperatorToken(user),
    signedInAt: now.toISOString(),
    expiresAt: expires.toISOString(),
  };
}

export const register = async (req, res) => {
  try {
    const { name, email, password, role = 'Dispatcher' } = req.body;
    if (!name || !email || !password) {
      return res.status(400).json({ success: false, message: 'Name, email, and password are required.' });
    }
    const existing = await User.findOne({ email: email.toLowerCase().trim() });
    if (existing) {
      return res.status(409).json({ success: false, message: 'An operator with this email already exists.' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const user = await User.create({
      name: name.trim(),
      username: email.split('@')[0].toLowerCase(),
      email: email.toLowerCase().trim(),
      password: hashedPassword,
      role,
      serviceType: getServiceForRole(role),
    });

    return res.status(201).json({
      success: true,
      data: { user: sanitizeUser(user), session: buildSession(user) },
    });
  } catch (error) {
    return res.status(400).json({ success: false, message: error.message });
  }
};

export const login = async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ success: false, message: 'Email and password are required.' });
    }
    const user = await User.findOne({ email: email.toLowerCase().trim() });
    if (!user) {
      return res.status(401).json({ success: false, message: 'Invalid email or password.' });
    }
    if (!user.active) {
      return res.status(403).json({ success: false, message: 'Operator account is suspended.' });
    }
    const valid = await bcrypt.compare(password, user.password);
    if (!valid) {
      return res.status(401).json({ success: false, message: 'Invalid email or password.' });
    }

    return res.json({
      success: true,
      data: { user: sanitizeUser(user), session: buildSession(user) },
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const getMe = async (req, res) => {
  return res.json({ success: true, data: sanitizeUser(req.user) });
};
