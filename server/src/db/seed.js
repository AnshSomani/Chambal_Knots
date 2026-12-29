import bcrypt from 'bcryptjs';
import { isProd } from '../config/env.js';
import { pool, closeDb } from '../config/db.js';

const CATEGORIES = [
  { name: 'Bags & Totes', slug: 'bags-totes', display_order: 1 },
  { name: 'Home Decor', slug: 'home-decor', display_order: 2 },
  { name: 'Wearables & Accessories', slug: 'wearables-accessories', display_order: 3 },
  { name: 'Amigurumi & Gifts', slug: 'amigurumi-gifts', display_order: 4 },
  { name: 'Table & Kitchen', slug: 'table-kitchen', display_order: 5 },
];

const PRODUCTS = [
  {
    categorySlug: 'bags-totes',
    title: 'Terracotta Market Tote',
    slug: 'terracotta-market-tote',
    description:
      'Hand-crocheted in Kota using tightly spun 100% combed cotton cord. Reinforced flat straps comfortably carry books, produce, or everyday essentials without stretching out of shape.',
    care_instructions: 'Gentle hand wash in cold water with mild soap. Reshape and dry flat in shade.',
    fulfillment_type: 'READY_TO_SHIP',
    lead_time_days: 2,
    base_price_paise: 129900,
    images: [],
    variants: [
      { sku: 'CK-TOTE-TERR-STD', color: 'Terracotta Clay', size: 'Standard', price_paise: 129900, stock_qty: 4 },
      { sku: 'CK-TOTE-LINN-STD', color: 'Natural Linen', size: 'Standard', price_paise: 129900, stock_qty: 3 },
    ],
  },
  {
    categorySlug: 'table-kitchen',
    title: 'Chambal Wave Coaster Set (Pack of 4)',
    slug: 'chambal-wave-coaster-set',
    description:
      'A set of four thick, absorbent cotton coasters featuring a scalloped wave border inspired by the Chambal riverfront. Heat-resistant and ideal for morning chai or evening coffee.',
    care_instructions: 'Hand wash or delicate cold machine cycle in a laundry bag. Lay flat to dry.',
    fulfillment_type: 'READY_TO_SHIP',
    lead_time_days: 2,
    base_price_paise: 49900,
    images: [],
    variants: [
      { sku: 'CK-COAST-SAGE-4PK', color: 'Sage & Cream', size: 'Pack of 4', price_paise: 49900, stock_qty: 8 },
      { sku: 'CK-COAST-INDG-4PK', color: 'Indigo & Ecru', size: 'Pack of 4', price_paise: 49900, stock_qty: 6 },
    ],
  },
  {
    categorySlug: 'bags-totes',
    title: 'Heritage Granny Square Sling',
    slug: 'heritage-granny-square-sling',
    description:
      'One-of-one crossbody sling stitched from warm Rajasthani marigold, rust, and cream granny squares with a braided strap and wooden button closure. Once sold, this exact colourway will not be restocked.',
    care_instructions: 'Spot clean with a damp cloth or gently hand wash cold. Do not wring.',
    fulfillment_type: 'READY_TO_SHIP',
    lead_time_days: 2,
    base_price_paise: 149900,
    images: [],
    variants: [
      { sku: 'CK-SLING-MARIG-1OF1', color: 'Marigold & Rust', size: 'One Size', price_paise: 149900, stock_qty: 1 },
    ],
  },
  {
    categorySlug: 'home-decor',
    title: 'Rajasthani Motif Cushion Cover',
    slug: 'rajasthani-motif-cushion-cover',
    description:
      'Textured bobble-and-lattice crochet front panel paired with a breathable handloom cotton envelope back. Crafted to order in Kota to match your living room palette.',
    care_instructions: 'Remove inner insert. Hand wash cold inside out and dry flat away from direct sunlight.',
    fulfillment_type: 'MADE_TO_ORDER',
    lead_time_days: 7,
    base_price_paise: 119900,
    images: [],
    variants: [
      { sku: 'CK-CUSH-ECRU-16', color: 'Warm Ecru', size: '16x16 in', price_paise: 119900, stock_qty: 0 },
      { sku: 'CK-CUSH-CLAY-18', color: 'Burnt Clay', size: '18x18 in', price_paise: 139900, stock_qty: 0 },
    ],
  },
  {
    categorySlug: 'wearables-accessories',
    title: 'Hand-Knotted Cotton Cardigan',
    slug: 'hand-knotted-cotton-cardigan',
    description:
      'Breathable open-stitch cotton cardigan designed for crisp Rajasthan mornings and layered evening wear. Features wooden coconut buttons and a relaxed boxy silhouette. Add sleeve/length preferences in the custom note.',
    care_instructions: 'Hand wash cold with gentle detergent. Roll in a towel to remove water and dry flat.',
    fulfillment_type: 'MADE_TO_ORDER',
    lead_time_days: 14,
    base_price_paise: 329900,
    images: [],
    variants: [
      { sku: 'CK-CARD-SAGE-SM', color: 'Dusty Sage', size: 'S/M', price_paise: 329900, stock_qty: 0 },
      { sku: 'CK-CARD-SAGE-ML', color: 'Dusty Sage', size: 'M/L', price_paise: 349900, stock_qty: 0 },
      { sku: 'CK-CARD-LINN-LXL', color: 'Unbleached Linen', size: 'L/XL', price_paise: 369900, stock_qty: 0 },
    ],
  },
  {
    categorySlug: 'amigurumi-gifts',
    title: 'Marigold Bouquet & Brass Pot',
    slug: 'marigold-bouquet-brass-pot',
    description:
      'Everlasting hand-crocheted genda (marigold) stems nestled in a miniature hammered pot. A thoughtful housewarming or festive keepsake that never wilts.',
    care_instructions: 'Dust gently with a soft dry brush or cool hairdryer on low.',
    fulfillment_type: 'MADE_TO_ORDER',
    lead_time_days: 5,
    base_price_paise: 89900,
    images: [],
    variants: [
      { sku: 'CK-MARIG-SAFF-MINI', color: 'Saffron & Gold', size: 'Mini (3 stems)', price_paise: 89900, stock_qty: 0 },
      { sku: 'CK-MARIG-SAFF-CLSC', color: 'Saffron & Gold', size: 'Classic (5 stems)', price_paise: 129900, stock_qty: 0 },
    ],
  },
];

