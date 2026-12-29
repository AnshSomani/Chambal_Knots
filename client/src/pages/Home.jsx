import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, Hand, PackageCheck, Sparkles } from 'lucide-react';
import { catalogApi } from '../api/services.js';
import { ProductCard } from '../components/ProductCard.jsx';
import { useStoreStatus } from '../hooks/useStoreStatus.js';
import { formatINR } from '../utils/formatINR.js';

export function Home() {
  const { data: categoriesData } = useQuery({
    queryKey: ['categories'],
    queryFn: catalogApi.getCategories,
    staleTime: 5 * 60 * 1000,
  });

  const { data: rtsData, isLoading: rtsLoading } = useQuery({
    queryKey: ['products', 'home-rts'],
    queryFn: () =>
      catalogApi.getProducts({
        fulfillment_type: 'READY_TO_SHIP',
        limit: 4,
        sort: 'newest',
      }),
    staleTime: 2 * 60 * 1000,
  });

  const { data: storeStatus } = useStoreStatus();
  const categories = categoriesData?.categories || [];
  const rtsProducts = rtsData?.products || [];
  const freeShippingAt = storeStatus?.free_shipping_threshold_paise ?? 149900;

  return (
    <div>
      {/* Hero */}
      <section className="relative overflow-hidden border-b border-sand bg-parchment/70">
        <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 py-16 sm:px-6 md:py-24 lg:grid-cols-12 lg:px-8">
          <div className="lg:col-span-7">
            <span className="inline-flex items-center gap-2 rounded-full border border-terracotta/25 bg-white px-3.5 py-1 text-xs font-medium text-terracotta">
              <Sparkles className="h-3.5 w-3.5" />
              Handcrafted in Kota, Rajasthan
            </span>
            <h1 className="mt-5 font-display text-5xl font-bold leading-[1.06] tracking-tight text-charcoal sm:text-6xl lg:text-7xl">
              Slow knots, <span className="italic text-terracotta">warm homes.</span>
            </h1>
            <p className="mt-6 max-w-xl text-base leading-relaxed text-charcoal-muted sm:text-lg">
              Chambal Knots creates small-batch, heirloom cotton crochet — one-of-one ready-to-ship
              totes and thoughtful made-to-order pieces stitched patiently by hand.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link to="/shop" className="btn-primary">
                Explore Collection
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link to="/shop?fulfillment_type=READY_TO_SHIP" className="btn-secondary">
                Ready to Ship
              </Link>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="relative mx-auto max-w-md rounded-3xl border border-sand bg-white p-8 shadow-sm">
              <div className="aspect-[4/3] rounded-2xl bg-terracotta-soft/70 p-8 flex flex-col items-center justify-center text-center">
                <svg
                  viewBox="0 0 180 120"
                  className="h-28 w-44"
                  fill="none"
                  xmlns="http://www.w3.org/2000/svg"
                  aria-hidden="true"
                >
                  <circle cx="90" cy="60" r="44" stroke="#B85D3B" strokeWidth="2.5" />
                  <path
                    d="M52 48C78 30 102 30 128 48M48 64C78 46 102 46 132 64M54 80C78 62 102 62 126 80"
                    stroke="#B85D3B"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                  />
                  <path
                    d="M72 20C88 46 88 74 72 100M108 20C92 46 92 74 108 100"
                    stroke="#6B7F6E"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                  />
                </svg>
                <p className="mt-2 font-display text-2xl font-semibold text-charcoal">
                  100% Combed Cotton
                </p>
                <p className="mt-1 text-xs uppercase tracking-[0.18em] text-sage-dark">
                  Finite batches · Zero mass production
                </p>
              </div>
              <div className="mt-5 grid grid-cols-2 gap-3 text-center">
                <div className="rounded-xl bg-linen p-3">
                  <p className="font-display text-2xl font-bold text-terracotta">48 hrs</p>
                  <p className="text-[11px] text-charcoal-muted">Ready-to-ship dispatch</p>
                </div>
                <div className="rounded-xl bg-linen p-3">
                  <p className="font-display text-2xl font-bold text-sage-dark">
                    {formatINR(freeShippingAt)}+
                  </p>
                  <p className="text-[11px] text-charcoal-muted">Free pan-India shipping</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Featured Categories */}
      <section className="mx-auto max-w-7xl px-4 pt-16 sm:px-6 lg:px-8">
        <div className="flex items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-sage-dark">
              Curated Craft
            </p>
            <h2 className="mt-1 font-display text-3xl font-bold text-charcoal sm:text-4xl">
              Shop by Category
            </h2>
          </div>
          <Link
            to="/shop"
            className="hidden items-center gap-1 text-sm font-medium text-terracotta hover:underline sm:inline-flex"
          >
            View all
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {categories.map((cat) => (
            <Link
              key={cat.id}
              to={`/shop?category=${cat.slug}`}
              className="group card-surface flex flex-col justify-between p-5 transition hover:-translate-y-0.5 hover:border-terracotta/50"
            >
              <span className="h-8 w-8 rounded-full bg-parchment font-display text-lg font-bold text-terracotta flex items-center justify-center group-hover:bg-terracotta group-hover:text-white transition">
                {cat.name.charAt(0)}
              </span>
              <span className="mt-6 font-display text-xl font-semibold text-charcoal group-hover:text-terracotta">
                {cat.name}
              </span>
            </Link>
          ))}
        </div>
      </section>

      {/* Ready to Ship Highlights */}
      <section className="mx-auto max-w-7xl px-4 pt-16 sm:px-6 lg:px-8">
        <div className="flex items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-terracotta">
              Limited Stock
            </p>
            <h2 className="mt-1 font-display text-3xl font-bold text-charcoal sm:text-4xl">
              Ready to Ship
            </h2>
          </div>
          <Link
            to="/shop?fulfillment_type=READY_TO_SHIP"
            className="inline-flex items-center gap-1 text-sm font-medium text-terracotta hover:underline"
          >
            See all
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        {rtsLoading ? (
          <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="h-80 animate-pulse rounded-2xl bg-parchment" />
            ))}
          </div>
        ) : (
          <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {rtsProducts.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}
      </section>

      {/* Craft Promise Strip */}
      <section className="mx-auto max-w-7xl px-4 pt-20 sm:px-6 lg:px-8">
        <div className="grid gap-6 rounded-3xl border border-sand bg-white p-8 md:grid-cols-3 md:p-10">
          <div className="flex gap-4">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-terracotta-soft text-terracotta">
              <Hand className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-display text-xl font-semibold text-charcoal">Made by Hand</h3>
              <p className="mt-1 text-sm leading-relaxed text-charcoal-muted">
                No machines, no shortcuts. Every stitch is tension-checked in our Kota studio.
              </p>
            </div>
          </div>
          <div className="flex gap-4">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-sage-soft text-sage-dark">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-display text-xl font-semibold text-charcoal">Custom Notes</h3>
              <p className="mt-1 text-sm leading-relaxed text-charcoal-muted">
                Add sleeve length, colour preference, or gifting notes on Made-to-Order pieces.
              </p>
            </div>
          </div>
          <div className="flex gap-4">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-parchment text-charcoal">
              <PackageCheck className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-display text-xl font-semibold text-charcoal">Tracked Delivery</h3>
              <p className="mt-1 text-sm leading-relaxed text-charcoal-muted">
                Secure plastic-free wrapping with live courier and AWB tracking updates.
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
