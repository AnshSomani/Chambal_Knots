import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { CheckCircle2, Clock, Package, Truck, XCircle } from 'lucide-react';
import { ordersApi } from '../api/services.js';
import { formatINR } from '../utils/formatINR.js';

const STEPS = ['PAID', 'CRAFTING', 'PACKED', 'SHIPPED', 'DELIVERED'];

const STATUS_BADGE = {
  PENDING_PAYMENT: 'bg-parchment text-charcoal',
  PAID: 'bg-sage-soft text-sage-dark',
  CRAFTING: 'bg-terracotta-soft text-terracotta',
  PACKED: 'bg-sage-soft text-sage-dark',
  SHIPPED: 'bg-charcoal text-white',
  DELIVERED: 'bg-sage text-white',
  CANCELLED: 'bg-red-50 text-red-700',
  EXPIRED: 'bg-charcoal/10 text-charcoal-muted',
  REFUNDED: 'bg-parchment text-charcoal',
};

function OrderTimeline({ status }) {
  if (['CANCELLED', 'EXPIRED', 'REFUNDED'].includes(status)) {
    return (
      <div className="mt-4 inline-flex items-center gap-2 rounded-xl bg-parchment px-3 py-2 text-xs font-medium text-charcoal-muted">
        <XCircle className="h-4 w-4 text-terracotta" />
        Order status: {status.replace('_', ' ')}
      </div>
    );
  }

  const activeIdx = STEPS.indexOf(status);

  return (
    <div className="mt-5 grid grid-cols-5 gap-1.5 sm:gap-2">
      {STEPS.map((step, idx) => {
        const done = activeIdx >= idx;
        return (
          <div key={step} className="text-center">
            <div
              className={`mx-auto h-1.5 rounded-full transition ${
                done ? 'bg-terracotta' : 'bg-sand'
              }`}
            />
            <span
              className={`mt-1.5 block text-[10px] font-medium sm:text-[11px] ${
                done ? 'text-charcoal' : 'text-charcoal-muted/50'
              }`}
            >
              {step.charAt(0) + step.slice(1).toLowerCase()}
            </span>
          </div>
        );
      })}
    </div>
  );
}

export function Orders() {
  const { data, isLoading, isError } = useQuery({
    queryKey: ['orders'],
    queryFn: ordersApi.listMine,
  });

  const orders = data?.orders || [];

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="border-b border-sand pb-5">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-sage-dark">
          Your Account
        </p>
        <h1 className="mt-1 font-display text-4xl font-bold text-charcoal sm:text-5xl">
          Your Orders
        </h1>
      </div>

      {isLoading ? (
        <div className="mt-8 space-y-4">
          {[1, 2].map((n) => (
            <div key={n} className="h-44 animate-pulse rounded-2xl bg-parchment" />
          ))}
        </div>
      ) : isError ? (
        <div className="card-surface mt-8 p-10 text-center">
          <p className="font-display text-2xl">Could not load orders</p>
        </div>
      ) : orders.length === 0 ? (
        <div className="card-surface mt-8 p-12 text-center">
          <Package className="mx-auto h-12 w-12 text-charcoal-muted/30" />
          <h2 className="mt-4 font-display text-3xl font-semibold text-charcoal">No orders yet</h2>
          <p className="mt-1 text-sm text-charcoal-muted">
            When you place an order, you can track its crafting and shipping journey here.
          </p>
          <Link to="/shop" className="btn-primary mt-6">
            Explore Collection
          </Link>
        </div>
      ) : (
        <div className="mt-8 space-y-6">
          {orders.map((order) => (
            <article key={order.id} className="card-surface p-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h2 className="font-display text-2xl font-bold text-charcoal">
                      {order.order_number}
                    </h2>
                    <span
                      className={`rounded-full px-3 py-0.5 text-[11px] font-semibold ${
                        STATUS_BADGE[order.status] || 'bg-parchment text-charcoal'
                      }`}
                    >
                      {order.status.replace('_', ' ')}
                    </span>
                  </div>
                  <p className="mt-1 inline-flex items-center gap-1.5 text-xs text-charcoal-muted">
                    <Clock className="h-3.5 w-3.5" />
                    Placed on{' '}
                    {new Date(order.created_at).toLocaleDateString('en-IN', {
                      day: 'numeric',
                      month: 'short',
                      year: 'numeric',
                    })}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-lg font-bold text-charcoal">{formatINR(order.total_paise)}</p>
                  <p className="text-[11px] text-charcoal-muted">
                    {order.shipping_paise === 0
                      ? 'Free shipping'
                      : `Includes ${formatINR(order.shipping_paise)} shipping`}
                  </p>
                </div>
              </div>

              <OrderTimeline status={order.status} />

              {order.courier_name && order.tracking_number && (
                <div className="mt-5 flex flex-wrap items-center gap-3 rounded-xl border border-sage/25 bg-sage-soft/60 px-4 py-3 text-sm">
                  <Truck className="h-4 w-4 text-sage-dark" />
                  <span>
                    <strong>{order.courier_name}</strong> · AWB:{' '}
                    <code className="rounded bg-white px-2 py-0.5 text-xs font-semibold text-charcoal">
                      {order.tracking_number}
                    </code>
                  </span>
                </div>
              )}

              <ul className="mt-5 divide-y divide-sand border-t border-sand pt-2 text-sm">
                {(order.items || []).map((item) => (
                  <li key={item.id} className="flex justify-between gap-3 py-2.5">
                    <div>
                      <p className="font-medium text-charcoal">
                        {item.product_title}{' '}
                        <span className="text-charcoal-muted">× {item.quantity}</span>
                      </p>
                      <p className="text-xs text-charcoal-muted">{item.variant_label}</p>
                      {item.custom_note && (
                        <p className="mt-0.5 text-xs italic text-sage-dark">
                          Note: {item.custom_note}
                        </p>
                      )}
                    </div>
                    <span className="font-medium text-charcoal">
                      {formatINR(item.unit_price_paise * item.quantity)}
                    </span>
                  </li>
                ))}
              </ul>

              {order.status === 'DELIVERED' && (
                <p className="mt-3 inline-flex items-center gap-1.5 text-xs font-medium text-sage-dark">
                  <CheckCircle2 className="h-4 w-4" />
                  Delivered — thank you for supporting handmade craft!
                </p>
              )}
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
