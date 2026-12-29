import { pool } from '../../config/db.js';
import { AppError } from '../../middleware/errorHandler.js';
import * as addressRepo from './repo.js';

export async function listAddresses(userId) {
  return addressRepo.listByUserId(userId);
}

export async function createAddress(userId, data) {
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    // Serialize default-address changes per user to avoid races
    await client.query('SELECT id FROM users WHERE id = $1 FOR UPDATE', [userId]);

    const existingCount = await addressRepo.countByUserId(userId, client);
    const shouldBeDefault = existingCount === 0 || Boolean(data.is_default);

    if (shouldBeDefault) {
      await addressRepo.clearDefaultForUser(userId, client);
    }

    const address = await addressRepo.createAddress(userId, data, shouldBeDefault, client);
    await client.query('COMMIT');
    return address;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

export async function deleteAddress(userId, addressId) {
  const client = await pool.connect();

  try {
    await client.query('BEGIN');
    await client.query('SELECT id FROM users WHERE id = $1 FOR UPDATE', [userId]);

    const deleted = await addressRepo.deleteByIdAndUser(addressId, userId, client);
    if (!deleted) {
      await client.query('ROLLBACK');
      throw new AppError(404, 'Address not found.', 'ADDRESS_NOT_FOUND');
    }

    let promotedDefaultId = null;
    if (deleted.is_default) {
      const promoted = await addressRepo.promoteOneDefaultForUser(userId, client);
      promotedDefaultId = promoted?.id || null;
    }

    await client.query('COMMIT');
    return { deletedId: deleted.id, promotedDefaultId };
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