async function seed() {
  const adminEmail = (process.env.SEED_ADMIN_EMAIL || 'artisan@chambalknots.in').trim().toLowerCase();
  const adminPassword = process.env.SEED_ADMIN_PASSWORD || (isProd ? '' : 'ChambalAdmin@123');

  if (!adminPassword) {
    throw new Error('SEED_ADMIN_PASSWORD must be set when running seed.js in production.');
  }

  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    // 1. Seed ADMIN artisan account (idempotent)
    const passwordHash = await bcrypt.hash(adminPassword, 12);
    const adminInsert = await client.query(
      `INSERT INTO users (name, email, phone, password_hash, role)
       VALUES ($1, $2, $3, $4, 'ADMIN')
       ON CONFLICT (email) DO NOTHING
       RETURNING id`,
      ['Chambal Knots Artisan', adminEmail, '+919829000000', passwordHash],
    );
    if (adminInsert.rowCount > 0) {
      console.log(`[seed] Created ADMIN account: ${adminEmail}`);
      if (!process.env.SEED_ADMIN_PASSWORD && !isProd) {
        console.log('[seed] Dev password used: ChambalAdmin@123 (override with SEED_ADMIN_PASSWORD)');
      }
    } else {
      console.log(`[seed] ADMIN account already exists: ${adminEmail}`);
    }

    // 2. Seed 5 crochet categories (idempotent)
    for (const cat of CATEGORIES) {
      await client.query(
        `INSERT INTO categories (name, slug, display_order)
         VALUES ($1, $2, $3)
         ON CONFLICT (slug) DO NOTHING`,
        [cat.name, cat.slug, cat.display_order],
      );
    }
    const { rows: categoryRows } = await client.query('SELECT id, slug FROM categories');
    const categoryIdBySlug = new Map(categoryRows.map((row) => [row.slug, row.id]));

    // 3. Seed singleton artisan_settings row (idempotent)
    await client.query(
      `INSERT INTO artisan_settings (
         id,
         is_accepting_orders,
         pause_message,
         max_active_mto_orders,
         free_shipping_threshold_paise,
         flat_shipping_paise
       )
       VALUES (1, $1, $2, $3, $4, $5)
       ON CONFLICT (id) DO NOTHING`,
      [true, null, 10, 149900, 7900],
    );

    // 4. Seed 6 Chambal Knots products & their variants (idempotent)
    let insertedProducts = 0;
    let insertedVariants = 0;

    for (const product of PRODUCTS) {
      const categoryId = categoryIdBySlug.get(product.categorySlug) ?? null;

      const productInsert = await client.query(
        `INSERT INTO products (
           category_id,
           title,
           slug,
           description,
           care_instructions,
           fulfillment_type,
           lead_time_days,
           base_price_paise,
           images,
           is_active
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9::jsonb, TRUE)
         ON CONFLICT (slug) DO NOTHING
         RETURNING id`,
        [
          categoryId,
          product.title,
          product.slug,
          product.description,
          product.care_instructions,
          product.fulfillment_type,
          product.lead_time_days,
          product.base_price_paise,
          JSON.stringify(product.images),
        ],
      );

      let productId;
      if (productInsert.rowCount > 0) {
        productId = productInsert.rows[0].id;
        insertedProducts += 1;
      } else {
        const existing = await client.query('SELECT id FROM products WHERE slug = $1', [product.slug]);
        productId = existing.rows[0].id;
      }

      for (const variant of product.variants) {
        const variantInsert = await client.query(
          `INSERT INTO product_variants (
             product_id,
             sku,
             color,
             size,
             price_paise,
             stock_qty,
             reserved_qty
           )
           VALUES ($1, $2, $3, $4, $5, $6, 0)
           ON CONFLICT (sku) DO NOTHING`,
          [productId, variant.sku, variant.color, variant.size, variant.price_paise, variant.stock_qty],
        );
        insertedVariants += variantInsert.rowCount;
      }
    }

    await client.query('COMMIT');
    console.log(
      `[seed] Done. Inserted ${insertedProducts} product(s) and ${insertedVariants} variant(s).`,
    );
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
    await closeDb();
  }
}

seed().catch((err) => {
  console.error('[seed] Fatal error:', err.message);
  process.exit(1);
});
