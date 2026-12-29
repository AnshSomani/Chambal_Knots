import { pool } from '../../config/db.js';
import { AppError } from '../../middleware/errorHandler.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { invalidateProductCache } from '../../utils/cache.js';
import { verifyWebhookSignature } from '../../utils/razorpay.js';
import {
  failPendingOrderByRazorpayId,
  finalizePaidOrder,
  runPostPaidEffects,
} from '../orders/service.js';

export const handleRazorpayWebhook = asyncHandler(async (req, res) => {
  const rawBody = req.body;
  if (!Buffer.isBuffer(rawBody)) {
    throw new AppError(400, 'Expected raw JSON buffer body for webhook verification.', 'INVALID_RAW_BODY');
  }

  const signature = req.get('x-razorpay-signature');
  const eventId = req.get('x-razorpay-event-id');

  if (!eventId) {
    throw new AppError(400, 'Missing x-razorpay-event-id header.', 'MISSING_EVENT_ID');
  }

  const isValid = verifyWebhookSignature(rawBody, signature);
  if (!isValid) {
    throw new AppError(400, 'Invalid Razorpay webhook signature.', 'INVALID_WEBHOOK_SIGNATURE');
  }

  let event;
  try {
    event = JSON.parse(rawBody.toString('utf8'));
  } catch {
    throw new AppError(400, 'Invalid JSON payload.', 'INVALID_JSON');
  }

  const eventType = event?.event || 'unknown';
  const paymentEntity = event?.payload?.payment?.entity || null;
  const razorpayOrderId = paymentEntity?.order_id || null;
  const razorpayPaymentId = paymentEntity?.id || null;

  const client = await pool.connect();
  let postPaidResult = null;
  let releasedSlugs = [];

  try {
    await client.query('BEGIN');

    // Deduplicate inside the same transaction so unexpected failures allow Razorpay retry
    const dedup = await client.query(
      `INSERT INTO webhook_events (event_id, event_type)
       VALUES ($1, $2)
       ON CONFLICT (event_id) DO NOTHING
       RETURNING event_id`,
      [eventId, eventType],
    );

    if (dedup.rowCount === 0) {
      await client.query('COMMIT');
      return res.status(200).json({ status: 'duplicate', event_id: eventId });
    }

    if (eventType === 'payment.captured' && razorpayOrderId && razorpayPaymentId) {
      postPaidResult = await finalizePaidOrder(
        { razorpayOrderId, razorpayPaymentId },
        client,
      );
    } else if (eventType === 'payment.failed' && razorpayOrderId) {
      const failed = await failPendingOrderByRazorpayId(razorpayOrderId, client);
      releasedSlugs = failed.affectedSlugs || [];
    }

    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }

  if (postPaidResult) {
    await runPostPaidEffects(postPaidResult);
  }
  if (releasedSlugs.length > 0) {
    await invalidateProductCache(...releasedSlugs);
  }

  return res.status(200).json({ status: 'processed', event_id: eventId, event_type: eventType });
});
