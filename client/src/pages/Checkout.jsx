import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Lock, MapPin, Plus, ShieldCheck, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { getApiErrorMessage } from '../api/axios.js';
import { addressesApi, ordersApi } from '../api/services.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useCart } from '../context/CartContext.jsx';
import { useStoreStatus } from '../hooks/useStoreStatus.js';
import { formatINR } from '../utils/formatINR.js';

const PINCODE_REGEX = /^[1-9][0-9]{5}$/;
const INDIAN_MOBILE_REGEX = /^[6-9][0-9]{9}$/;

function normalizeMobileDigits(raw = '') {
  const digits = raw.replace(/[\s\-()]/g, '');
  if (digits.startsWith('+91')) return digits.slice(3);
  if (digits.startsWith('91') && digits.length === 12) return digits.slice(2);
  if (digits.startsWith('0') && digits.length === 11) return digits.slice(1);
  return digits;
}

const EMPTY_ADDRESS = {
  recipient_name: '',
  phone: '',
  line1: '',
  line2: '',
  city: '',
  state: 'Rajasthan',
  pincode: '',
  is_default: false,
};

export function Checkout() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const { items, subtotalPaise, refreshCart } = useCart();
  const { data: storeStatus } = useStoreStatus();

  const [selectedAddressId, setSelectedAddressId] = useState(null);
  const [showAddForm, setShowAddForm] = useState(false);
  const [form, setForm] = useState(EMPTY_ADDRESS);
  const [formErrors, setFormErrors] = useState({});
  const [isPaying, setIsPaying] = useState(false);
  const submitLockRef = useRef(false);

  const { data: addrData, isLoading: addrLoading } = useQuery({
    queryKey: ['addresses'],
    queryFn: addressesApi.list,
  });

  const addresses = addrData?.addresses || [];

  useEffect(() => {
    if (addresses.length === 0) {
      setShowAddForm(true);
      return;
    }
    if (!addresses.some((a) => a.id === selectedAddressId)) {
      const def = addresses.find((a) => a.is_default) || addresses[0];
      setSelectedAddressId(def.id);
    }
  }, [addresses, selectedAddressId]);

  const createAddressMutation = useMutation({
    mutationFn: addressesApi.create,
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['addresses'] });
      setSelectedAddressId(data.address.id);
      setForm(EMPTY_ADDRESS);
      setFormErrors({});
      setShowAddForm(false);
      toast.success('Address saved');
    },
    onError: (err) => {
      toast.error(getApiErrorMessage(err, 'Could not save address.'));
    },
  });

  const deleteAddressMutation = useMutation({
    mutationFn: addressesApi.remove,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['addresses'] });
      toast.success('Address removed');
    },
    onError: (err) => {
      toast.error(getApiErrorMessage(err, 'Could not delete address.'));
    },
  });

  function validateAddressForm() {
    const errors = {};
    if (form.recipient_name.trim().length < 2) errors.recipient_name = 'Enter recipient name';
    if (!INDIAN_MOBILE_REGEX.test(normalizeMobileDigits(form.phone))) {
      errors.phone = 'Enter a valid 10-digit Indian mobile number';
    }
    if (form.line1.trim().length < 3) errors.line1 = 'Enter street address / house number';
    if (form.city.trim().length < 2) errors.city = 'Enter city';
    if (form.state.trim().length < 2) errors.state = 'Enter state';
    if (!PINCODE_REGEX.test(form.pincode.trim())) {
      errors.pincode = 'Enter a valid 6-digit Indian pincode (e.g. 324001)';
    }
    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  }

  function handleSaveAddress(e) {
    e.preventDefault();
    if (!validateAddressForm()) return;
    createAddressMutation.mutate({
      recipient_name: form.recipient_name.trim(),
      phone: form.phone.trim(),
      line1: form.line1.trim(),
      line2: form.line2.trim() || undefined,
      city: form.city.trim(),
      state: form.state.trim(),
      pincode: form.pincode.trim(),
      is_default: form.is_default,
    });
  }

  async function handleCheckoutSubmit() {
    if (submitLockRef.current || isPaying) return;
    if (!selectedAddressId) {
      toast.error('Please select or add a delivery address.');
      return;
    }
    if (items.length === 0) {
      toast.error('Your bag is empty.');
      return;
    }

    // Razorpay modal resilience: guard against script failing to load
    if (typeof window.Razorpay !== 'function') {
      toast.error(
        'Payment gateway script failed to load. Please check your internet connection or ad-blocker and refresh.',
      );
      return;
    }

    submitLockRef.current = true;
    setIsPaying(true);

    try {
      // NEVER send prices or totals — server recalculates strictly from PostgreSQL
      const payload = {
        address_id: selectedAddressId,
        items: items.map((item) => ({
          variant_id: item.variant_id,
          quantity: Number(item.quantity),
          ...(item.custom_note ? { custom_note: item.custom_note } : {}),
        })),
      };

      const { order, razorpay } = await ordersApi.checkout(payload);
      const keyId = import.meta.env.VITE_RAZORPAY_KEY_ID || razorpay?.key_id;

      if (!keyId || keyId.includes('placeholder') || keyId.includes('xxxxxxxx')) {
        toast.error(
          'Razorpay test key is not configured yet. Set VITE_RAZORPAY_KEY_ID in client/.env to launch the payment modal.',
        );
        return;
      }

      const rzp = new window.Razorpay({
        key: keyId,
        amount: razorpay.amount_paise,
        currency: razorpay.currency || 'INR',
        name: 'Chambal Knots',
        description: `Order ${order.order_number}`,
        order_id: razorpay.order_id,
        prefill: {
          name: user?.name || '',
          email: user?.email || '',
          contact: user?.phone || '',
        },
        theme: { color: '#B85D3B' },
        handler: async (response) => {
          try {
            await ordersApi.verify({
              order_id: order.id,
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature,
            });
            await refreshCart();
            queryClient.invalidateQueries({ queryKey: ['orders'] });
            toast.success(`Order ${order.order_number} confirmed!`);
            navigate('/orders');
          } catch (verifyErr) {
            toast.error(
              getApiErrorMessage(
                verifyErr,
                'Payment received — confirmation is being verified. Please check your Orders page.',
              ),
            );
            navigate('/orders');
          } finally {
            submitLockRef.current = false;
            setIsPaying(false);
          }
        },
        modal: {
          ondismiss: () => {
            // Gracefully handle dismissal WITHOUT clearing the user's cart
            toast(
              'Payment cancelled — your bag is still saved. Any held stock releases automatically after 15 minutes.',
              { icon: 'ℹ️', duration: 6000 },
            );
            submitLockRef.current = false;
            setIsPaying(false);
          },
        },
      });

      rzp.on('payment.failed', (failureResp) => {
        const desc = failureResp?.error?.description || 'Payment failed. Please try again.';
        toast.error(desc);
        submitLockRef.current = false;
        setIsPaying(false);
      });

      rzp.open();
      return;
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Could not initiate checkout.'));
    } finally {
      // Only unlock immediately if Razorpay modal wasn't left open
      if (submitLockRef.current && !document.querySelector('.razorpay-container')) {
        submitLockRef.current = false;
        setIsPaying(false);
      }
    }
  }

  const freeThreshold = storeStatus?.free_shipping_threshold_paise ?? 149900;
  const flatShipping = storeStatus?.flat_shipping_paise ?? 7900;
  const shippingPaise = subtotalPaise >= freeThreshold ? 0 : flatShipping;
  const totalPaise = subtotalPaise + shippingPaise;
  const isPaused = storeStatus && !storeStatus.is_accepting_orders;

  if (items.length === 0) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-20 text-center">
        <h1 className="font-display text-4xl font-bold text-charcoal">Nothing to check out</h1>
        <p className="mt-2 text-sm text-charcoal-muted">Add handmade pieces to your bag first.</p>
        <Link to="/shop" className="btn-primary mt-6">
          Browse Shop
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <h1 className="font-display text-4xl font-bold text-charcoal sm:text-5xl">Checkout</h1>

      <div className="mt-8 grid gap-8 lg:grid-cols-12">
        {/* Delivery Address Section */}
        <div className="space-y-6 lg:col-span-7">
          <div className="card-surface p-6">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <MapPin className="h-5 w-5 text-terracotta" />
                <h2 className="font-display text-2xl font-semibold">Delivery Address</h2>
              </div>
              {addresses.length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowAddForm((prev) => !prev)}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-terracotta hover:underline"
                >
                  {!showAddForm && <Plus className="h-3.5 w-3.5" />}
                  {showAddForm ? 'Cancel' : 'Add New'}
                </button>
              )}
            </div>

            {addrLoading ? (
              <div className="mt-4 h-28 animate-pulse rounded-xl bg-parchment" />
            ) : addresses.length > 0 ? (
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {addresses.map((addr) => {
                  const selected = addr.id === selectedAddressId;
                  return (
                    <div
                      key={addr.id}
                      onClick={() => setSelectedAddressId(addr.id)}
                      role="radio"
                      aria-checked={selected}
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') setSelectedAddressId(addr.id);
                      }}
                      className={`cursor-pointer rounded-2xl border p-4 transition ${
                        selected
                          ? 'border-terracotta bg-terracotta-soft/40 ring-1 ring-terracotta'
                          : 'border-sand bg-white hover:border-terracotta/50'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-sm font-semibold text-charcoal">
                            {addr.recipient_name}
                          </p>
                          {addr.is_default && (
                            <span className="mt-1 inline-block rounded-full bg-sage-soft px-2 py-0.5 text-[10px] font-medium text-sage-dark">
                              Default
                            </span>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            deleteAddressMutation.mutate(addr.id);
                          }}
                          className="p-1 text-charcoal-muted/60 hover:text-terracotta"
                          aria-label="Delete address"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <p className="mt-2 text-xs leading-relaxed text-charcoal-muted">
                        {addr.line1}
                        {addr.line2 ? `, ${addr.line2}` : ''}
                        <br />
                        {addr.city}, {addr.state} — {addr.pincode}
                        <br />
                        {addr.phone}
                      </p>
                    </div>
                  );
                })}
              </div>
            ) : null}

            {showAddForm && (
              <form onSubmit={handleSaveAddress} className="mt-6 space-y-4 border-t border-sand pt-6">
                <h3 className="font-display text-xl font-semibold text-charcoal">
                  Add Shipping Address
                </h3>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-charcoal-muted">
                      Recipient Name *
                    </label>
                    <input
                      type="text"
                      value={form.recipient_name}
                      onChange={(e) => setForm({ ...form, recipient_name: e.target.value })}
                      className="input-field"
                      placeholder="Full name"
                    />
                    {formErrors.recipient_name && (
                      <p className="mt-1 text-xs text-terracotta">{formErrors.recipient_name}</p>
                    )}
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-charcoal-muted">
                      Mobile Number *
                    </label>
                    <input
                      type="tel"
                      value={form.phone}
                      onChange={(e) => setForm({ ...form, phone: e.target.value })}
                      className="input-field"
                      placeholder="10-digit Indian mobile"
                    />
                    {formErrors.phone && (
                      <p className="mt-1 text-xs text-terracotta">{formErrors.phone}</p>
                    )}
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-charcoal-muted">
                    Address Line 1 *
                  </label>
                  <input
                    type="text"
                    value={form.line1}
                    onChange={(e) => setForm({ ...form, line1: e.target.value })}
                    className="input-field"
                    placeholder="House no., street, colony"
                  />
                  {formErrors.line1 && (
                    <p className="mt-1 text-xs text-terracotta">{formErrors.line1}</p>
                  )}
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-charcoal-muted">
                    Address Line 2 (Optional)
                  </label>
                  <input
                    type="text"
                    value={form.line2}
                    onChange={(e) => setForm({ ...form, line2: e.target.value })}
                    className="input-field"
                    placeholder="Landmark, apartment"
                  />
                </div>

                <div className="grid gap-4 sm:grid-cols-3">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-charcoal-muted">
                      City *
                    </label>
                    <input
                      type="text"
                      value={form.city}
                      onChange={(e) => setForm({ ...form, city: e.target.value })}
                      className="input-field"
                      placeholder="Kota"
                    />
                    {formErrors.city && (
                      <p className="mt-1 text-xs text-terracotta">{formErrors.city}</p>
                    )}
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-charcoal-muted">
                      State *
                    </label>
                    <input
                      type="text"
                      value={form.state}
                      onChange={(e) => setForm({ ...form, state: e.target.value })}
                      className="input-field"
                      placeholder="Rajasthan"
                    />
                    {formErrors.state && (
                      <p className="mt-1 text-xs text-terracotta">{formErrors.state}</p>
                    )}
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-charcoal-muted">
                      Pincode *
                    </label>
                    <input
                      type="text"
                      maxLength={6}
                      inputMode="numeric"
                      value={form.pincode}
                      onChange={(e) =>
                        setForm({ ...form, pincode: e.target.value.replace(/\D/g, '') })
                      }
                      className="input-field"
                      placeholder="324001"
                    />
                    {formErrors.pincode && (
                      <p className="mt-1 text-xs text-terracotta">{formErrors.pincode}</p>
                    )}
                  </div>
                </div>

                <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-charcoal">
                  <input
                    type="checkbox"
                    checked={form.is_default}
                    onChange={(e) => setForm({ ...form, is_default: e.target.checked })}
                    className="rounded border-sand text-terracotta focus:ring-terracotta"
                  />
                  Set as default delivery address
                </label>

                <div>
                  <button
                    type="submit"
                    disabled={createAddressMutation.isPending}
                    className="btn-secondary"
                  >
                    {createAddressMutation.isPending ? 'Saving…' : 'Save Address'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>

        {/* Order Summary & Pay */}
        <aside className="lg:col-span-5">
          <div className="card-surface p-6 lg:sticky lg:top-24">
            <h2 className="font-display text-2xl font-semibold text-charcoal">Order Summary</h2>
            <ul className="mt-4 divide-y divide-sand text-sm">
              {items.map((item) => (
                <li key={item.variant_id} className="flex justify-between gap-3 py-3">
                  <div>
                    <p className="font-medium text-charcoal">
                      {item.product_title}{' '}
                      <span className="text-charcoal-muted">× {item.quantity}</span>
                    </p>
                    <p className="text-xs text-charcoal-muted">
                      {item.color} · {item.size}
                    </p>
                    {item.custom_note && (
                      <p className="mt-0.5 text-[11px] italic text-sage-dark">
                        Note: {item.custom_note}
                      </p>
                    )}
                  </div>
                  <span className="shrink-0 font-medium text-charcoal">
                    {formatINR(item.unit_price_paise * item.quantity)}
                  </span>
                </li>
              ))}
            </ul>

            <dl className="mt-4 space-y-2 border-t border-sand pt-4 text-sm">
              <div className="flex justify-between">
                <dt className="text-charcoal-muted">Subtotal</dt>
                <dd>{formatINR(subtotalPaise)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-charcoal-muted">Shipping</dt>
                <dd>{shippingPaise === 0 ? 'Free' : formatINR(shippingPaise)}</dd>
              </div>
              <div className="flex justify-between border-t border-sand pt-3 text-base font-bold text-charcoal">
                <dt>Total</dt>
                <dd>{formatINR(totalPaise)}</dd>
              </div>
            </dl>

            <button
              type="button"
              disabled={isPaying || isPaused || !selectedAddressId}
              onClick={handleCheckoutSubmit}
              className="btn-primary mt-6 w-full py-3.5"
            >
              <Lock className="h-4 w-4" />
              {isPaying
                ? 'Processing Payment…'
                : isPaused
                  ? 'Store Temporarily Paused'
                  : `Pay ${formatINR(totalPaise)} with Razorpay`}
            </button>

            <div className="mt-4 flex items-start gap-2 rounded-xl bg-parchment/70 p-3 text-[11px] text-charcoal-muted">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-sage-dark" />
              <span>
                UPI, Cards & Netbanking via Razorpay. Ready-to-Ship stock is reserved for 15 minutes
                upon checkout.
              </span>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
