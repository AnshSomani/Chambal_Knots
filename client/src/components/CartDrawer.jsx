import { Link } from 'react-router-dom';
import { Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import { useCart } from '../context/CartContext.jsx';
import { useStoreStatus } from '../hooks/useStoreStatus.js';
import { formatINR } from '../utils/formatINR.js';
import { ProductImage } from './ProductImage.jsx';

export function CartDrawer() {
  const { items, itemCount, subtotalPaise, isDrawerOpen, closeDrawer, updateItem, removeItem } =
    useCart();
  const { data: storeStatus } = useStoreStatus();

  if (!isDrawerOpen) return null;

  const threshold = storeStatus?.free_shipping_threshold_paise ?? 149900;
  const remainingForFree = Math.max(0, threshold - subtotalPaise);
  const progressPct = Math.min(100, Math.round((subtotalPaise / threshold) * 100));

  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true">
      <div
        className="fixed inset-0 bg-charcoal/40 backdrop-blur-[2px]"
        onClick={closeDrawer}
      />
      <aside className="relative z-10 flex h-full w-full max-w-md flex-col bg-linen shadow-2xl">
        <div className="flex items-center justify-between border-b border-sand px-5 py-4">
          <div className="flex items-center gap-2">
            <ShoppingBag className="h-5 w-5 text-terracotta" />
            <h2 className="font-display text-2xl font-semibold">Your Bag ({itemCount})</h2>
          </div>
          <button
            type="button"
            onClick={closeDrawer}
            className="rounded-full p-2 text-charcoal-muted transition hover:bg-parchment hover:text-charcoal"
            aria-label="Close bag"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {items.length > 0 && (
          <div className="border-b border-sand bg-parchment/70 px-5 py-3">
            <p className="text-xs font-medium text-charcoal">
              {remainingForFree === 0
                ? 'You have unlocked complimentary pan-India shipping!'
                : `Add ${formatINR(remainingForFree)} more for free shipping.`}
            </p>
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-sand">
              <div
                className="h-full rounded-full bg-sage transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>
        )}

        <div className="flex-1 overflow-y-auto px-5 py-4">
          {items.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center text-center">
              <ShoppingBag className="h-12 w-12 text-charcoal-muted/30" />
              <p className="mt-4 font-display text-2xl text-charcoal">Your bag is empty</p>
              <p className="mt-1 text-sm text-charcoal-muted">
                Explore handmade totes, cushions, and gifts from Kota.
              </p>
              <Link to="/shop" onClick={closeDrawer} className="btn-primary mt-6">
                Browse Collection
              </Link>
            </div>
          ) : (
            <ul className="space-y-4">
              {items.map((item) => (
                <li
                  key={item.variant_id}
                  className="flex gap-3 rounded-2xl border border-sand bg-white p-3"
                >
                  <Link
                    to={`/products/${item.product_slug}`}
                    onClick={closeDrawer}
                    className="h-20 w-16 shrink-0 overflow-hidden rounded-xl"
                  >
                    <ProductImage
                      image={item.image}
                      title={item.product_title}
                      className="h-full w-full !p-2"
                      compact
                    />
                  </Link>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <Link
                        to={`/products/${item.product_slug}`}
                        onClick={closeDrawer}
                        className="truncate text-sm font-semibold text-charcoal hover:text-terracotta"
                      >
                        {item.product_title}
                      </Link>
                      <button
                        type="button"
                        onClick={() => removeItem(item.variant_id)}
                        className="text-charcoal-muted/60 hover:text-terracotta"
                        aria-label={`Remove ${item.product_title}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                    <p className="mt-0.5 text-xs text-charcoal-muted">
                      {item.color} · {item.size}
                    </p>
                    {item.custom_note && (
                      <p className="mt-1 line-clamp-1 text-[11px] italic text-sage-dark">
                        Note: {item.custom_note}
                      </p>
                    )}
                    <div className="mt-2.5 flex items-center justify-between">
                      <div className="inline-flex items-center rounded-full border border-sand">
                        <button
                          type="button"
                          onClick={() =>
                            item.quantity > 1
                              ? updateItem(item.variant_id, { quantity: item.quantity - 1 })
                              : removeItem(item.variant_id)
                          }
                          className="p-1.5 text-charcoal hover:text-terracotta"
                          aria-label="Decrease quantity"
                        >
                          <Minus className="h-3 w-3" />
                        </button>
                        <span className="min-w-[24px] text-center text-xs font-medium">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => updateItem(item.variant_id, { quantity: item.quantity + 1 })}
                          className="p-1.5 text-charcoal hover:text-terracotta"
                          aria-label="Increase quantity"
                        >
                          <Plus className="h-3 w-3" />
                        </button>
                      </div>
                      <span className="text-sm font-semibold text-charcoal">
                        {formatINR(item.unit_price_paise * item.quantity)}
                      </span>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {items.length > 0 && (
          <div className="border-t border-sand bg-white px-5 py-4">
            <div className="flex items-center justify-between text-sm">
              <span className="text-charcoal-muted">Subtotal</span>
              <span className="text-base font-bold text-charcoal">{formatINR(subtotalPaise)}</span>
            </div>
            <p className="mt-1 text-[11px] text-charcoal-muted">
              Final shipping & stock verified securely at checkout.
            </p>
            <div className="mt-4 flex flex-col gap-2">
              <Link to="/checkout" onClick={closeDrawer} className="btn-primary w-full">
                Proceed to Checkout
              </Link>
              <Link to="/cart" onClick={closeDrawer} className="btn-secondary w-full py-2.5">
                View Full Bag
              </Link>
            </div>
          </div>
        )}
      </aside>
    </div>
  );
}
