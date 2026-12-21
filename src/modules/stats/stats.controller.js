import * as statsService from './stats.service.js';

export async function getUserStats(req, res, next) {
  try {
    const stats = await statsService.getUserStats(req.dbUser.email);
    res.status(200).json({ success: true, stats });
  } catch (err) {
    next(err);
  }
}

export async function getOperatorStats(req, res, next) {
  try {
    const stats = await statsService.getOperatorStats(req.dbUser.email);
    res.status(200).json({ success: true, stats });
  } catch (err) {
    next(err);
  }
}

export async function getAdminStats(req, res, next) {
  try {
    const stats = await statsService.getAdminStats();
    res.status(200).json({ success: true, stats });
  } catch (err) {
    next(err);
  }
}