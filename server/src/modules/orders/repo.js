import { query } from '../../config/db.js';

export async function getArtisanSettingsForUpdate(client) {
  const { rows } = await client.query(
    'SELECT * FROM artisan_settings WHERE id = 1 FOR UPDATE',
  );
  return rows[0] || null;
}

export async function countActiveMtoOrders(client) {
  const { rows } = await client.query(
    `SELECT COUNT(DISTINCT o.id)::int AS count
     FROM orders o
     JOIN order_items oi ON oi.order_id = o.id
     WHERE oi.fulfillment_type = 'MADE_TO_ORDER'
       AND o.status IN ('PAID', 'CRAFTING', 'PACKED')`,
  );
  return rows[0].count;
}

export async function findAddressForUser(addressId, userId, client) {
  const { rows } = await client.query(
    `SELECT id, recipient_name, phone, line1, line2, city, state, pincode
     FROM addresses
     WHERE id = $1 AND user_id = $2`,
    [addressId, userId],
  );
  return rows[0] || null;
}

export async function lockVariantsByIds(variantIds, client) {
  const { rows } = await client.query(
    `SELECT
       v.id,
       v.product_id,
       v.sku,
       v.color,
       v.size,
       v.price_paise,
       v.stock_qty,
       v.reserved_qty,
       p.title AS product_title,
       p.slug AS product_slug,
       p.fulfillment_type,
       p.is_active
     FROM product_variants v
     JOIN products p ON p.id = v.product_id
     WHERE v.id = ANY($1::uuid[])
     ORDER BY v.id ASC
     FOR UPDATE OF v`,
    [variantIds],
  );
  return rows;
}

export async function incrementReservedQty(variantId, qty, client) {
  await client.query(
    'UPDATE product_variants SET reserved_qty = reserved_qty + $1 WHERE id = $2',
    [qty, variantId],
  );
}

export async function decrementReservedQty(variantId, qty, client) {
  await client.query(
    'UPDATE product_variants SET reserved_qty = GREATEST(reserved_qty - $1, 0) WHERE id = $2',
    [qty, variantId],
  );
}

export async function consumeReservedStock(variantId, qty, releaseReservation, client) {
  if (releaseReservation) {
    await client.query(
      `UPDATE product_variants
       SET stock_qty = GREATEST(stock_qty - $1, 0),
           reserved_qty = GREATEST(reserved_qty - $1, 0)
       WHERE id = $2`,
      [qty, variantId],
    );
  } else {
    await client.query(
      `UPDATE product_variants
       SET stock_qty = GREATEST(stock_qty - $1, 0)
       WHERE id = $2`,
      [qty, variantId],
    );
  }
}

export async function createPendingOrder(
  {
    orderNumber,
    userId,
    subtotalPaise,
    shippingPaise,
    totalPaise,
    shippingAddress,
    razorpayOrderId,
  },
  client,
) {
  const { rows } = await client.query(
    `INSERT INTO orders (
       order_number,
       user_id,
       status,
       subtotal_paise,
       shipping_paise,
       total_paise,
       shipping_address,
       razorpay_order_id,
       expires_at
     )
     VALUES ($1, $2, 'PENDING_PAYMENT', $3, $4, $5, $6::jsonb, $7, NOW() + INTERVAL '15 minutes')
     RETURNING *`,
    [
      orderNumber,
      userId,
      subtotalPaise,
      shippingPaise,
      totalPaise,
      JSON.stringify(shippingAddress),
      razorpayOrderId,
    ],
  );
  return rows[0];
}

export async function insertOrderItems(orderId, items, client) {
  const created = [];
  for (const item of items) {
    const { rows } = await client.query(
      `INSERT INTO order_items (
         order_id,
         variant_id,
         product_title,
         variant_label,
         fulfillment_type,
         unit_price_paise,
         quantity,
         custom_note
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       RETURNING *`,
      [
        orderId,
        item.variant_id,
        item.product_title,
        item.variant_label,
        item.fulfillment_type,
        item.unit_price_paise,
        item.quantity,
        item.custom_note ?? null,
      ],
    );
    created.push(rows[0]);
  }
  return created;
}

export async function findOrderForUpdate({ orderId, razorpayOrderId }, client) {
  if (orderId) {
    const { rows } = await client.query('SELECT * FROM orders WHERE id = $1 FOR UPDATE', [orderId]);
    return rows[0] || null;
  }
  const { rows } = await client.query(
    'SELECT * FROM orders WHERE razorpay_order_id = $1 FOR UPDATE',
    [razorpayOrderId],
  );
  return rows[0] || null;
}

export async function getOrderItemsWithSlug(orderId, client) {
  const { rows } = await client.query(
    `SELECT
       oi.*,
       p.slug AS product_slug
     FROM order_items oi
     LEFT JOIN product_variants v ON v.id = oi.variant_id
     LEFT JOIN products p ON p.id = v.product_id
     WHERE oi.order_id = $1`,
    [orderId],
  );
  return rows;
}

export async function markOrderPaid(orderId, razorpayPaymentId, client) {
  const { rows } = await client.query(
    `UPDATE orders
     SET status = 'PAID',
         razorpay_payment_id = $1,
         updated_at = NOW()
     WHERE id = $2
     RETURNING *`,
    [razorpayPaymentId, orderId],
  );
  return rows[0];
}

export async function markOrderStatus(orderId, status, client) {
  const { rows } = await client.query(
    `UPDATE orders
     SET status = $1,
         updated_at = NOW()
     WHERE id = $2
     RETURNING *`,
    [status, orderId],
  );
  return rows[0];
}

export async function findUserSummary(userId, client) {
  const { rows } = await client.query(
    'SELECT id, name, email FROM users WHERE id = $1',
    [userId],
  );
  return rows[0] || null;
}

export async function listOrdersByUser(userId) {
  const { rows: orders } = await query(
    `SELECT *
     FROM orders
     WHERE user_id = $1
     ORDER BY created_at DESC`,
    [userId],
  );

  if (orders.length === 0) return [];

  const orderIds = orders.map((o) => o.id);
  const { rows: items } = await query(
    `SELECT * FROM order_items WHERE order_id = ANY($1::uuid[])`,
    [orderIds],
  );

  const byOrder = new Map();
  for (const item of items) {
    if (!byOrder.has(item.order_id)) byOrder.set(item.order_id, []);
    byOrder.get(item.order_id).push(item);
  }

  return orders.map((order) => ({
    ...order,
    items: byOrder.get(order.id) || [],
  }));
}

export async function findOrderDetailForUser(orderId, userId) {
  const { rows } = await query(
    'SELECT * FROM orders WHERE id = $1 AND user_id = $2',
    [orderId, userId],
  );
  const order = rows[0];
  if (!order) return null;

  const { rows: items } = await query(
    'SELECT * FROM order_items WHERE order_id = $1',
    [order.id],
  );

  return { ...order, items };
}

export async function lockExpiredPendingOrders(client, limit = 50) {
  const { rows } = await client.query(
    `SELECT id
     FROM orders
     WHERE status = 'PENDING_PAYMENT'
       AND expires_at IS NOT NULL
       AND expires_at <= NOW()
     ORDER BY expires_at ASC
     LIMIT $1
     FOR UPDATE SKIP LOCKED`,
    [limit],
  );
  return rows;
}
