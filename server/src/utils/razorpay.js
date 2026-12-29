import crypto from 'node:crypto';
import Razorpay from 'razorpay';
import { env } from '../config/env.js';
import { AppError } from '../middleware/errorHandler.js';

let razorpayClient = null;

function isConfigured() {
  return Boolean(
    env.RAZORPAY_KEY_ID &&
      env.RAZORPAY_KEY_SECRET &&
      !env.RAZORPAY_KEY_ID.includes('placeholder') &&
      !env.RAZORPAY_KEY_SECRET.includes('placeholder'),
  );
}

function getRazorpayClient() {
  if (!isConfigured()) {
    throw new AppError(
      503,
      'Razorpay payment gateway is not configured on this server.',
      'PAYMENT_SERVICE_UNCONFIGURED',
    );
  }
  if (!razorpayClient) {
    razorpayClient = new Razorpay({
      key_id: env.RAZORPAY_KEY_ID,
      key_secret: env.RAZORPAY_KEY_SECRET,
    });
  }
  return razorpayClient;
}

function timingSafeHexEqual(expectedHex, receivedHex) {
  if (typeof expectedHex !== 'string' || typeof receivedHex !== 'string') return false;
  const expected = Buffer.from(expectedHex, 'utf8');
  const received = Buffer.from(receivedHex, 'utf8');
  if (expected.length !== received.length) return false;
  return crypto.timingSafeEqual(expected, received);
}

export async function createRazorpayOrder({ amountPaise, receipt, notes = {} }) {
  const client = getRazorpayClient();
  return client.orders.create({
    amount: amountPaise,
    currency: 'INR',
    receipt,
    notes,
  });
}

export function verifyPaymentSignature({ razorpayOrderId, razorpayPaymentId, signature }) {
  if (!env.RAZORPAY_KEY_SECRET) {
    throw new AppError(
      503,
      'Razorpay key secret is not configured.',
      'PAYMENT_SERVICE_UNCONFIGURED',
    );
  }
  const payload = `${razorpayOrderId}|${razorpayPaymentId}`;
  const expected = crypto
    .createHmac('sha256', env.RAZORPAY_KEY_SECRET)
    .update(payload)
    .digest('hex');

  return timingSafeHexEqual(expected, signature);
}

export function verifyWebhookSignature(rawBodyBuffer, signature) {
  if (!env.RAZORPAY_WEBHOOK_SECRET) {
    throw new AppError(
      503,
      'Razorpay webhook secret is not configured.',
      'WEBHOOK_SECRET_UNCONFIGURED',
    );
  }
  if (!Buffer.isBuffer(rawBodyBuffer) || !signature) return false;
  const expected = crypto
    .createHmac('sha256', env.RAZORPAY_WEBHOOK_SECRET)
    .update(rawBodyBuffer)
    .digest('hex');

  return timingSafeHexEqual(expected, signature);
}
