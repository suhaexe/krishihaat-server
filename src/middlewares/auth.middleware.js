import { verifyAuthToken } from '../utils/jwt.js';
import { User } from '../modules/user/user.model.js';

export function verifyToken(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({
      success: false,
      message: 'Unauthorized: Missing or malformed Bearer token',
    });
  }

  const token = authHeader.split(' ')[1];
  try {
    const decoded = verifyAuthToken(token);
    if (!decoded?.email) {
      return res.status(401).json({
        success: false,
        message: 'Unauthorized: Invalid token payload',
      });
    }
    req.user = { email: decoded.email };
    return next();
  } catch (err) {
    return res.status(401).json({
      success: false,
      message: 'Unauthorized: Invalid or expired token',
    });
  }
}

export async function attachDbUser(req, res, next) {
  try {
    const user = await User.findOne({ email: req.user.email }).lean();
    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Unauthorized: User account not found',
      });
    }
    req.dbUser = user;
    return next();
  } catch (err) {
    return next(err);
  }
}

export async function verifyUser(req, res, next) {
  try {
    const user = await User.findOne({ email: req.user.email }).lean();
    if (!user) {
      return res.status(401).json({ success: false, message: 'Unauthorized: User not found' });
    }
    if (user.role !== 'user') {
      return res.status(403).json({
        success: false,
        message: 'Forbidden: Only buyers (user role) can perform this action',
      });
    }
    req.dbUser = user;
    return next();
  } catch (err) {
    return next(err);
  }
}

export async function verifyOperator(req, res, next) {
  try {
    const user = await User.findOne({ email: req.user.email }).lean();
    if (!user) {
      return res.status(401).json({ success: false, message: 'Unauthorized: User not found' });
    }
    if (user.role !== 'operator') {
      return res.status(403).json({
        success: false,
        message: 'Forbidden: Operator role required',
      });
    }
    req.dbUser = user;
    return next();
  } catch (err) {
    return next(err);
  }
}

export function requireVerifiedOperator(req, res, next) {
  if (!req.dbUser?.isVerified) {
    return res.status(403).json({
      success: false,
      message: 'Forbidden: Your operator account is pending admin verification',
    });
  }
  return next();
}

export async function verifyAdmin(req, res, next) {
  try {
    const user = await User.findOne({ email: req.user.email }).lean();
    if (!user) {
      return res.status(401).json({ success: false, message: 'Unauthorized: User not found' });
    }
    if (user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Forbidden: Admin role required',
      });
    }
    req.dbUser = user;
    return next();
  } catch (err) {
    return next(err);
  }
}