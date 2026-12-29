import { Fragment, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ChevronDown, ChevronUp, Truck, X } from 'lucide-react';
import toast from 'react-hot-toast';
import { getApiErrorMessage } from '../../api/axios.js';
import { adminApi } from '../../api/services.js';
import { formatINR } from '../../utils/formatINR.js';

const STATUS_FILTERS = [
  '',
  'PAID',
  'CRAFTING',
  'PACKED',
  'SHIPPED',
  'DELIVERED',
  'PENDING_PAYMENT',
  'CANCELLED',
  'EXPIRED',
  'REFUNDED',
];

// Matches backend ORDER_TRANSITIONS allowlist in server/src/modules/admin/service.js
const ALLOWED_NEXT = {
  PENDING_PAYMENT: ['CANCELLED'],
  PAID: ['CRAFTING', 'PACKED', 'SHIPPED', 'CANCELLED', 'REFUNDED'],
  CRAFTING: ['PACKED', 'SHIPPED', 'CANCELLED', 'REFUNDED'],
  PACKED: ['SHIPPED', 'CANCELLED', 'REFUNDED'],
  SHIPPED: ['DELIVERED', 'REFUNDED'],
  DELIVERED: ['REFUNDED'],
  CANCELLED: [],
  EXPIRED: [],
  REFUNDED: [],
};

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

