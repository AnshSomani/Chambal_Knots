import { query } from '../../config/db.js';

export async function listAllProductsWithVariants() {
  const { rows: products } = await query(
    `SELECT
       p.id,
       p.category_id,
       p.title,
       p.slug,
       p.description,
       p.care_instructions,
       p.fulfillment_type,
       p.lead_time_days,
       p.base_price_paise,
       p.images,
       p.is_active,
       p.created_at,
       p.updated_at,
       c.name AS category_name,
       c.slug AS category_slug
     FROM products p
     LEFT JOIN categories c ON c.id = p.category_id
     ORDER BY p.created_at DESC`,
  );

  if (products.length === 0) return [];

  const productIds = products.map((p) => p.id);
  const { rows: variants } = await query(
    `SELECT id, product_id, sku, color, size, price_paise, stock_qty, reserved_qty
     FROM product_variants
     WHERE product_id = ANY($1::uuid[])
     ORDER BY price_paise ASC, color ASC, size ASC`,
    [productIds],
  );

  const variantsByProduct = new Map();
  for (const v of variants) {
    if (!variantsByProduct.has(v.product_id)) variantsByProduct.set(v.product_id, []);
    variantsByProduct.get(v.product_id).push(v);
  }

  return products.map((p) => ({
    id: p.id,
    category_id: p.category_id,
    title: p.title,
    slug: p.slug,
    description: p.description,
    care_instructions: p.care_instructions,
    fulfillment_type: p.fulfillment_type,
    lead_time_days: p.lead_time_days,
    base_price_paise: p.base_price_paise,
    images: p.images,
    is_active: p.is_active,
    created_at: p.created_at,
    updated_at: p.updated_at,
    category: p.category_id ? { id: p.category_id, name: p.category_name, slug: p.category_slug } : null,
    variants: variantsByProduct.get(p.id) || [],
  }));
}

export async function insertProduct(data, slug, client) {
  const { rows } = await client.query(
    `INSERT INTO products (
       category_id, title, slug, description, care_instructions,
       fulfillment_type, lead_time_days, base_price_paise, images, is_active
     )
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9::jsonb, $10)
     RETURNING *`,
    [
      data.category_id ?? null,
      data.title,
      slug,
      data.description,
      data.care_instructions ?? null,
      data.fulfillment_type,
      data.lead_time_days,
      data.base_price_paise,
      JSON.stringify(data.images ?? []),
      data.is_active ?? true,
    ],
  );
  return rows[0];
}

export async function insertVariant(productId, variant, client) {
  const { rows } = await client.query(
    `INSERT INTO product_variants (product_id, sku, color, size, price_paise, stock_qty, reserved_qty)
     VALUES ($1, $2, $3, $4, $5, $6, 0)
     RETURNING *`,
    [productId, variant.sku, variant.color, variant.size, variant.price_paise, variant.stock_qty],
  );
  return rows[0];
}

export async function findProductForUpdate(productId, client) {
  const { rows } = await client.query(
    'SELECT * FROM products WHERE id = $1 FOR UPDATE',
    [productId],
  );
  return rows[0] || null;
}

export async function updateProduct(productId, fields, client) {
  const allowed = [
    'category_id',
    'title',
    'slug',
    'description',
    'care_instructions',
    'fulfillment_type',
    'lead_time_days',
    'base_price_paise',
    'images',
    'is_active',
  ];

  const setClauses = [];
  const params = [];

  for (const key of allowed) {
    if (Object.prototype.hasOwnProperty.call(fields, key) && fields[key] !== undefined) {
      params.push(key === 'images' ? JSON.stringify(fields[key]) : fields[key]);
      setClauses.push(key === 'images' ? `${key} = $${params.length}::jsonb` : `${key} = $${params.length}`);
    }
  }

  params.push(productId);
  const { rows } = await client.query(
    `UPDATE products
     SET ${setClauses.join(', ')}, updated_at = NOW()
     WHERE id = $${params.length}
     RETURNING *`,
    params,
  );
  return rows[0] || null;
}

export async function softDeleteProduct(productId, client) {
  const { rows } = await client.query(
    `UPDATE products
     SET is_active = FALSE, updated_at = NOW()
     WHERE id = $1
     RETURNING *`,
    [productId],
  );
  return rows[0] || null;
}

export async function sumReservedStockForProduct(productId, client) {
  const { rows } = await client.query(
    `SELECT COALESCE(SUM(reserved_qty), 0)::int AS total_reserved
     FROM product_variants
     WHERE product_id = $1`,
    [productId],
  );
  return rows[0].total_reserved;
}

