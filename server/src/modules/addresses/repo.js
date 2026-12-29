import { query } from '../../config/db.js';

const ADDRESS_COLS = 'id, user_id, recipient_name, phone, line1, line2, city, state, pincode, is_default';

export async function listByUserId(userId) {
  const { rows } = await query(
    `SELECT ${ADDRESS_COLS}
     FROM addresses
     WHERE user_id = $1
     ORDER BY is_default DESC, recipient_name ASC`,
    [userId],
  );
  return rows;
}

export async function countByUserId(userId, client) {
  const { rows } = await client.query(
    'SELECT COUNT(*)::int AS count FROM addresses WHERE user_id = $1',
    [userId],
  );
  return rows[0].count;
}

export async function clearDefaultForUser(userId, client) {
  await client.query(
    `UPDATE addresses
     SET is_default = FALSE
     WHERE user_id = $1 AND is_default = TRUE`,
    [userId],
  );
}

export async function createAddress(userId, data, isDefault, client) {
  const { rows } = await client.query(
    `INSERT INTO addresses (
       user_id, recipient_name, phone, line1, line2, city, state, pincode, is_default
     )
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
     RETURNING ${ADDRESS_COLS}`,
    [
      userId,
      data.recipient_name,
      data.phone,
      data.line1,
      data.line2 ?? null,
      data.city,
      data.state,
      data.pincode,
      isDefault,
    ],
  );
  return rows[0];
}

export async function deleteByIdAndUser(addressId, userId, client) {
  const { rows } = await client.query(
    `DELETE FROM addresses
     WHERE id = $1 AND user_id = $2
     RETURNING id, is_default`,
    [addressId, userId],
  );
  return rows[0] || null;
}

export async function promoteOneDefaultForUser(userId, client) {
  const { rows } = await client.query(
    `UPDATE addresses
     SET is_default = TRUE
     WHERE id = (
       SELECT id FROM addresses
       WHERE user_id = $1
       ORDER BY recipient_name ASC, id ASC
       LIMIT 1
     )
     RETURNING id`,
    [userId],
  );
  return rows[0] || null;
}
