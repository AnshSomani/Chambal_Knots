import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { pool } from '../../config/db.js';
import { env } from '../../config/env.js';
import { AppError } from '../../middleware/errorHandler.js';
import * as authRepo from './repo.js';

const BCRYPT_COST = 12;
const ACCESS_TOKEN_EXPIRY = '15m';
const REFRESH_TOKEN_EXPIRY = '7d';
export const REFRESH_TOKEN_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

function hashToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function signAccessToken(user) {
  return jwt.sign(
    { sub: user.id, role: user.role },
    env.JWT_ACCESS_SECRET,
    { algorithm: 'HS256', expiresIn: ACCESS_TOKEN_EXPIRY },
  );
}

function signRefreshToken(user) {
  return jwt.sign(
    { sub: user.id, jti: crypto.randomUUID() },
    env.JWT_REFRESH_SECRET,
    { algorithm: 'HS256', expiresIn: REFRESH_TOKEN_EXPIRY },
  );
}

function toPublicUser(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    phone: user.phone,
    role: user.role,
    created_at: user.created_at,
  };
}

async function issueSessionTokens(user, client = null) {
  const accessToken = signAccessToken(user);
  const refreshToken = signRefreshToken(user);
  const tokenHash = hashToken(refreshToken);
  const expiresAt = new Date(Date.now() + REFRESH_TOKEN_MAX_AGE_MS);

  await authRepo.insertRefreshToken(
    { userId: user.id, tokenHash, expiresAt },
    client,
  );

  return { accessToken, refreshToken };
}

export async function register({ name, email, phone, password }) {
  const existing = await authRepo.findUserByEmail(email);
  if (existing) {
    throw new AppError(409, 'An account with this email already exists.', 'EMAIL_TAKEN');
  }

  const passwordHash = await bcrypt.hash(password, BCRYPT_COST);

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const user = await authRepo.createUser({ name, email, phone, passwordHash }, client);
    const { accessToken, refreshToken } = await issueSessionTokens(user, client);
    await client.query('COMMIT');
    return { user: toPublicUser(user), accessToken, refreshToken };
  } catch (err) {
    await client.query('ROLLBACK');
    if (err.code === '23505') {
      throw new AppError(409, 'An account with this email already exists.', 'EMAIL_TAKEN');
    }
    throw err;
  } finally {
    client.release();
  }
}

export async function login({ email, password }) {
  const user = await authRepo.findUserByEmail(email);
  if (!user) {
    throw new AppError(401, 'Invalid email or password.', 'INVALID_CREDENTIALS');
  }

  const passwordMatches = await bcrypt.compare(password, user.password_hash);
  if (!passwordMatches) {
    throw new AppError(401, 'Invalid email or password.', 'INVALID_CREDENTIALS');
  }

  const { accessToken, refreshToken } = await issueSessionTokens(user);
  return { user: toPublicUser(user), accessToken, refreshToken };
}

export async function refreshSession(rawRefreshToken) {
  if (!rawRefreshToken) {
    throw new AppError(401, 'Refresh token missing.', 'REFRESH_TOKEN_MISSING');
  }

  let payload;
  try {
    payload = jwt.verify(rawRefreshToken, env.JWT_REFRESH_SECRET, {
      algorithms: ['HS256'],
    });
  } catch {
    throw new AppError(401, 'Invalid or expired refresh token.', 'REFRESH_TOKEN_INVALID');
  }

  if (!payload || typeof payload.sub !== 'string') {
    throw new AppError(401, 'Invalid refresh token.', 'REFRESH_TOKEN_INVALID');
  }

  const tokenHash = hashToken(rawRefreshToken);
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    const storedToken = await authRepo.findRefreshTokenForUpdate(tokenHash, client);
    if (!storedToken) {
      await client.query('ROLLBACK');
      throw new AppError(401, 'Invalid refresh token.', 'REFRESH_TOKEN_INVALID');
    }

    if (storedToken.revoked_at) {
      // Reuse of a rotated/revoked token: revoke all sessions for this user and commit before failing
      await authRepo.revokeAllUserRefreshTokens(storedToken.user_id, client);
      await client.query('COMMIT');
      throw new AppError(
        401,
        'Refresh token reuse detected. Please log in again.',
        'REFRESH_TOKEN_REUSED',
      );
    }

    if (new Date(storedToken.expires_at) <= new Date()) {
      await authRepo.revokeRefreshTokenById(storedToken.id, client);
      await client.query('COMMIT');
      throw new AppError(401, 'Refresh token expired. Please log in again.', 'REFRESH_TOKEN_EXPIRED');
    }

    const user = await authRepo.findUserById(storedToken.user_id, client);
    if (!user) {
      await authRepo.revokeAllUserRefreshTokens(storedToken.user_id, client);
      await client.query('COMMIT');
      throw new AppError(401, 'User account not found.', 'USER_NOT_FOUND');
    }

    // Rotate: revoke old token and issue a fresh pair
    await authRepo.revokeRefreshTokenById(storedToken.id, client);
    const { accessToken, refreshToken } = await issueSessionTokens(user, client);

    await client.query('COMMIT');
    return { user: toPublicUser(user), accessToken, refreshToken };
  } catch (err) {
    if (err instanceof AppError) {
      throw err;
    }
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

export async function logout(rawRefreshToken) {
  if (!rawRefreshToken) return;
  const tokenHash = hashToken(rawRefreshToken);
  await authRepo.revokeRefreshTokenByHash(tokenHash);
}

export async function getCurrentUser(userId) {
  const user = await authRepo.findUserById(userId);
  if (!user) {
    throw new AppError(404, 'User not found.', 'USER_NOT_FOUND');
  }
  return toPublicUser(user);
}
