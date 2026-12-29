import { query } from '../../config/db.js';

export async function getCartRows(userId, client = null) {
  const executor = client || { query };
  const { rows } = await executor.query(
    `SELECT
       ci.id,
       ci.variant_id,
       ci.quantity,
       ci.custom_note,
       v.sku,
       v.color,
       v.size,
       v.price_paise,
       v.stock_qty,
       v.reserved_qty,
       p.id AS product_id,
       p.title AS product_title,
       p.slug AS product_slug,
       p.fulfillment_type,
       p.lead_time_days,
       p.images,
       p.is_active,
       CASE
         WHEN p.fulfillment_type = 'MADE_TO_ORDER' THEN NULL
         ELSE GREATEST(v.stock_qty - v.reserved_qty, 0)::int
       END AS available_qty
     FROM cart_items ci
     JOIN product_variants v ON v.id = ci.variant_id
     JOIN products p ON p.id = v.product_id
     WHERE ci.user_id = $1
     ORDER BY p.title ASC, v.color ASC, v.size ASC`,
    [userId],
  );
  return rows;
}

export async function findVariantWithProduct(variantId, client = null) {
  const executor = client || { query };
  const { rows } = await executor.query(
    `SELECT
       v.id,
       v.sku,
       v.color,
       v.size,
       v.price_paise,
       v.stock_qty,
       v.reserved_qty,
       p.id AS product_id,
       p.title AS product_title,
       p.slug AS product_slug,
       p.fulfillment_type,
       p.is_active
     FROM product_variants v
     JOIN products p ON p.id = v.product_id
     WHERE v.id = $1`,
    [variantId],
  );
  return rows[0] || null;
}

export async function findVariantsWithProductByIds(variantIds, client) {
  if (variantIds.length === 0) return [];
  const { rows } = await client.query(
    `SELECT
       v.id,
       v.sku,
       v.color,
       v.size,
       v.price_paise,
       v.stock_qty,
       v.reserved_qty,
       p.id AS product_id,
       p.title AS product_title,
       p.slug AS product_slug,
       p.fulfillment_type,
       p.is_active
     FROM product_variants v
     JOIN products p ON p.id = v.product_id
     WHERE v.id = ANY($1::uuid[])`,
    [variantIds],
  );
  return rows;
}

export async function findCartItem(userId, variantId, client = null) {
  const executor = client || { query };
  const { rows } = await executor.query(
    'SELECT id, variant_id, quantity, custom_note FROM cart_items WHERE user_id = $1 AND variant_id = $2',
    [userId, variantId],
  );
  return rows[0] || null;
}

export async function upsertCartItem({ userId, variantId, quantity, customNote }, client = null) {
  const executor = client || { query };
  const { rows } = await executor.query(
    `INSERT INTO cart_items (user_id, variant_id, quantity, custom_note)
     VALUES ($1, $2, $3, $4)
     ON CONFLICT (user_id, variant_id)
     DO UPDATE SET
       quantity = EXCLUDED.quantity,
       custom_note = COALESCE(EXCLUDED.custom_note, cart_items.custom_note)
     RETURNING id, user_id, variant_id, quantity, custom_note`,
    [userId, variantId, quantity, customNote ?? null],
  );
  return rows[0];
}

export async function updateCartItem(userId, variantId, fields) {
  const setClauses = [];
  const params = [];

  if (fields.quantity !== undefined) {
    params.push(fields.quantity);
    setClauses.push(`quantity = $${params.length}`);
  }
  if (fields.custom_note !== undefined) {
    params.push(fields.custom_note);
    setClauses.push(`custom_note = $${params.length}`);
  }

  params.push(userId, variantId);
  const { rows } = await query(
    `UPDATE cart_items
     SET ${setClauses.join(', ')}
     WHERE user_id = $${params.length - 1} AND variant_id = $${params.length}
     RETURNING id, user_id, variant_id, quantity, custom_note`,
    params,
  );
  return rows[0] || null;
}

export async function deleteCartItem(userId, variantId) {
  const { rowCount } = await query(
    'DELETE FROM cart_items WHERE user_id = $1 AND variant_id = $2',
    [userId, variantId],
  );
  return rowCount > 0;
}

export async function clearCartVariants(userId, variantIds, client) {
  if (!variantIds || variantIds.length === 0) return;
  await client.query(
    'DELETE FROM cart_items WHERE user_id = $1 AND variant_id = ANY($2::uuid[])',
    [userId, variantIds],
  );
}