export function AdminOrders() {
  const queryClient = useQueryClient();
  const [statusFilter, setStatusFilter] = useState('');
  const [expandedId, setExpandedId] = useState(null);
  const [shippingModal, setShippingModal] = useState(null); // { order }
  const [courierName, setCourierName] = useState('');
  const [trackingNumber, setTrackingNumber] = useState('');
  const [modalError, setModalError] = useState('');

  const { data, isLoading, isError } = useQuery({
    queryKey: ['admin', 'orders', { status: statusFilter, page: 1, limit: 50 }],
    queryFn: () =>
      adminApi.listOrders({
        ...(statusFilter ? { status: statusFilter } : {}),
        page: 1,
        limit: 50,
      }),
  });

  const updateStatusMutation = useMutation({
    mutationFn: ({ orderId, payload }) => adminApi.updateOrderStatus(orderId, payload),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'orders'] });
      queryClient.invalidateQueries({ queryKey: ['store', 'status'] });
      toast.success(`Order ${res.order.order_number} marked ${res.order.status}`);
      setShippingModal(null);
      setCourierName('');
      setTrackingNumber('');
      setModalError('');
    },
    onError: (err) => {
      toast.error(getApiErrorMessage(err, 'Could not update order status.'));
    },
  });

  function handleTransitionClick(order, nextStatus) {
    if (nextStatus === 'SHIPPED') {
      setCourierName(order.courier_name || '');
      setTrackingNumber(order.tracking_number || '');
      setModalError('');
      setShippingModal({ order });
      return;
    }
    updateStatusMutation.mutate({ orderId: order.id, payload: { status: nextStatus } });
  }

  function handleConfirmShip(e) {
    e.preventDefault();
    const courier = courierName.trim();
    const awb = trackingNumber.trim();
    if (courier.length < 2) {
      setModalError('Enter a courier name (min 2 characters).');
      return;
    }
    if (awb.length < 3) {
      setModalError('Enter a valid AWB / tracking number (min 3 characters).');
      return;
    }
    setModalError('');
    updateStatusMutation.mutate({
      orderId: shippingModal.order.id,
      payload: { status: 'SHIPPED', courier_name: courier, tracking_number: awb },
    });
  }

  const orders = data?.orders || [];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-2">
        {STATUS_FILTERS.map((status) => (
          <button
            key={status || 'ALL'}
            type="button"
            onClick={() => setStatusFilter(status)}
            className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
              statusFilter === status
                ? 'bg-charcoal text-white'
                : 'border border-sand bg-white text-charcoal hover:border-terracotta/50'
            }`}
          >
            {status ? status.replace('_', ' ') : 'All'}
          </button>
        ))}
      </div>

      <div className="card-surface overflow-hidden">
        {isLoading ? (
          <div className="p-8 text-center text-sm text-charcoal-muted">Loading orders…</div>
        ) : isError ? (
          <div className="p-8 text-center text-sm text-terracotta">Failed to load orders.</div>
        ) : orders.length === 0 ? (
          <div className="p-10 text-center text-sm text-charcoal-muted">
            No orders found for this filter.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-sand bg-parchment/60 text-[11px] font-semibold uppercase tracking-[0.14em] text-charcoal-muted">
                <tr>
                  <th className="px-4 py-3">Order</th>
                  <th className="px-4 py-3">Customer</th>
                  <th className="px-4 py-3">Total</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Next Actions</th>
                  <th className="px-4 py-3 text-right">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-sand">
                {orders.map((order) => {
                  const isExpanded = expandedId === order.id;
                  const nextStatuses = ALLOWED_NEXT[order.status] || [];
                  const addr = order.shipping_address || {};

                  return (
                    <Fragment key={order.id}>
                      <tr className="hover:bg-linen/60">
                        <td className="px-4 py-3.5 align-top">
                          <p className="font-semibold text-charcoal">{order.order_number}</p>
                          <p className="text-xs text-charcoal-muted">
                            {new Date(order.created_at).toLocaleDateString('en-IN', {
                              day: 'numeric',
                              month: 'short',
                              year: 'numeric',
                            })}
                          </p>
                        </td>
                        <td className="px-4 py-3.5 align-top">
                          <p className="font-medium text-charcoal">{order.customer_name}</p>
                          <p className="text-xs text-charcoal-muted">{order.customer_email}</p>
                        </td>
                        <td className="px-4 py-3.5 align-top font-semibold text-charcoal">
                          {formatINR(order.total_paise)}
                        </td>
                        <td className="px-4 py-3.5 align-top">
                          <span
                            className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                              STATUS_BADGE[order.status] || 'bg-parchment text-charcoal'
                            }`}
                          >
                            {order.status.replace('_', ' ')}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 align-top">
                          <div className="flex flex-wrap gap-1.5">
                            {nextStatuses.length === 0 ? (
                              <span className="text-xs text-charcoal-muted">Final</span>
                            ) : (
                              nextStatuses.map((next) => (
                                <button
                                  key={next}
                                  type="button"
                                  disabled={updateStatusMutation.isPending}
                                  onClick={() => handleTransitionClick(order, next)}
                                  className={`rounded-full border px-2.5 py-1 text-[11px] font-medium transition ${
                                    next === 'CANCELLED' || next === 'REFUNDED'
                                      ? 'border-red-200 bg-white text-red-700 hover:bg-red-50'
                                      : next === 'SHIPPED'
                                        ? 'border-terracotta bg-terracotta text-white hover:bg-terracotta-dark'
                                        : 'border-sand bg-white text-charcoal hover:border-terracotta hover:text-terracotta'
                                  }`}
                                >
                                  {next === 'SHIPPED' ? 'Mark Shipped' : next}
                                </button>
                              ))
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-3.5 text-right align-top">
                          <button
                            type="button"
                            onClick={() => setExpandedId(isExpanded ? null : order.id)}
                            className="inline-flex items-center gap-1 rounded-full border border-sand px-2.5 py-1 text-xs text-charcoal hover:border-terracotta"
                          >
                            {isExpanded ? (
                              <>
                                Hide <ChevronUp className="h-3.5 w-3.5" />
                              </>
                            ) : (
                              <>
                                View <ChevronDown className="h-3.5 w-3.5" />
                              </>
                            )}
                          </button>
                        </td>
                      </tr>

                      {isExpanded && (
                        <tr className="bg-parchment/35">
                          <td colSpan={6} className="px-5 py-4">
                            <div className="grid gap-5 md:grid-cols-2">
                              <div>
                                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-charcoal-muted">
                                  Items ({order.items?.length || 0})
                                </p>
                                <ul className="mt-2 space-y-2 text-xs">
                                  {(order.items || []).map((item) => (
                                    <li
                                      key={item.id}
                                      className="rounded-xl border border-sand bg-white p-3"
                                    >
                                      <div className="flex justify-between gap-2">
                                        <span className="font-semibold text-charcoal">
                                          {item.product_title} × {item.quantity}
                                        </span>
                                        <span className="font-medium text-charcoal">
                                          {formatINR(item.unit_price_paise * item.quantity)}
                                        </span>
                                      </div>
                                      <p className="mt-0.5 text-charcoal-muted">
                                        {item.variant_label} · {item.fulfillment_type}
                                      </p>
                                      {item.custom_note && (
                                        <p className="mt-1 rounded bg-sage-soft px-2 py-1 text-sage-dark">
                                          Note: {item.custom_note}
                                        </p>
                                      )}
                                    </li>
                                  ))}
                                </ul>
                              </div>

                              <div className="space-y-3 text-xs">
                                <div>
                                  <p className="font-semibold uppercase tracking-[0.14em] text-charcoal-muted">
                                    Shipping Address
                                  </p>
                                  <p className="mt-1 leading-relaxed text-charcoal">
                                    {addr.recipient_name} · {addr.phone}
                                    <br />
                                    {addr.line1}
                                    {addr.line2 ? `, ${addr.line2}` : ''}
                                    <br />
                                    {addr.city}, {addr.state} — {addr.pincode}
                                  </p>
                                </div>

                                {(order.courier_name || order.tracking_number) && (
                                  <div className="inline-flex items-center gap-2 rounded-xl bg-sage-soft px-3 py-2 text-sage-dark">
                                    <Truck className="h-4 w-4" />
                                    <span>
                                      {order.courier_name} · AWB:{' '}
                                      <strong className="text-charcoal">{order.tracking_number}</strong>
                                    </span>
                                  </div>
                                )}

                                {order.razorpay_payment_id && (
                                  <p className="text-charcoal-muted">
                                    Razorpay Payment: <code>{order.razorpay_payment_id}</code>
                                  </p>
                                )}
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Shipped / AWB Tracking Modal */}
      {shippingModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-charcoal/45 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-2xl border border-sand bg-linen p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Truck className="h-5 w-5 text-terracotta" />
                <h2 className="font-display text-2xl font-bold text-charcoal">
                  Dispatch {shippingModal.order.order_number}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShippingModal(null)}
                className="rounded-full p-1.5 text-charcoal-muted hover:bg-parchment"
                aria-label="Close modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-1 text-xs text-charcoal-muted">
              Courier name and AWB tracking number are required before marking an order as SHIPPED.
            </p>

            <form onSubmit={handleConfirmShip} className="mt-5 space-y-4">
              <div>
                <label className="mb-1 block text-xs font-medium text-charcoal-muted">
                  Courier Name *
                </label>
                <input
                  type="text"
                  value={courierName}
                  onChange={(e) => setCourierName(e.target.value)}
                  placeholder="e.g. Delhivery, Blue Dart, India Post"
                  className="input-field"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-charcoal-muted">
                  AWB / Tracking Number *
                </label>
                <input
                  type="text"
                  value={trackingNumber}
                  onChange={(e) => setTrackingNumber(e.target.value)}
                  placeholder="e.g. DLV123456789"
                  className="input-field"
                />
              </div>

              {modalError && <p className="text-xs font-medium text-terracotta">{modalError}</p>}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShippingModal(null)}
                  className="btn-secondary px-4 py-2"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={updateStatusMutation.isPending}
                  className="btn-primary px-5 py-2"
                >
                  {updateStatusMutation.isPending ? 'Saving…' : 'Confirm Shipped'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
