import { query } from '../../config/db.js';

const PUBLIC_USER_COLS = 'id, name, email, phone, role, created_at';

export async function findUserByEmail(email, client = null) {
  const executor = client || { query };
  const { rows } = await executor.query(
    `SELECT ${PUBLIC_USER_COLS}, password_hash FROM users WHERE email = $1`,
    [email],
  );
  return rows[0] || null;
}

export async function findUserById(userId, client = null) {
  const executor = client || { query };
  const { rows } = await executor.query(
    `SELECT ${PUBLIC_USER_COLS} FROM users WHERE id = $1`,
    [userId],
  );
  return rows[0] || null;
}

export async function createUser({ name, email, phone = null, passwordHash }, client = null) {
  const executor = client || { query };
  const { rows } = await executor.query(
    `INSERT INTO users (name, email, phone, password_hash, role)
     VALUES ($1, $2, $3, $4, 'CUSTOMER')
     RETURNING ${PUBLIC_USER_COLS}`,
    [name, email, phone, passwordHash],
  );
  return rows[0];
}

export async function insertRefreshToken({ userId, tokenHash, expiresAt }, client = null) {
  const executor = client || { query };
  const { rows } = await executor.query(
    `INSERT INTO refresh_tokens (user_id, token_hash, expires_at)
     VALUES ($1, $2, $3)
     RETURNING id, user_id, expires_at, revoked_at, created_at`,
    [userId, tokenHash, expiresAt],
  );
  return rows[0];
}

export async function findRefreshTokenForUpdate(tokenHash, client) {
  const { rows } = await client.query(
    `SELECT id, user_id, expires_at, revoked_at
     FROM refresh_tokens
     WHERE token_hash = $1
     FOR UPDATE`,
    [tokenHash],
  );
  return rows[0] || null;
}

export async function revokeRefreshTokenById(tokenId, client = null) {
  const executor = client || { query };
  await executor.query(
    `UPDATE refresh_tokens
     SET revoked_at = NOW()
     WHERE id = $1 AND revoked_at IS NULL`,
    [tokenId],
  );
}

export async function revokeRefreshTokenByHash(tokenHash, client = null) {
  const executor = client || { query };
  const { rowCount } = await executor.query(
    `UPDATE refresh_tokens
     SET revoked_at = NOW()
     WHERE token_hash = $1 AND revoked_at IS NULL`,
    [tokenHash],
  );
  return rowCount;
}

export async function revokeAllUserRefreshTokens(userId, client = null) {
  const executor = client || { query };
  await executor.query(
    `UPDATE refresh_tokens
     SET revoked_at = NOW()
     WHERE user_id = $1 AND revoked_at IS NULL`,
    [userId],
  );
}