export async function hardDeleteProduct(productId, client) {
  const { rows } = await client.query(
    'DELETE FROM products WHERE id = $1 RETURNING id, slug',
    [productId],
  );
  return rows[0] || null;
}

export async function findVariantWithProductForUpdate(variantId, client) {
  const { rows } = await client.query(
    `SELECT
       v.*,
       p.slug AS product_slug,
       p.fulfillment_type
     FROM product_variants v
     JOIN products p ON p.id = v.product_id
     WHERE v.id = $1
     FOR UPDATE OF v`,
    [variantId],
  );
  return rows[0] || null;
}

export async function updateVariant(variantId, fields, client) {
  const allowed = ['sku', 'color', 'size', 'price_paise', 'stock_qty'];
  const setClauses = [];
  const params = [];

  for (const key of allowed) {
    if (Object.prototype.hasOwnProperty.call(fields, key) && fields[key] !== undefined) {
      params.push(fields[key]);
      setClauses.push(`${key} = $${params.length}`);
    }
  }

  params.push(variantId);
  const { rows } = await client.query(
    `UPDATE product_variants
     SET ${setClauses.join(', ')}
     WHERE id = $${params.length}
     RETURNING *`,
    params,
  );
  return rows[0] || null;
}

export async function deleteVariant(variantId, client) {
  const { rows } = await client.query(
    'DELETE FROM product_variants WHERE id = $1 RETURNING id',
    [variantId],
  );
  return rows[0] || null;
}

export async function listOrders({ status, page = 1, limit = 25 }) {
  const params = [];
  const where = [];
  if (status) {
    params.push(status);
    where.push(`o.status = $${params.length}`);
  }
  const whereClause = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';
  const offset = (page - 1) * limit;

  const countResult = await query(
    `SELECT COUNT(*)::int AS total FROM orders o ${whereClause}`,
    params,
  );
  const total = countResult.rows[0].total;

  const dataParams = [...params, limit, offset];
  const { rows: orders } = await query(
    `SELECT
       o.*,
       u.name AS customer_name,
       u.email AS customer_email
     FROM orders o
     JOIN users u ON u.id = o.user_id
     ${whereClause}
     ORDER BY
       CASE WHEN o.status IN ('PAID', 'CRAFTING', 'PACKED') THEN 0 ELSE 1 END ASC,
       o.created_at ASC
     LIMIT $${dataParams.length - 1} OFFSET $${dataParams.length}`,
    dataParams,
  );

  if (orders.length === 0) return { orders: [], total };

  const orderIds = orders.map((o) => o.id);
  const { rows: items } = await query(
    'SELECT * FROM order_items WHERE order_id = ANY($1::uuid[])',
    [orderIds],
  );

  const byOrder = new Map();
  for (const item of items) {
    if (!byOrder.has(item.order_id)) byOrder.set(item.order_id, []);
    byOrder.get(item.order_id).push(item);
  }

  return {
    orders: orders.map((o) => ({
      ...o,
      items: byOrder.get(o.id) || [],
    })),
    total,
  };
}

export async function findOrderForStatusUpdate(orderId, client) {
  const { rows } = await client.query(
    `SELECT o.*, u.name AS customer_name, u.email AS customer_email
     FROM orders o
     JOIN users u ON u.id = o.user_id
     WHERE o.id = $1
     FOR UPDATE OF o`,
    [orderId],
  );
  return rows[0] || null;
}

export async function updateOrderStatus(orderId, { status, courier_name, tracking_number }, client) {
  const setClauses = ['status = $1', 'updated_at = NOW()'];
  const params = [status];

  if (courier_name !== undefined) {
    params.push(courier_name);
    setClauses.push(`courier_name = $${params.length}`);
  }
  if (tracking_number !== undefined) {
    params.push(tracking_number);
    setClauses.push(`tracking_number = $${params.length}`);
  }

  params.push(orderId);
  const { rows } = await client.query(
    `UPDATE orders
     SET ${setClauses.join(', ')}
     WHERE id = $${params.length}
     RETURNING *`,
    params,
  );
  return rows[0];
}

export async function updateArtisanSettings(fields) {
  const allowed = [
    'is_accepting_orders',
    'pause_message',
    'max_active_mto_orders',
    'free_shipping_threshold_paise',
    'flat_shipping_paise',
  ];
  const setClauses = [];
  const params = [];

  for (const key of allowed) {
    if (Object.prototype.hasOwnProperty.call(fields, key) && fields[key] !== undefined) {
      params.push(fields[key]);
      setClauses.push(`${key} = $${params.length}`);
    }
  }

  const { rows } = await query(
    `UPDATE artisan_settings
     SET ${setClauses.join(', ')}
     WHERE id = 1
     RETURNING *`,
    params,
  );
  return rows[0];
}
