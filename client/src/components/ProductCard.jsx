import { Link } from 'react-router-dom';
import { formatINR } from '../utils/formatINR.js';
import { ProductImage } from './ProductImage.jsx';

export function ProductCard({ product }) {
  const isMto = product.fulfillment_type === 'MADE_TO_ORDER';
  const hasPriceRange =
    product.max_price_paise && product.min_price_paise !== product.max_price_paise;
  const priceLabel = hasPriceRange
    ? `${formatINR(product.min_price_paise)} – ${formatINR(product.max_price_paise)}`
    : formatINR(product.min_price_paise ?? product.base_price_paise);

  const primaryImage = Array.isArray(product.images) ? product.images[0] : null;

  return (
    <Link
      to={`/products/${product.slug}`}
      className="group card-surface flex flex-col overflow-hidden transition hover:-translate-y-0.5 hover:border-terracotta/40 hover:shadow-md"
    >
      <div className="relative">
        <ProductImage image={primaryImage} title={product.title} className="aspect-[4/5] w-full" />
        <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
          <span
            className={`rounded-full px-2.5 py-1 text-[11px] font-medium shadow-sm ${
              isMto
                ? 'bg-sage text-white'
                : 'bg-white/95 text-charcoal backdrop-blur-sm'
            }`}
          >
            {isMto ? 'Made to Order' : 'Ready to Ship'}
          </span>
          {!isMto && product.available_qty === 1 && (
            <span className="rounded-full bg-terracotta px-2.5 py-1 text-[11px] font-medium text-white shadow-sm">
              1-of-1
            </span>
          )}
          {!isMto && product.available_qty === 0 && (
            <span className="rounded-full bg-charcoal/85 px-2.5 py-1 text-[11px] font-medium text-white">
              Sold Out
            </span>
          )}
        </div>
      </div>

      <div className="flex flex-1 flex-col p-4">
        {product.category?.name && (
          <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-sage-dark">
            {product.category.name}
          </p>
        )}
        <h3 className="mt-1 font-display text-xl font-semibold leading-snug text-charcoal group-hover:text-terracotta">
          {product.title}
        </h3>
        <div className="mt-auto flex items-end justify-between gap-2 pt-3">
          <span className="text-sm font-semibold text-charcoal">{priceLabel}</span>
          <span className="text-xs text-charcoal-muted">
            {isMto
              ? `${product.lead_time_days}d lead time`
              : product.available_qty > 0
                ? `${product.available_qty} in stock`
                : 'Restock soon'}
          </span>
        </div>
      </div>
    </Link>
  );
}
