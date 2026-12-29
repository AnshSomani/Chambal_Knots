import { pool } from '../../config/db.js';
import { AppError } from '../../middleware/errorHandler.js';
import * as cartRepo from './repo.js';

function formatCart(rows) {
  let subtotalPaise = 0;
  let itemCount = 0;

  const items = rows.map((row) => {
    const lineTotalPaise = row.price_paise * row.quantity;
    if (row.is_active) {
      subtotalPaise += lineTotalPaise;
      itemCount += row.quantity;
    }
    return {
      id: row.id,
      variant_id: row.variant_id,
      product_id: row.product_id,
      product_title: row.product_title,
      product_slug: row.product_slug,
      fulfillment_type: row.fulfillment_type,
      lead_time_days: row.lead_time_days,
      is_active: row.is_active,
      sku: row.sku,
      color: row.color,
      size: row.size,
      image: Array.isArray(row.images) && row.images.length > 0 ? row.images[0] : null,
      unit_price_paise: row.price_paise,
      quantity: row.quantity,
      line_total_paise: lineTotalPaise,
      available_qty: row.available_qty,
      custom_note: row.custom_note,
    };
  });

  return { items, item_count: itemCount, subtotal_paise: subtotalPaise };
}

export async function getCart(userId) {
  const rows = await cartRepo.getCartRows(userId);
  return formatCart(rows);
}

export async function addItem(userId, { variant_id, quantity, custom_note }) {
  const variant = await cartRepo.findVariantWithProduct(variant_id);
  if (!variant || !variant.is_active) {
    throw new AppError(404, 'Product variant not found or unavailable.', 'VARIANT_NOT_FOUND');
  }

  const existing = await cartRepo.findCartItem(userId, variant_id);
  const nextQuantity = (existing?.quantity || 0) + quantity;

  if (variant.fulfillment_type === 'READY_TO_SHIP') {
    const available = Math.max(0, variant.stock_qty - variant.reserved_qty);
    if (nextQuantity > available) {
      throw new AppError(
        409,
        `Only ${available} unit(s) currently available for ${variant.product_title} (${variant.color}, ${variant.size}).`,
        'INSUFFICIENT_STOCK',
        { available_qty: available },
      );
    }
  }

  await cartRepo.upsertCartItem({
    userId,
    variantId: variant_id,
    quantity: nextQuantity,
    customNote: custom_note,
  });

  return getCart(userId);
}

export async function updateItem(userId, variantId, fields) {
  const existing = await cartRepo.findCartItem(userId, variantId);
  if (!existing) {
    throw new AppError(404, 'Cart item not found.', 'CART_ITEM_NOT_FOUND');
  }

  if (fields.quantity !== undefined) {
    const variant = await cartRepo.findVariantWithProduct(variantId);
    if (!variant || !variant.is_active) {
      throw new AppError(404, 'Product variant is no longer available.', 'VARIANT_NOT_FOUND');
    }

    if (variant.fulfillment_type === 'READY_TO_SHIP') {
      const available = Math.max(0, variant.stock_qty - variant.reserved_qty);
      if (fields.quantity > available) {
        throw new AppError(
          409,
          `Only ${available} unit(s) currently available.`,
          'INSUFFICIENT_STOCK',
          { available_qty: available },
        );
      }
    }
  }

  await cartRepo.updateCartItem(userId, variantId, fields);
  return getCart(userId);
}

export async function removeItem(userId, variantId) {
  const removed = await cartRepo.deleteCartItem(userId, variantId);
  if (!removed) {
    throw new AppError(404, 'Cart item not found.', 'CART_ITEM_NOT_FOUND');
  }
  return getCart(userId);
}

export async function mergeCart(userId, guestItems) {
  if (!guestItems || guestItems.length === 0) {
    return { ...(await getCart(userId)), warnings: [] };
  }

  const aggregated = new Map();
  for (const item of guestItems) {
    const current = aggregated.get(item.variant_id);
    if (current) {
      current.quantity = Math.min(20, current.quantity + item.quantity);
      if (item.custom_note) current.custom_note = item.custom_note;
    } else {
      aggregated.set(item.variant_id, {
        variant_id: item.variant_id,
        quantity: item.quantity,
        custom_note: item.custom_note ?? null,
      });
    }
  }

  const warnings = [];
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    const variantIds = [...aggregated.keys()];
    const variants = await cartRepo.findVariantsWithProductByIds(variantIds, client);
    const variantMap = new Map(variants.map((v) => [v.id, v]));

    const existingRows = await cartRepo.getCartRows(userId, client);
    const existingMap = new Map(existingRows.map((r) => [r.variant_id, r]));

    for (const [variantId, guestItem] of aggregated.entries()) {
      const variant = variantMap.get(variantId);
      if (!variant || !variant.is_active) {
        warnings.push(`Skipped unavailable variant ${variantId}.`);
        continue;
      }

      const existing = existingMap.get(variantId);
      let targetQty = (existing?.quantity || 0) + guestItem.quantity;

      if (variant.fulfillment_type === 'READY_TO_SHIP') {
        const available = Math.max(0, variant.stock_qty - variant.reserved_qty);
        if (available === 0) {
          warnings.push(`"${variant.product_title}" (${variant.color}) is currently out of stock.`);
          continue;
        }
        if (targetQty > available) {
          warnings.push(`Adjusted "${variant.product_title}" (${variant.color}) quantity to ${available} available.`);
          targetQty = available;
        }
      } else {
        targetQty = Math.min(20, targetQty);
      }

      await cartRepo.upsertCartItem(
        {
          userId,
          variantId,
          quantity: targetQty,
          customNote: guestItem.custom_note ?? existing?.custom_note ?? null,
        },
        client,
      );
    }

    const updatedRows = await cartRepo.getCartRows(userId, client);
    await client.query('COMMIT');
    return { ...formatCart(updatedRows), warnings };
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}
