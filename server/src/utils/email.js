import { Resend } from 'resend';
import { env } from '../config/env.js';

let resendClient = null;

function isConfigured() {
  return Boolean(
    env.RESEND_API_KEY &&
      !env.RESEND_API_KEY.includes('placeholder') &&
      !env.RESEND_API_KEY.includes('xxxxxxxx'),
  );
}

function getClient() {
  if (!resendClient) {
    resendClient = new Resend(env.RESEND_API_KEY);
  }
  return resendClient;
}

function formatINRFromPaise(paise) {
  return `₹${(Number(paise || 0) / 100).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export async function sendOrderPaidEmail({ to, customerName, order, items = [] }) {
  if (!isConfigured()) {
    console.log(`[email] Skipping PAID email for ${order.order_number} (RESEND_API_KEY not configured)`);
    return { skipped: true };
  }

  const itemRows = items
    .map(
      (item) => `
        <tr>
          <td style="padding:8px 0;border-bottom:1px solid #ece5db;">
            ${escapeHtml(item.product_title)} (${escapeHtml(item.variant_label)})
            ${item.custom_note ? `<br/><small style="color:#6B7F6E;">Note: ${escapeHtml(item.custom_note)}</small>` : ''}
          </td>
          <td style="padding:8px 0;border-bottom:1px solid #ece5db;text-align:center;">${item.quantity}</td>
          <td style="padding:8px 0;border-bottom:1px solid #ece5db;text-align:right;">${formatINRFromPaise(item.unit_price_paise * item.quantity)}</td>
        </tr>`,
    )
    .join('');

  const html = `
    <div style="font-family:Georgia,serif;background:#FAF7F2;color:#1F2421;padding:24px;max-width:600px;margin:0 auto;">
      <h1 style="color:#B85D3B;margin:0 0 8px;">Chambal Knots</h1>
      <p style="margin:0 0 20px;color:#6B7F6E;font-size:14px;">Handmade Crochet Studio · Kota, Rajasthan</p>
      <p>Namaste ${escapeHtml(customerName || 'Friend')},</p>
      <p>Thank you for supporting handmade craft! We have received your payment for order <strong>${escapeHtml(order.order_number)}</strong>.</p>
      <table style="width:100%;border-collapse:collapse;margin:20px 0;font-size:14px;">
        <thead>
          <tr>
            <th style="text-align:left;border-bottom:2px solid #B85D3B;padding-bottom:8px;">Item</th>
            <th style="text-align:center;border-bottom:2px solid #B85D3B;padding-bottom:8px;">Qty</th>
            <th style="text-align:right;border-bottom:2px solid #B85D3B;padding-bottom:8px;">Price</th>
          </tr>
        </thead>
        <tbody>${itemRows}</tbody>
      </table>
      <p style="text-align:right;margin:4px 0;">Subtotal: ${formatINRFromPaise(order.subtotal_paise)}</p>
      <p style="text-align:right;margin:4px 0;">Shipping: ${order.shipping_paise === 0 ? 'Free' : formatINRFromPaise(order.shipping_paise)}</p>
      <p style="text-align:right;margin:8px 0;font-size:16px;"><strong>Total Paid: ${formatINRFromPaise(order.total_paise)}</strong></p>
      <p style="margin-top:24px;font-size:13px;color:#555;">We will email you again as soon as your parcel is packed and dispatched from Kota.</p>
    </div>
  `;

  try {
    await getClient().emails.send({
      from: env.EMAIL_FROM || 'orders@chambalknots.in',
      to,
      subject: `Order confirmed — ${order.order_number} | Chambal Knots`,
      html,
    });
    return { sent: true };
  } catch (err) {
    console.error(`[email] Failed to send PAID email for ${order.order_number}:`, err.message);
    return { sent: false, error: err.message };
  }
}

export async function sendOrderShippedEmail({ to, customerName, order }) {
  if (!isConfigured()) {
    console.log(`[email] Skipping SHIPPED email for ${order.order_number} (RESEND_API_KEY not configured)`);
    return { skipped: true };
  }

  const html = `
    <div style="font-family:Georgia,serif;background:#FAF7F2;color:#1F2421;padding:24px;max-width:600px;margin:0 auto;">
      <h1 style="color:#B85D3B;margin:0 0 8px;">Your knots are on the way!</h1>
      <p style="margin:0 0 20px;color:#6B7F6E;font-size:14px;">Chambal Knots · Kota, Rajasthan</p>
      <p>Namaste ${escapeHtml(customerName || 'Friend')},</p>
      <p>Order <strong>${escapeHtml(order.order_number)}</strong> has been carefully packed and handed over to our courier partner.</p>
      <div style="background:#ffffff;border:1px solid #e6ddd0;border-radius:8px;padding:16px;margin:20px 0;">
        <p style="margin:0 0 6px;"><strong>Courier:</strong> ${escapeHtml(order.courier_name)}</p>
        <p style="margin:0;"><strong>AWB / Tracking Number:</strong> ${escapeHtml(order.tracking_number)}</p>
      </div>
      <p style="font-size:13px;color:#555;">Thank you for choosing slow, handmade pieces from Chambal Knots.</p>
    </div>
  `;

  try {
    await getClient().emails.send({
      from: env.EMAIL_FROM || 'orders@chambalknots.in',
      to,
      subject: `Order shipped — ${order.order_number} | Chambal Knots`,
      html,
    });
    return { sent: true };
  } catch (err) {
    console.error(`[email] Failed to send SHIPPED email for ${order.order_number}:`, err.message);
    return { sent: false, error: err.message };
  }
}
