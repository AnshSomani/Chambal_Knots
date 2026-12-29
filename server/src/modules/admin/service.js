import { pool } from '../../config/db.js';
import { AppError } from '../../middleware/errorHandler.js';
import { invalidateProductCache, invalidateStoreStatusCache } from '../../utils/cache.js';
import { generateUploadSignature } from '../../utils/cloudinary.js';
import { sendOrderShippedEmail } from '../../utils/email.js';
import { releaseOrderReservation } from '../orders/service.js';
import * as adminRepo from './repo.js';

const ORDER_TRANSITIONS = {
  PENDING_PAYMENT: new Set(['CANCELLED']),
  PAID: new Set(['CRAFTING', 'PACKED', 'SHIPPED', 'CANCELLED', 'REFUNDED']),
  CRAFTING: new Set(['PACKED', 'SHIPPED', 'CANCELLED', 'REFUNDED']),
  PACKED: new Set(['SHIPPED', 'CANCELLED', 'REFUNDED']),
  SHIPPED: new Set(['DELIVERED', 'REFUNDED']),
  DELIVERED: new Set(['REFUNDED']),
  CANCELLED: new Set([]),
  EXPIRED: new Set([]),
  REFUNDED: new Set([]),
};

function slugify(text) {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}

export function signUpload({ folder }) {
  return generateUploadSignature({ folder });
}

export async function listProducts() {
  return adminRepo.listAllProductsWithVariants();
}

export async function createProduct(data) {
  const slug = data.slug || slugify(data.title);
  if (!slug) {
    throw new AppError(400, 'Could not derive a valid slug from title.', 'INVALID_SLUG');
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const product = await adminRepo.insertProduct(data, slug, client);
    const variants = [];
    for (const variantData of data.variants || []) {
      const createdVariant = await adminRepo.insertVariant(product.id, variantData, client);
      variants.push(createdVariant);
    }
    await client.query('COMMIT');

    await invalidateProductCache(product.slug);
    return { ...product, variants };
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

export async function updateProduct(productId, fields) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const existing = await adminRepo.findProductForUpdate(productId, client);
    if (!existing) {
      await client.query('ROLLBACK');
      throw new AppError(404, 'Product not found.', 'PRODUCT_NOT_FOUND');
    }

    const updated = await adminRepo.updateProduct(productId, fields, client);
    await client.query('COMMIT');

    await invalidateProductCache(existing.slug, updated.slug);
    return updated;
  } catch (err) {
    if (err instanceof AppError) throw err;
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

export async function deleteProduct(productId, { hard = false } = {}) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const existing = await adminRepo.findProductForUpdate(productId, client);
    if (!existing) {
      await client.query('ROLLBACK');
      throw new AppError(404, 'Product not found.', 'PRODUCT_NOT_FOUND');
    }

    if (hard) {
      const totalReserved = await adminRepo.sumReservedStockForProduct(productId, client);
      if (totalReserved > 0) {
        await client.query('ROLLBACK');
        throw new AppError(
          409,
          'Cannot permanently delete product while one or more variants have active reserved stock.',
          'PRODUCT_HAS_RESERVED_STOCK',
          { reserved_qty: totalReserved },
        );
      }

      const deleted = await adminRepo.hardDeleteProduct(productId, client);
      await client.query('COMMIT');
      await invalidateProductCache(deleted.slug);
      return { deleted: true, hard: true, id: deleted.id, slug: deleted.slug };
    }

    const updated = await adminRepo.softDeleteProduct(productId, client);
    await client.query('COMMIT');
    await invalidateProductCache(existing.slug);
    return { deleted: true, hard: false, product: updated };
  } catch (err) {
    if (err instanceof AppError) throw err;
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

export async function createVariant(productId, variantData) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const product = await adminRepo.findProductForUpdate(productId, client);
    if (!product) {
      await client.query('ROLLBACK');
      throw new AppError(404, 'Product not found.', 'PRODUCT_NOT_FOUND');
    }

    const variant = await adminRepo.insertVariant(productId, variantData, client);
    await client.query('COMMIT');
    await invalidateProductCache(product.slug);
    return variant;
  } catch (err) {
    if (err instanceof AppError) throw err;
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

export async function updateVariant(variantId, fields) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const existing = await adminRepo.findVariantWithProductForUpdate(variantId, client);
    if (!existing) {
      await client.query('ROLLBACK');
      throw new AppError(404, 'Variant not found.', 'VARIANT_NOT_FOUND');
    }

    // Strict stock protection: for READY_TO_SHIP, reject ANY stock_qty < reserved_qty (including 0)
    if (
      fields.stock_qty !== undefined &&
      existing.fulfillment_type === 'READY_TO_SHIP' &&
      fields.stock_qty < existing.reserved_qty
    ) {
      await client.query('ROLLBACK');
      throw new AppError(
        400,
        `Cannot set stock_qty (${fields.stock_qty}) below active reserved_qty (${existing.reserved_qty}) for READY_TO_SHIP product.`,
        'STOCK_BELOW_RESERVED',
        { reserved_qty: existing.reserved_qty, requested_stock_qty: fields.stock_qty },
      );
    }

    const updated = await adminRepo.updateVariant(variantId, fields, client);
    await client.query('COMMIT');
    await invalidateProductCache(existing.product_slug);
    return updated;
  } catch (err) {
    if (err instanceof AppError) throw err;
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

export async function deleteVariant(variantId) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const existing = await adminRepo.findVariantWithProductForUpdate(variantId, client);
    if (!existing) {
      await client.query('ROLLBACK');
      throw new AppError(404, 'Variant not found.', 'VARIANT_NOT_FOUND');
    }

    if (existing.reserved_qty > 0) {
      await client.query('ROLLBACK');
      throw new AppError(
        409,
        'Cannot delete variant with active reserved stock.',
        'VARIANT_HAS_RESERVED_STOCK',
        { reserved_qty: existing.reserved_qty },
      );
    }

    await adminRepo.deleteVariant(variantId, client);
    await client.query('COMMIT');
    await invalidateProductCache(existing.product_slug);
    return { deleted: true, id: variantId };
  } catch (err) {
    if (err instanceof AppError) throw err;
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

export async function listOrders(queryParams) {
  const { orders, total } = await adminRepo.listOrders(queryParams);
  return {
    orders,
    pagination: {
      page: queryParams.page,
      limit: queryParams.limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / queryParams.limit)),
    },
  };
}

