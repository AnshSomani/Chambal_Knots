import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  AlertCircle,
  ArrowLeft,
  Check,
  Clock,
  Minus,
  Plus,
  ShoppingBag,
  Sparkles,
} from 'lucide-react';
import { catalogApi } from '../api/services.js';
import { ProductImage } from '../components/ProductImage.jsx';
import { useCart } from '../context/CartContext.jsx';
import { useStoreStatus } from '../hooks/useStoreStatus.js';
import { formatINR } from '../utils/formatINR.js';

export function ProductDetail() {
  const { slug } = useParams();
  const { addItem } = useCart();
  const { data: storeStatus } = useStoreStatus();

  const { data, isLoading, isError } = useQuery({
    queryKey: ['product', slug],
    queryFn: () => catalogApi.getProductBySlug(slug),
    enabled: Boolean(slug),
  });

  const product = data?.product;
  const variants = product?.variants || [];

  const [selectedVariantId, setSelectedVariantId] = useState(null);
  const [selectedImageIdx, setSelectedImageIdx] = useState(0);
  const [quantity, setQuantity] = useState(1);
  const [customNote, setCustomNote] = useState('');
  const [isAdding, setIsAdding] = useState(false);

  useEffect(() => {
    if (variants.length > 0 && !variants.some((v) => v.id === selectedVariantId)) {
      setSelectedVariantId(variants[0].id);
      setQuantity(1);
    }
  }, [variants, selectedVariantId]);

  if (isLoading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-10 lg:grid-cols-2">
          <div className="aspect-[4/5] animate-pulse rounded-3xl bg-parchment" />
          <div className="space-y-4">
            <div className="h-8 w-1/3 animate-pulse rounded bg-parchment" />
            <div className="h-12 w-3/4 animate-pulse rounded bg-parchment" />
            <div className="h-28 w-full animate-pulse rounded bg-parchment" />
          </div>
        </div>
      </div>
    );
  }

  if (isError || !product) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-20 text-center">
        <h1 className="font-display text-4xl font-bold text-charcoal">Piece not found</h1>
        <p className="mt-2 text-sm text-charcoal-muted">
          This crochet piece may have sold out or been archived.
        </p>
        <Link to="/shop" className="btn-primary mt-6">
          Back to Shop
        </Link>
      </div>
    );
  }

  const isMto = product.fulfillment_type === 'MADE_TO_ORDER';
  const selectedVariant = variants.find((v) => v.id === selectedVariantId) || variants[0] || null;
  const images = Array.isArray(product.images) ? product.images : [];
  const activeImage = images[selectedImageIdx] || null;

  const isPaused = storeStatus && !storeStatus.is_accepting_orders;
  const isMtoFull = isMto && Boolean(storeStatus?.is_mto_capacity_full);
  const rtsAvailable = !isMto ? Number(selectedVariant?.available_qty ?? 0) : null;
  const isOutOfStock = !isMto && rtsAvailable <= 0;
  const maxQty = isMto ? 10 : Math.max(1, rtsAvailable || 1);

  const canAdd = Boolean(selectedVariant) && !isPaused && !isMtoFull && !isOutOfStock;

  let buttonLabel = 'Add to Bag';
  if (isPaused) buttonLabel = 'Store Temporarily Paused';
  else if (isMtoFull) buttonLabel = 'Made-to-Order Batch Full';
  else if (isOutOfStock) buttonLabel = 'Sold Out';

  async function handleAddToCart() {
    if (!canAdd || !selectedVariant) return;
    setIsAdding(true);
    try {
      await addItem({
        product,
        variant: selectedVariant,
        quantity,
        custom_note: isMto ? customNote : '',
      });
    } finally {
      setIsAdding(false);
    }
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <Link
        to="/shop"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-charcoal-muted transition hover:text-terracotta"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Shop
      </Link>

      <div className="mt-6 grid gap-10 lg:grid-cols-12">
        {/* Gallery */}
        <div className="lg:col-span-6">
          <div className="overflow-hidden rounded-3xl border border-sand bg-white">
            <ProductImage
              image={activeImage}
              title={product.title}
              className="aspect-[4/5] w-full"
            />
          </div>
          {images.length > 1 && (
            <div className="mt-3 grid grid-cols-5 gap-2.5">
              {images.map((img, idx) => (
                <button
                  key={`${img.url}-${idx}`}
                  type="button"
                  onClick={() => setSelectedImageIdx(idx)}
                  className={`overflow-hidden rounded-xl border-2 transition ${
                    idx === selectedImageIdx ? 'border-terracotta' : 'border-transparent'
                  }`}
                >
                  <ProductImage image={img} title={product.title} className="aspect-square w-full" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Details */}
        <div className="lg:col-span-6">
          <div className="flex flex-wrap items-center gap-2">
            {product.category?.name && (
              <span className="text-xs font-semibold uppercase tracking-[0.16em] text-sage-dark">
                {product.category.name}
              </span>
            )}
            <span
              className={`rounded-full px-3 py-0.5 text-xs font-medium ${
                isMto ? 'bg-sage text-white' : 'bg-parchment text-charcoal'
              }`}
            >
              {isMto ? 'Made to Order' : 'Ready to Ship'}
            </span>
          </div>

          <h1 className="mt-2 font-display text-4xl font-bold leading-tight text-charcoal sm:text-5xl">
            {product.title}
          </h1>

          <div className="mt-4 flex flex-wrap items-center gap-4">
            <span className="text-2xl font-bold text-charcoal">
              {formatINR(selectedVariant?.price_paise ?? product.base_price_paise)}
            </span>

            {isMto ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-sage-soft px-3 py-1 text-xs font-medium text-sage-dark">
                <Clock className="h-3.5 w-3.5" />
                Ships in ~{product.lead_time_days} days
              </span>
            ) : rtsAvailable === 1 ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-terracotta-soft px-3 py-1 text-xs font-semibold text-terracotta">
                <Sparkles className="h-3.5 w-3.5" />
                Only 1 left — one-of-one!
              </span>
            ) : rtsAvailable > 1 ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-sage-soft px-3 py-1 text-xs font-medium text-sage-dark">
                <Check className="h-3.5 w-3.5" />
                {rtsAvailable} available to ship
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-charcoal/10 px-3 py-1 text-xs font-medium text-charcoal">
                Sold Out
              </span>
            )}
          </div>

          <p className="mt-6 text-sm leading-relaxed text-charcoal-muted sm:text-base">
            {product.description}
          </p>

          {/* Variant Selector */}
          {variants.length > 0 && (
            <div className="mt-8">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-charcoal-muted">
                Select Colour / Size
              </p>
              <div className="mt-3 flex flex-wrap gap-2.5">
                {variants.map((variant) => {
                  const selected = variant.id === selectedVariant?.id;
                  const varOut = !isMto && Number(variant.available_qty ?? 0) <= 0;
                  return (
                    <button
                      key={variant.id}
                      type="button"
                      onClick={() => {
                        setSelectedVariantId(variant.id);
                        setQuantity(1);
                      }}
                      className={`rounded-xl border px-4 py-2.5 text-left text-sm transition ${
                        selected
                          ? 'border-terracotta bg-terracotta-soft/50 text-charcoal ring-1 ring-terracotta'
                          : 'border-sand bg-white text-charcoal hover:border-terracotta/50'
                      } ${varOut ? 'opacity-55' : ''}`}
                    >
                      <span className="block font-medium">
                        {variant.color} · {variant.size}
                      </span>
                      <span className="block text-xs text-charcoal-muted">
                        {formatINR(variant.price_paise)}
                        {varOut ? ' · Sold out' : ''}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Custom Note for MADE_TO_ORDER */}
          {isMto && (
            <div className="mt-6">
              <label
                htmlFor="custom-note"
                className="block text-xs font-semibold uppercase tracking-[0.14em] text-charcoal-muted"
              >
                Custom Colour / Size Note (Optional)
              </label>
              <textarea
                id="custom-note"
                rows={3}
                maxLength={500}
                value={customNote}
                onChange={(e) => setCustomNote(e.target.value)}
                placeholder="e.g. Slight warm cream border, gift wrap message, or sleeve length note…"
                className="input-field mt-2 resize-none"
              />
            </div>
          )}

          {/* Capacity Warning Inline */}
          {(isPaused || isMtoFull) && (
            <div className="mt-6 flex items-start gap-2.5 rounded-2xl border border-terracotta/25 bg-terracotta-soft/60 p-4 text-sm text-charcoal">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-terracotta" />
              <span>
                {isPaused
                  ? storeStatus.pause_message ||
                    'Our studio is paused temporarily. Please check back soon.'
                  : 'Made-to-Order queue is full for this batch. You can still browse Ready-to-Ship pieces!'}
              </span>
            </div>
          )}

          {/* Quantity & Add to Cart */}
          <div className="mt-8 flex flex-wrap items-center gap-4">
            <div className="inline-flex items-center rounded-full border border-sand bg-white">
              <button
                type="button"
                disabled={quantity <= 1 || !canAdd}
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                className="p-3 text-charcoal hover:text-terracotta disabled:opacity-40"
                aria-label="Decrease quantity"
              >
                <Minus className="h-4 w-4" />
              </button>
              <span className="min-w-[36px] text-center text-sm font-semibold">{quantity}</span>
              <button
                type="button"
                disabled={quantity >= maxQty || !canAdd}
                onClick={() => setQuantity((q) => Math.min(maxQty, q + 1))}
                className="p-3 text-charcoal hover:text-terracotta disabled:opacity-40"
                aria-label="Increase quantity"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>

            <button
              type="button"
              disabled={!canAdd || isAdding}
              onClick={handleAddToCart}
              className="btn-primary flex-1 py-3.5 sm:min-w-[240px]"
            >
              <ShoppingBag className="h-4 w-4" />
              {isAdding ? 'Adding…' : buttonLabel}
            </button>
          </div>

          {/* Care Instructions */}
          {product.care_instructions && (
            <div className="mt-10 rounded-2xl border border-sand bg-parchment/50 p-5">
              <h2 className="font-display text-xl font-semibold text-charcoal">
                Care Instructions
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-charcoal-muted">
                {product.care_instructions}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
