import { query } from '../../config/db.js';

const SORT_ALLOWLIST = {
  newest: 'p.created_at DESC, p.title ASC',
  price_asc: 'COALESCE(v.min_price_paise, p.base_price_paise) ASC, p.title ASC',
  price_desc: 'COALESCE(v.min_price_paise, p.base_price_paise) DESC, p.title ASC',
  title_asc: 'p.title ASC',
};

export async function listCategories() {
  const { rows } = await query(
    `SELECT id, name, slug, display_order
     FROM categories
     ORDER BY display_order ASC, name ASC`,
  );
  return rows;
}

export async function getStoreStatusData() {
  const { rows } = await query(
    `SELECT
       s.is_accepting_orders,
       s.pause_message,
       s.max_active_mto_orders,
       s.free_shipping_threshold_paise,
       s.flat_shipping_paise,
       (
         SELECT COUNT(DISTINCT o.id)::int
         FROM orders o
         JOIN order_items oi ON oi.order_id = o.id
         WHERE oi.fulfillment_type = 'MADE_TO_ORDER'
           AND o.status IN ('PAID', 'CRAFTING', 'PACKED')
       ) AS active_mto_orders
     FROM artisan_settings s
     WHERE s.id = 1`,
  );
  return rows[0] || null;
}

export async function listProducts(filters) {
  const params = [];
  const where = ['p.is_active = TRUE'];

  if (filters.category) {
    params.push(filters.category);
    where.push(`c.slug = $${params.length}`);
  }

  if (filters.fulfillment_type) {
    params.push(filters.fulfillment_type);
    where.push(`p.fulfillment_type = $${params.length}`);
  }

  if (filters.min_price !== undefined) {
    params.push(filters.min_price);
    where.push(`COALESCE(v.min_price_paise, p.base_price_paise) >= $${params.length}`);
  }

  if (filters.max_price !== undefined) {
    params.push(filters.max_price);
    where.push(`COALESCE(v.min_price_paise, p.base_price_paise) <= $${params.length}`);
  }

  if (filters.search) {
    params.push(`%${filters.search}%`);
    const idx = params.length;
    where.push(`(p.title ILIKE $${idx} OR p.description ILIKE $${idx})`);
  }

  const whereClause = where.join(' AND ');
  const orderBy = SORT_ALLOWLIST[filters.sort] || SORT_ALLOWLIST.newest;
  const offset = (filters.page - 1) * filters.limit;

  const variantAggCte = `
    LEFT JOIN (
      SELECT
        product_id,
        COUNT(*)::int AS variant_count,
        MIN(price_paise)::int AS min_price_paise,
        MAX(price_paise)::int AS max_price_paise,
        SUM(GREATEST(stock_qty - reserved_qty, 0))::int AS total_available_qty
      FROM product_variants
      GROUP BY product_id
    ) v ON v.product_id = p.id
  `;

  const countResult = await query(
    `SELECT COUNT(*)::int AS total
     FROM products p
     LEFT JOIN categories c ON c.id = p.category_id
     ${variantAggCte}
     WHERE ${whereClause}`,
    params,
  );
  const total = countResult.rows[0].total;

  const dataParams = [...params, filters.limit, offset];
  const limitIdx = dataParams.length - 1;
  const offsetIdx = dataParams.length;

  const { rows } = await query(
    `SELECT
       p.id,
       p.title,
       p.slug,
       p.description,
       p.fulfillment_type,
       p.lead_time_days,
       p.base_price_paise,
       p.images,
       p.created_at,
       c.id AS category_id,
       c.name AS category_name,
       c.slug AS category_slug,
       COALESCE(v.variant_count, 0)::int AS variant_count,
       COALESCE(v.min_price_paise, p.base_price_paise)::int AS min_price_paise,
       COALESCE(v.max_price_paise, p.base_price_paise)::int AS max_price_paise,
       CASE
         WHEN p.fulfillment_type = 'MADE_TO_ORDER' THEN NULL
         ELSE COALESCE(v.total_available_qty, 0)::int
       END AS available_qty,
       CASE
         WHEN p.fulfillment_type = 'MADE_TO_ORDER' THEN TRUE
         ELSE COALESCE(v.total_available_qty, 0) > 0
       END AS in_stock
     FROM products p
     LEFT JOIN categories c ON c.id = p.category_id
     ${variantAggCte}
     WHERE ${whereClause}
     ORDER BY ${orderBy}
     LIMIT $${limitIdx} OFFSET $${offsetIdx}`,
    dataParams,
  );

  return { rows, total };
}

export async function findProductBySlug(slug) {
  const { rows } = await query(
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
     WHERE p.slug = $1 AND p.is_active = TRUE`,
    [slug],
  );

  const product = rows[0];
  if (!product) return null;

  const { rows: variants } = await query(
    `SELECT
       id,
       product_id,
       sku,
       color,
       size,
       price_paise,
       stock_qty,
       reserved_qty,
       CASE
         WHEN $2 = 'MADE_TO_ORDER' THEN NULL
         ELSE GREATEST(stock_qty - reserved_qty, 0)::int
       END AS available_qty
     FROM product_variants
     WHERE product_id = $1
     ORDER BY price_paise ASC, color ASC, size ASC`,
    [product.id, product.fulfillment_type],
  );

  return {
    id: product.id,
    title: product.title,
    slug: product.slug,
    description: product.description,
    care_instructions: product.care_instructions,
    fulfillment_type: product.fulfillment_type,
    lead_time_days: product.lead_time_days,
    base_price_paise: product.base_price_paise,
    images: product.images,
    created_at: product.created_at,
    updated_at: product.updated_at,
    category: product.category_id
      ? { id: product.category_id, name: product.category_name, slug: product.category_slug }
      : null,
    variants,
  };
}
