import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import User, { USER_ROLES, getServiceForRole } from '../models/User.js';

export { USER_ROLES, getServiceForRole };

export const ROLE_PERMISSIONS = Object.freeze({
  Admin: Object.freeze([
    'users:read',
    'users:create',
    'users:update',
    'users:delete',
    'users:assign_role',
    'incidents:read',
    'incidents:write',
    'incidents:archive',
    'units:read',
    'units:manage',
    'stations:read',
    'stations:manage',
    'dispatches:read',
    'dispatches:write',
    'casualties:read',
    'casualties:write',
    'casualties:delete',
    'logs:read',
    'logs:write',
    'audit:read',
  ]),
  Dispatcher: Object.freeze([
    'users:read',
    'incidents:read',
    'incidents:write',
    'units:read',
    'stations:read',
    'dispatches:read',
    'dispatches:write',
    'casualties:read',
    'casualties:write',
    'logs:read',
    'logs:write',
    'audit:read',
  ]),
  PoliceLead: Object.freeze([
    'users:read',
    'incidents:read',
    'incidents:write',
    'incidents:archive',
    'units:read',
    'units:manage:police',
    'stations:read',
    'stations:manage:police',
    'dispatches:read',
    'dispatches:write',
    'casualties:read',
    'logs:read',
    'logs:write',
    'audit:read',
  ]),
  HospitalLead: Object.freeze([
    'users:read',
    'incidents:read',
    'incidents:write',
    'incidents:archive',
    'units:read',
    'units:manage:hospital',
    'stations:read',
    'stations:manage:hospital',
    'dispatches:read',
    'dispatches:write',
    'casualties:read',
    'casualties:write',
    'casualties:delete',
    'logs:read',
    'logs:write',
    'audit:read',
  ]),
  FireLead: Object.freeze([
    'users:read',
    'incidents:read',
    'incidents:write',
    'incidents:archive',
    'units:read',
    'units:manage:fire',
    'stations:read',
    'stations:manage:fire',
    'dispatches:read',
    'dispatches:write',
    'casualties:read',
    'logs:read',
    'logs:write',
    'audit:read',
  ]),
  CoastGuardLead: Object.freeze([
    'users:read',
    'incidents:read',
    'incidents:write',
    'incidents:archive',
    'units:read',
    'units:manage:coast_guard',
    'stations:read',
    'stations:manage:coast_guard',
    'dispatches:read',
    'dispatches:write',
    'casualties:read',
    'logs:read',
    'logs:write',
    'audit:read',
  ]),
});

const DEV_FALLBACK_JWT_SECRET = 'dev_emergency_jwt_secret_change_in_prod';

export function getJwtSecret() {
  const configured = process.env.JWT_SECRET?.trim();
  if (configured) {
    return configured;
  }
  if (process.env.NODE_ENV === 'production') {
    throw new Error('JWT_SECRET environment variable must be configured in production.');
  }
  return DEV_FALLBACK_JWT_SECRET;
}

export function getJwtExpiresIn() {
  return process.env.JWT_EXPIRES_IN?.trim() || '8h';
}

export function signOperatorToken(user, options = {}) {
  const userId = typeof user._id === 'string' ? user._id : user._id.toString();
  const payload = {
    sub: userId,
    email: user.email,
    role: user.role,
    serviceType: user.serviceType || getServiceForRole(user.role),
    tv: typeof user.tokenVersion === 'number' ? user.tokenVersion : 0,
  };

  return jwt.sign(payload, getJwtSecret(), {
    expiresIn: options.expiresIn || getJwtExpiresIn(),
    jwtid: crypto.randomUUID(),
  });
}

export function verifyOperatorToken(token) {
  return jwt.verify(token, getJwtSecret());
}

function extractBearerToken(req) {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) {
    return null;
  }
  const token = header.slice(7).trim();
  return token || null;
}

