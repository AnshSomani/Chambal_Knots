import { Link } from 'react-router-dom';
import { ArrowRight, Minus, Plus, ShoppingBag, Trash2 } from 'lucide-react';
import { useCart } from '../context/CartContext.jsx';
import { useStoreStatus } from '../hooks/useStoreStatus.js';
import { formatINR } from '../utils/formatINR.js';
import { ProductImage } from '../components/ProductImage.jsx';

export function Cart() {
  const { items, itemCount, subtotalPaise, updateItem, removeItem } = useCart();
  const { data: storeStatus } = useStoreStatus();

  const freeThreshold = storeStatus?.free_shipping_threshold_paise ?? 149900;
  const flatShipping = storeStatus?.flat_shipping_paise ?? 7900;
  const estimatedShipping = subtotalPaise >= freeThreshold ? 0 : flatShipping;

  if (items.length === 0) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-20 text-center">
        <ShoppingBag className="mx-auto h-14 w-14 text-charcoal-muted/30" />
        <h1 className="mt-4 font-display text-4xl font-bold text-charcoal">Your bag is empty</h1>
        <p className="mt-2 text-sm text-charcoal-muted">
          Discover handmade crochet totes, coasters, cushions, and gifts from Kota.
        </p>
        <Link to="/shop" className="btn-primary mt-6">
          Start Shopping
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <h1 className="font-display text-4xl font-bold text-charcoal sm:text-5xl">
        Shopping Bag ({itemCount})
      </h1>

      <div className="mt-8 grid gap-8 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-8">
          {items.map((item) => (
            <div
              key={item.variant_id}
              className="card-surface flex flex-col gap-4 p-4 sm:flex-row sm:items-center"
            >
              <Link
                to={`/products/${item.product_slug}`}
                className="h-28 w-24 shrink-0 overflow-hidden rounded-xl"
              >
                <ProductImage
                  image={item.image}
                  title={item.product_title}
                  className="h-full w-full !p-3"
                  compact
                />
              </Link>

              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <Link
                      to={`/products/${item.product_slug}`}
                      className="font-display text-2xl font-semibold text-charcoal hover:text-terracotta"
                    >
                      {item.product_title}
                    </Link>
                    <p className="text-xs text-charcoal-muted">
                      {item.color} · {item.size} ·{' '}
                      {item.fulfillment_type === 'MADE_TO_ORDER' ? 'Made to Order' : 'Ready to Ship'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeItem(item.variant_id)}
                    className="rounded-full p-2 text-charcoal-muted hover:bg-parchment hover:text-terracotta"
                    aria-label={`Remove ${item.product_title}`}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>

                {item.custom_note && (
                  <p className="mt-2 rounded-lg bg-sage-soft px-3 py-1.5 text-xs text-sage-dark">
                    <strong>Custom note:</strong> {item.custom_note}
                  </p>
                )}

                <div className="mt-4 flex items-center justify-between">
                  <div className="inline-flex items-center rounded-full border border-sand">
                    <button
                      type="button"
                      onClick={() =>
                        item.quantity > 1
                          ? updateItem(item.variant_id, { quantity: item.quantity - 1 })
                          : removeItem(item.variant_id)
                      }
                      className="p-2 text-charcoal hover:text-terracotta"
                      aria-label="Decrease quantity"
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <span className="min-w-[28px] text-center text-sm font-medium">
                      {item.quantity}
                    </span>
                    <button
                      type="button"
                      onClick={() => updateItem(item.variant_id, { quantity: item.quantity + 1 })}
                      className="p-2 text-charcoal hover:text-terracotta"
                      aria-label="Increase quantity"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-bold text-charcoal">
                      {formatINR(item.unit_price_paise * item.quantity)}
                    </p>
                    <p className="text-[11px] text-charcoal-muted">
                      {formatINR(item.unit_price_paise)} each
                    </p>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>

        <aside className="lg:col-span-4">
          <div className="card-surface p-6 lg:sticky lg:top-24">
            <h2 className="font-display text-2xl font-semibold text-charcoal">Order Summary</h2>
            <dl className="mt-4 space-y-3 text-sm">
              <div className="flex justify-between">
                <dt className="text-charcoal-muted">Subtotal</dt>
                <dd className="font-medium text-charcoal">{formatINR(subtotalPaise)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-charcoal-muted">Estimated Shipping</dt>
                <dd className="font-medium text-charcoal">
                  {estimatedShipping === 0 ? 'Free' : formatINR(estimatedShipping)}
                </dd>
              </div>
              <div className="border-t border-sand pt-3 flex justify-between text-base font-bold">
                <dt>Estimated Total</dt>
                <dd>{formatINR(subtotalPaise + estimatedShipping)}</dd>
              </div>
            </dl>
            <p className="mt-3 text-xs text-charcoal-muted">
              Free shipping on orders above {formatINR(freeThreshold)}. Final total is securely
              recalculated from PostgreSQL at checkout.
            </p>
            <Link to="/checkout" className="btn-primary mt-6 w-full">
              Proceed to Checkout
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </aside>
      </div>
    </div>
  );
}
