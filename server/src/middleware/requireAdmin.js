import { AppError } from './errorHandler.js';

export function requireAdmin(req, _res, next) {
  if (!req.user) {
    return next(new AppError(401, 'Authentication required.', 'TOKEN_MISSING'));
  }

  if (req.user.role !== 'ADMIN') {
    return next(new AppError(403, 'Admin access required.', 'FORBIDDEN'));
  }

  return next();
}