export async function updateOrderStatus(orderId, { status, courier_name, tracking_number }) {
  if (status === 'SHIPPED' && (!courier_name || !tracking_number)) {
    throw new AppError(
      400,
      'courier_name and tracking_number are required when marking an order as SHIPPED.',
      'TRACKING_REQUIRED',
    );
  }

  const client = await pool.connect();
  let updatedOrder = null;
  let customerEmail = null;
  let customerName = null;
  let releasedSlugs = [];

  try {
    await client.query('BEGIN');
    const existing = await adminRepo.findOrderForStatusUpdate(orderId, client);
    if (!existing) {
      await client.query('ROLLBACK');
      throw new AppError(404, 'Order not found.', 'ORDER_NOT_FOUND');
    }

    const allowedNext = ORDER_TRANSITIONS[existing.status] || new Set();
    if (!allowedNext.has(status)) {
      await client.query('ROLLBACK');
      throw new AppError(
        409,
        `Cannot transition order from ${existing.status} to ${status}.`,
        'INVALID_ORDER_TRANSITION',
        { from: existing.status, to: status, allowed: [...allowedNext] },
      );
    }

    if (existing.status === 'PENDING_PAYMENT' && status === 'CANCELLED') {
      releasedSlugs = await releaseOrderReservation(orderId, client);
    }

    updatedOrder = await adminRepo.updateOrderStatus(
      orderId,
      { status, courier_name, tracking_number },
      client,
    );
    customerEmail = existing.customer_email;
    customerName = existing.customer_name;

    await client.query('COMMIT');
  } catch (err) {
    if (err instanceof AppError) throw err;
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }

  await invalidateStoreStatusCache();
  if (releasedSlugs.length > 0) {
    await invalidateProductCache(...releasedSlugs);
  }

  if (status === 'SHIPPED' && customerEmail) {
    sendOrderShippedEmail({
      to: customerEmail,
      customerName,
      order: updatedOrder,
    }).catch((err) => {
      console.error('[admin] Non-blocking shipped email error:', err.message);
    });
  }

  return updatedOrder;
}

export async function updateSettings(fields) {
  const updated = await adminRepo.updateArtisanSettings(fields);
  await invalidateStoreStatusCache();
  return updated;
}
