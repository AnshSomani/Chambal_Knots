import { ZodError } from 'zod';
import { isProd } from '../config/env.js';

export class AppError extends Error {
  constructor(statusCode, message, code = 'APP_ERROR', details = undefined) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
    this.isOperational = true;
  }
}

export function notFoundHandler(req, res) {
  res.status(404).json({
    error: {
      code: 'NOT_FOUND',
      message: `Route not found: ${req.method} ${req.originalUrl}`,
    },
  });
}

function mapPostgresError(err) {
  switch (err.code) {
    case '23505':
      return {
        statusCode: 409,
        code: 'CONFLICT',
        message: 'A record with the given unique value already exists.',
      };
    case '23503':
      return {
        statusCode: 400,
        code: 'FOREIGN_KEY_VIOLATION',
        message: 'Referenced record does not exist.',
      };
    case '22P02':
      return {
        statusCode: 400,
        code: 'INVALID_INPUT_FORMAT',
        message: 'Invalid identifier or input format.',
      };
    case '23514':
      return {
        statusCode: 400,
        code: 'CHECK_CONSTRAINT_VIOLATION',
        message: 'Input violates a database integrity rule.',
      };
    default:
      return null;
  }
}

// Express recognizes error-handling middleware strictly by having 4 parameters.
export function errorHandler(err, req, res, _next) {
  if (err instanceof ZodError) {
    return res.status(400).json({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Invalid request payload.',
        details: err.flatten().fieldErrors,
      },
    });
  }

  if (err instanceof AppError) {
    const payload = {
      code: err.code,
      message: err.message,
    };
    if (err.details !== undefined) {
      payload.details = err.details;
    }
    return res.status(err.statusCode).json({ error: payload });
  }

  const pgMapped = err?.code ? mapPostgresError(err) : null;
  if (pgMapped) {
    return res.status(pgMapped.statusCode).json({
      error: {
        code: pgMapped.code,
        message: pgMapped.message,
      },
    });
  }

  const statusCode = err?.statusCode || err?.status || 500;
  const isServerError = statusCode >= 500;

  if (isServerError) {
    console.error('[error]', err);
  }

  return res.status(statusCode).json({
    error: {
      code: isServerError ? 'INTERNAL_SERVER_ERROR' : 'REQUEST_ERROR',
      message: isServerError && isProd ? 'An unexpected error occurred.' : err?.message || 'Request failed.',
      ...(!isProd && isServerError && err?.stack ? { stack: err.stack } : {}),
    },
  });
}
