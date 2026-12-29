import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ChevronLeft, ChevronRight, Search, SlidersHorizontal, X } from 'lucide-react';
import { catalogApi } from '../api/services.js';
import { ProductCard } from '../components/ProductCard.jsx';

export function Shop() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [showFilters, setShowFilters] = useState(false);

  const category = searchParams.get('category') || '';
  const fulfillmentType = searchParams.get('fulfillment_type') || '';
  const sort = searchParams.get('sort') || 'newest';
  const page = Math.max(1, Number(searchParams.get('page') || 1));
  const minPriceRupees = searchParams.get('min_price_inr') || '';
  const maxPriceRupees = searchParams.get('max_price_inr') || '';
  const urlSearch = searchParams.get('search') || '';

  const [searchInput, setSearchInput] = useState(urlSearch);

  useEffect(() => {
    setSearchInput(urlSearch);
  }, [urlSearch]);

  useEffect(() => {
    const timer = setTimeout(() => {
      if (searchInput !== urlSearch) {
        updateParam('search', searchInput.trim());
      }
    }, 350);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchInput]);

  function updateParam(key, value) {
    const next = new URLSearchParams(searchParams);
    if (value) {
      next.set(key, String(value));
    } else {
      next.delete(key);
    }
    if (key !== 'page') next.delete('page');
    setSearchParams(next, { replace: true });
  }

  function clearFilters() {
    setSearchInput('');
    setSearchParams({}, { replace: true });
  }

  const queryParams = {
    page,
    limit: 12,
    sort,
    ...(category ? { category } : {}),
    ...(fulfillmentType ? { fulfillment_type: fulfillmentType } : {}),
    ...(urlSearch ? { search: urlSearch } : {}),
    ...(minPriceRupees && Number(minPriceRupees) >= 0
      ? { min_price: Math.round(Number(minPriceRupees) * 100) }
      : {}),
    ...(maxPriceRupees && Number(maxPriceRupees) > 0
      ? { max_price: Math.round(Number(maxPriceRupees) * 100) }
      : {}),
  };

  const { data: categoriesData } = useQuery({
    queryKey: ['categories'],
    queryFn: catalogApi.getCategories,
    staleTime: 5 * 60 * 1000,
  });

  const { data, isLoading, isError } = useQuery({
    queryKey: ['products', queryParams],
    queryFn: () => catalogApi.getProducts(queryParams),
    placeholderData: (prev) => prev,
  });

  const categories = categoriesData?.categories || [];
  const products = data?.products || [];
  const pagination = data?.pagination || { page: 1, total: 0, totalPages: 1 };
  const hasActiveFilters = Boolean(
    category || fulfillmentType || urlSearch || minPriceRupees || maxPriceRupees,
  );

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-col gap-4 border-b border-sand pb-6 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-sage-dark">
            Chambal Knots Catalog
          </p>
          <h1 className="mt-1 font-display text-4xl font-bold text-charcoal sm:text-5xl">
            Handmade Collection
          </h1>
          <p className="mt-1 text-sm text-charcoal-muted">
            {pagination.total} piece{pagination.total === 1 ? '' : 's'} crafted in Kota
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative flex-1 sm:w-64 sm:flex-none">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-charcoal-muted" />
            <input
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search crochet pieces…"
              className="input-field py-2 pl-10 pr-4"
            />
          </div>

          <select
            value={sort}
            onChange={(e) => updateParam('sort', e.target.value)}
            aria-label="Sort products"
            className="input-field w-auto py-2 pr-8"
          >
            <option value="newest">Newest</option>
            <option value="price_asc">Price: Low to High</option>
            <option value="price_desc">Price: High to Low</option>
            <option value="title_asc">Name: A–Z</option>
          </select>

          <button
            type="button"
            onClick={() => setShowFilters((p) => !p)}
            className="btn-secondary px-4 py-2 lg:hidden"
          >
            <SlidersHorizontal className="h-4 w-4" />
            Filters
          </button>
        </div>
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-12">
        {/* Sidebar Filters */}
        <aside className={`lg:col-span-3 ${showFilters ? 'block' : 'hidden lg:block'}`}>
          <div className="card-surface space-y-6 p-5 lg:sticky lg:top-24">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-2xl font-semibold">Filters</h2>
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="inline-flex items-center gap-1 text-xs font-medium text-terracotta hover:underline"
                >
                  <X className="h-3.5 w-3.5" />
                  Clear
                </button>
              )}
            </div>

            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-charcoal-muted">
                Category
              </p>
              <div className="mt-2.5 flex flex-col gap-1">
                <button
                  type="button"
                  onClick={() => updateParam('category', '')}
                  className={`rounded-lg px-3 py-1.5 text-left text-sm transition ${
                    !category
                      ? 'bg-terracotta-soft font-medium text-terracotta'
                      : 'text-charcoal hover:bg-parchment'
                  }`}
                >
                  All Categories
                </button>
                {categories.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => updateParam('category', cat.slug)}
                    className={`rounded-lg px-3 py-1.5 text-left text-sm transition ${
                      category === cat.slug
                        ? 'bg-terracotta-soft font-medium text-terracotta'
                        : 'text-charcoal hover:bg-parchment'
                    }`}
                  >
                    {cat.name}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-charcoal-muted">
                Availability
              </p>
              <div className="mt-2.5 flex flex-col gap-1">
                {[
                  { value: '', label: 'All Pieces' },
                  { value: 'READY_TO_SHIP', label: 'Ready to Ship' },
                  { value: 'MADE_TO_ORDER', label: 'Made to Order' },
                ].map((opt) => (
                  <button
                    key={opt.value || 'all'}
                    type="button"
                    onClick={() => updateParam('fulfillment_type', opt.value)}
                    className={`rounded-lg px-3 py-1.5 text-left text-sm transition ${
                      fulfillmentType === opt.value
                        ? 'bg-sage-soft font-medium text-sage-dark'
                        : 'text-charcoal hover:bg-parchment'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-charcoal-muted">
                Price Range (₹)
              </p>
              <div className="mt-2.5 grid grid-cols-2 gap-2">
                <input
                  type="number"
                  min="0"
                  placeholder="Min ₹"
                  value={minPriceRupees}
                  onChange={(e) => updateParam('min_price_inr', e.target.value)}
                  className="input-field py-2 text-xs"
                />
                <input
                  type="number"
                  min="0"
                  placeholder="Max ₹"
                  value={maxPriceRupees}
                  onChange={(e) => updateParam('max_price_inr', e.target.value)}
                  className="input-field py-2 text-xs"
                />
              </div>
            </div>
          </div>
        </aside>

        {/* Products Grid */}
        <section className="lg:col-span-9">
          {isLoading ? (
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-3">
              {[1, 2, 3, 4, 5, 6].map((n) => (
                <div key={n} className="h-80 animate-pulse rounded-2xl bg-parchment" />
              ))}
            </div>
          ) : isError ? (
            <div className="card-surface p-10 text-center">
              <p className="font-display text-2xl text-charcoal">Could not load products</p>
              <p className="mt-1 text-sm text-charcoal-muted">
                Please make sure the backend API is running and try again.
              </p>
            </div>
          ) : products.length === 0 ? (
            <div className="card-surface p-12 text-center">
              <p className="font-display text-3xl text-charcoal">No pieces match these filters</p>
              <p className="mt-2 text-sm text-charcoal-muted">
                Try clearing a filter or searching for another style.
              </p>
              <button type="button" onClick={clearFilters} className="btn-secondary mt-6">
                Reset Filters
              </button>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-3">
                {products.map((product) => (
                  <ProductCard key={product.id} product={product} />
                ))}
              </div>

              {pagination.totalPages > 1 && (
                <div className="mt-10 flex items-center justify-center gap-3">
                  <button
                    type="button"
                    disabled={page <= 1}
                    onClick={() => updateParam('page', page - 1)}
                    className="btn-secondary px-4 py-2"
                  >
                    <ChevronLeft className="h-4 w-4" />
                    Prev
                  </button>
                  <span className="text-sm text-charcoal-muted">
                    Page <strong className="text-charcoal">{pagination.page}</strong> of{' '}
                    <strong className="text-charcoal">{pagination.totalPages}</strong>
                  </span>
                  <button
                    type="button"
                    disabled={page >= pagination.totalPages}
                    onClick={() => updateParam('page', page + 1)}
                    className="btn-secondary px-4 py-2"
                  >
                    Next
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              )}
            </>
          )}
        </section>
      </div>
    </div>
  );
}
