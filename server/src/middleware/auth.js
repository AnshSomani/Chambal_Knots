import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { AppError } from './errorHandler.js';

export function requireAuth(req, _res, next) {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return next(new AppError(401, 'Authentication required.', 'TOKEN_MISSING'));
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    return next(new AppError(401, 'Authentication required.', 'TOKEN_MISSING'));
  }

  try {
    const payload = jwt.verify(token, env.JWT_ACCESS_SECRET, {
      algorithms: ['HS256'],
    });

    if (!payload || typeof payload.sub !== 'string' || typeof payload.role !== 'string') {
      return next(new AppError(401, 'Invalid access token.', 'TOKEN_INVALID'));
    }

    req.user = {
      id: payload.sub,
      role: payload.role,
    };

    return next();
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return next(new AppError(401, 'Access token expired.', 'TOKEN_EXPIRED'));
    }
    return next(new AppError(401, 'Invalid access token.', 'TOKEN_INVALID'));
  }
}