export async function requireAuth(req, res, next) {
  const token = extractBearerToken(req);
  if (!token) {
    return res.status(401).json({
      success: false,
      message: 'Authentication required. Provide a valid Bearer token.',
    });
  }

  let decoded;
  try {
    decoded = verifyOperatorToken(token);
  } catch (err) {
    const isExpired = err?.name === 'TokenExpiredError';
    return res.status(401).json({
      success: false,
      message: isExpired ? 'Session token has expired.' : 'Invalid authentication token.',
    });
  }

  try {
    const user = await User.findById(decoded.sub).select('+tokenVersion');
    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Authenticated operator account no longer exists.',
      });
    }

    if (!user.isActive) {
      return res.status(403).json({
        success: false,
        message: 'Operator account is deactivated. Access denied.',
      });
    }

    const currentVersion = typeof user.tokenVersion === 'number' ? user.tokenVersion : 0;
    const tokenVersion = typeof decoded.tv === 'number' ? decoded.tv : 0;
    if (currentVersion !== tokenVersion) {
      return res.status(401).json({
        success: false,
        message: 'Session token has been invalidated. Please sign in again.',
      });
    }

    req.user = user;
    req.auth = {
      userId: user._id.toString(),
      role: user.role,
      serviceType: user.serviceType,
      jti: decoded.jti,
      exp: decoded.exp,
    };
    return next();
  } catch {
    return res.status(401).json({
      success: false,
      message: 'Failed to verify authenticated operator.',
    });
  }
}

export async function optionalAuth(req, _res, next) {
  const token = extractBearerToken(req);
  if (!token) {
    return next();
  }
  try {
    const decoded = verifyOperatorToken(token);
    const user = await User.findById(decoded.sub).select('+tokenVersion');
    if (
      user &&
      user.isActive &&
      (user.tokenVersion ?? 0) === (decoded.tv ?? 0)
    ) {
      req.user = user;
      req.auth = {
        userId: user._id.toString(),
        role: user.role,
        serviceType: user.serviceType,
        jti: decoded.jti,
        exp: decoded.exp,
      };
    }
  } catch {
    // Ignore invalid optional tokens
  }
  return next();
}

export function requireActiveUser(req, res, next) {
  if (!req.user) {
    return res.status(401).json({ success: false, message: 'Authentication required.' });
  }
  if (!req.user.isActive) {
    return res.status(403).json({
      success: false,
      message: 'Operator account is deactivated. Access denied.',
    });
  }
  return next();
}

export function requireRole(...allowedRoles) {
  const flattened = allowedRoles.flat();
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ success: false, message: 'Authentication required.' });
    }
    if (!req.user.isActive) {
      return res.status(403).json({
        success: false,
        message: 'Operator account is deactivated. Access denied.',
      });
    }
    if (!flattened.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: `Insufficient role clearance. Required: ${flattened.join(' or ')}.`,
      });
    }
    return next();
  };
}

export function hasPermission(role, permission) {
  const perms = ROLE_PERMISSIONS[role];
  return Array.isArray(perms) && perms.includes(permission);
}

export function requirePermission(permission) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ success: false, message: 'Authentication required.' });
    }
    if (!req.user.isActive) {
      return res.status(403).json({
        success: false,
        message: 'Operator account is deactivated. Access denied.',
      });
    }
    if (!hasPermission(req.user.role, permission)) {
      return res.status(403).json({
        success: false,
        message: `Insufficient permission clearance (${permission}).`,
      });
    }
    return next();
  };
}

export function requireSelfOrAdmin(paramKey = 'id') {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ success: false, message: 'Authentication required.' });
    }
    const targetId = req.params?.[paramKey];
    if (req.user.role === 'Admin' || req.user._id.toString() === targetId) {
      return next();
    }
    return res.status(403).json({
      success: false,
      message: 'Forbidden. You can only access or modify your own account unless you are an Admin.',
    });
  };
}
