import crypto from 'node:crypto';
import { pool } from '../../config/db.js';
import { env } from '../../config/env.js';
import { AppError } from '../../middleware/errorHandler.js';
import { invalidateProductCache, invalidateStoreStatusCache } from '../../utils/cache.js';
import { sendOrderPaidEmail } from '../../utils/email.js';
import { createRazorpayOrder, verifyPaymentSignature } from '../../utils/razorpay.js';
import * as cartRepo from '../cart/repo.js';
import * as ordersRepo from './repo.js';

const FINALIZED_OR_BEYOND = new Set(['PAID', 'CRAFTING', 'PACKED', 'SHIPPED', 'DELIVERED']);

function generateOrderNumber() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const suffix = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `CK-${y}${m}${d}-${suffix}`;
}

function aggregateItems(rawItems) {
  const map = new Map();
  for (const item of rawItems) {
    const existing = map.get(item.variant_id);
    if (existing) {
      existing.quantity = existing.quantity + item.quantity;
      if (item.custom_note) existing.custom_note = item.custom_note;
    } else {
      map.set(item.variant_id, {
        variant_id: item.variant_id,
        quantity: item.quantity,
        custom_note: item.custom_note ?? null,
      });
    }
  }
  return [...map.values()];
}

export async function checkout(
  userId,
  { address_id, items: rawItems },
  { createGatewayOrder = createRazorpayOrder } = {},
) {
  const items = aggregateItems(rawItems);
  const variantIds = items.map((i) => i.variant_id);
  const itemByVariantId = new Map(items.map((i) => [i.variant_id, i]));

  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    // 1. Lock artisan_settings to prevent concurrent MTO cap races & check store pause
    const settings = await ordersRepo.getArtisanSettingsForUpdate(client);
    if (!settings) {
      throw new AppError(503, 'Store settings are unavailable.', 'SETTINGS_MISSING');
    }
    if (!settings.is_accepting_orders) {
      throw new AppError(
        503,
        settings.pause_message || 'Chambal Knots is temporarily paused and not accepting new orders.',
        'STORE_PAUSED',
      );
    }

    // 2. Verify shipping address belongs to this user and snapshot it
    const address = await ordersRepo.findAddressForUser(address_id, userId, client);
    if (!address) {
      throw new AppError(404, 'Selected shipping address not found.', 'ADDRESS_NOT_FOUND');
    }
    const shippingSnapshot = {
      recipient_name: address.recipient_name,
      phone: address.phone,
      line1: address.line1,
      line2: address.line2,
      city: address.city,
      state: address.state,
      pincode: address.pincode,
    };

    // 3. Lock requested variants in deterministic ascending UUID order (deadlock-free)
    const lockedVariants = await ordersRepo.lockVariantsByIds(variantIds, client);
    if (lockedVariants.length !== variantIds.length) {
      throw new AppError(404, 'One or more requested product variants were not found.', 'VARIANT_NOT_FOUND');
    }

    const hasMto = lockedVariants.some((v) => v.fulfillment_type === 'MADE_TO_ORDER');
    if (hasMto) {
      const activeMtoCount = await ordersRepo.countActiveMtoOrders(client);
      if (activeMtoCount >= settings.max_active_mto_orders) {
        throw new AppError(
          409,
          'Our made-to-order crafting queue is full for this cycle. Next batch opens soon!',
          'MTO_CAPACITY_FULL',
          {
            active_mto_orders: activeMtoCount,
            max_active_mto_orders: settings.max_active_mto_orders,
          },
        );
      }
    }

    // 4. Verify stock, reserve READY_TO_SHIP quantities, and compute totals strictly from DB prices
    let subtotalPaise = 0;
    const orderItemsPayload = [];
    const affectedSlugs = [];

    for (const variant of lockedVariants) {
      if (!variant.is_active) {
        throw new AppError(
          409,
          `"${variant.product_title}" is no longer available.`,
          'PRODUCT_INACTIVE',
        );
      }

      const reqItem = itemByVariantId.get(variant.id);
      if (variant.fulfillment_type === 'READY_TO_SHIP') {
        const available = variant.stock_qty - variant.reserved_qty;
        if (available < reqItem.quantity) {
          throw new AppError(
            409,
            `Insufficient stock for "${variant.product_title}" (${variant.color}, ${variant.size}). Available: ${Math.max(0, available)}.`,
            'INSUFFICIENT_STOCK',
            { variant_id: variant.id, available_qty: Math.max(0, available) },
          );
        }
        await ordersRepo.incrementReservedQty(variant.id, reqItem.quantity, client);
        affectedSlugs.push(variant.product_slug);
      }

      subtotalPaise += variant.price_paise * reqItem.quantity;
      orderItemsPayload.push({
        variant_id: variant.id,
        product_title: variant.product_title,
        variant_label: `${variant.color} / ${variant.size}`,
        fulfillment_type: variant.fulfillment_type,
        unit_price_paise: variant.price_paise,
        quantity: reqItem.quantity,
        custom_note: reqItem.custom_note,
      });
    }

    const shippingPaise =
      subtotalPaise >= settings.free_shipping_threshold_paise ? 0 : settings.flat_shipping_paise;
    const totalPaise = subtotalPaise + shippingPaise;
    const orderNumber = generateOrderNumber();

    // 5. Create Razorpay order before committing so gateway errors roll back stock reservations
    const rzpOrder = await createGatewayOrder({
      amountPaise: totalPaise,
      receipt: orderNumber,
      notes: { user_id: userId, order_number: orderNumber },
    });

    // 6. Insert PENDING_PAYMENT order (15-min reservation) + order_items
    const order = await ordersRepo.createPendingOrder(
      {
        orderNumber,
        userId,
        subtotalPaise,
        shippingPaise,
        totalPaise,
        shippingAddress: shippingSnapshot,
        razorpayOrderId: rzpOrder.id,
      },
      client,
    );
    const createdItems = await ordersRepo.insertOrderItems(order.id, orderItemsPayload, client);

    await client.query('COMMIT');

    if (affectedSlugs.length > 0) {
      await invalidateProductCache(...affectedSlugs);
    }

    return {
      order: { ...order, items: createdItems },
      razorpay: {
        order_id: rzpOrder.id,
        amount_paise: totalPaise,
        currency: 'INR',
        key_id: env.RAZORPAY_KEY_ID || null,
      },
    };
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

/**
 * Releases reserved_qty for READY_TO_SHIP items on a locked order.
 * Shared by payment.failed webhook, admin cancellation, and the expired reservation sweeper.
 */
export async function releaseOrderReservation(orderId, client) {
  const orderItems = await ordersRepo.getOrderItemsWithSlug(orderId, client);
  const rtsItems = orderItems.filter((i) => i.fulfillment_type === 'READY_TO_SHIP' && i.variant_id);

  if (rtsItems.length === 0) return [];

  const variantIds = [...new Set(rtsItems.map((i) => i.variant_id))];
  await ordersRepo.lockVariantsByIds(variantIds, client);

  const affectedSlugs = [];
  for (const item of rtsItems) {
    await ordersRepo.decrementReservedQty(item.variant_id, item.quantity, client);
    if (item.product_slug) affectedSlugs.push(item.product_slug);
  }
  return affectedSlugs;
}

/**
 * Shared idempotent order payment finalizer used by both POST /api/orders/verify
 * and the Razorpay payment.captured webhook.
 * When `externalClient` is passed, caller manages BEGIN/COMMIT/ROLLBACK and post-commit effects.
 */
export async function finalizePaidOrder(
  { orderId, razorpayOrderId, razorpayPaymentId },
  externalClient = null,
) {
  const client = externalClient || (await pool.connect());
  const ownsTransaction = !externalClient;

  let result = null;
  let emailPayload = null;
  let affectedSlugs = [];

  try {
    if (ownsTransaction) await client.query('BEGIN');

    const order = await ordersRepo.findOrderForUpdate({ orderId, razorpayOrderId }, client);
    if (!order) {
      if (ownsTransaction) await client.query('ROLLBACK');
      throw new AppError(404, 'Order not found.', 'ORDER_NOT_FOUND');
    }

    if (FINALIZED_OR_BEYOND.has(order.status)) {
      if (ownsTransaction) await client.query('COMMIT');
      return { alreadyFinalized: true, order, affectedSlugs: [], emailPayload: null };
    }

    const hadActiveReservation = order.status === 'PENDING_PAYMENT';
    const orderItems = await ordersRepo.getOrderItemsWithSlug(order.id, client);
    const rtsItems = orderItems.filter((i) => i.fulfillment_type === 'READY_TO_SHIP' && i.variant_id);

    if (rtsItems.length > 0) {
      const variantIds = [...new Set(rtsItems.map((i) => i.variant_id))];
      await ordersRepo.lockVariantsByIds(variantIds, client);

      for (const item of rtsItems) {
        await ordersRepo.consumeReservedStock(
          item.variant_id,
          item.quantity,
          hadActiveReservation,
          client,
        );
        if (item.product_slug) affectedSlugs.push(item.product_slug);
      }
    }

    const updatedOrder = await ordersRepo.markOrderPaid(order.id, razorpayPaymentId, client);

    const orderedVariantIds = orderItems.map((i) => i.variant_id).filter(Boolean);
    await cartRepo.clearCartVariants(order.user_id, orderedVariantIds, client);

    const user = await ordersRepo.findUserSummary(order.user_id, client);
    if (user?.email) {
      emailPayload = {
        to: user.email,
        customerName: user.name,
        order: updatedOrder,
        items: orderItems,
      };
    }

    result = {
      alreadyFinalized: false,
      order: { ...updatedOrder, items: orderItems },
      affectedSlugs,
      emailPayload,
    };

    if (ownsTransaction) {
      await client.query('COMMIT');
      await runPostPaidEffects(result);
    }

    return result;
  } catch (err) {
    if (ownsTransaction) await client.query('ROLLBACK');
    throw err;
  } finally {
    if (ownsTransaction) client.release();
  }
}

export async function runPostPaidEffects({ alreadyFinalized, affectedSlugs = [], emailPayload }) {
  if (alreadyFinalized) return;
  await Promise.allSettled([
    invalidateProductCache(...affectedSlugs),
    invalidateStoreStatusCache(),
  ]);
  if (emailPayload) {
    sendOrderPaidEmail(emailPayload).catch((err) => {
      console.error('[orders] Non-blocking email error:', err.message);
    });
  }
}

export async function verifyPayment(userId, body) {
  const { order_id, razorpay_order_id, razorpay_payment_id, razorpay_signature } = body;

  const order = await ordersRepo.findOrderDetailForUser(order_id, userId);
  if (!order) {
    throw new AppError(404, 'Order not found.', 'ORDER_NOT_FOUND');
  }
  if (order.razorpay_order_id !== razorpay_order_id) {
    throw new AppError(400, 'Razorpay order ID mismatch.', 'ORDER_ID_MISMATCH');
  }

  const isValid = verifyPaymentSignature({
    razorpayOrderId: razorpay_order_id,
    razorpayPaymentId: razorpay_payment_id,
    signature: razorpay_signature,
  });
  if (!isValid) {
    throw new AppError(400, 'Invalid Razorpay payment signature.', 'INVALID_PAYMENT_SIGNATURE');
  }

  const finalized = await finalizePaidOrder({
    orderId: order.id,
    razorpayOrderId: razorpay_order_id,
    razorpayPaymentId: razorpay_payment_id,
  });

  return {
    already_finalized: finalized.alreadyFinalized,
    order: finalized.order,
  };
}

export async function failPendingOrderByRazorpayId(razorpayOrderId, client) {
  const order = await ordersRepo.findOrderForUpdate({ razorpayOrderId }, client);
  if (!order) return { found: false, affectedSlugs: [] };
  if (order.status !== 'PENDING_PAYMENT') {
    return { found: true, skipped: true, order, affectedSlugs: [] };
  }

  const affectedSlugs = await releaseOrderReservation(order.id, client);
  const updated = await ordersRepo.markOrderStatus(order.id, 'CANCELLED', client);
  return { found: true, skipped: false, order: updated, affectedSlugs };
}

export async function listMyOrders(userId) {
  return ordersRepo.listOrdersByUser(userId);
}

export async function getMyOrder(userId, orderId) {
  const order = await ordersRepo.findOrderDetailForUser(orderId, userId);
  if (!order) {
    throw new AppError(404, 'Order not found.', 'ORDER_NOT_FOUND');
  }
  return order;
}
