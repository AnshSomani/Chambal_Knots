import { AppError } from '../../middleware/errorHandler.js';
import {
  ARTISAN_SETTINGS_KEY,
  ARTISAN_SETTINGS_TTL_SECONDS,
  CATEGORIES_TTL_SECONDS,
  PRODUCT_DETAIL_TTL_SECONDS,
  PRODUCT_LIST_TTL_SECONDS,
  categoriesKey,
  getCatalogVersion,
  getJson,
  hashQuery,
  productDetailKey,
  productListKey,
  setJson,
} from '../../utils/cache.js';
import * as catalogRepo from './repo.js';

export async function getCategories() {
  const version = await getCatalogVersion();
  const key = categoriesKey(version);
  const cached = await getJson(key);
  if (cached) return { data: cached, cacheStatus: 'HIT' };

  const categories = await catalogRepo.listCategories();
  const payload = { categories };
  await setJson(key, payload, CATEGORIES_TTL_SECONDS);
  return { data: payload, cacheStatus: 'MISS' };
}

export async function getStoreStatus() {
  const cached = await getJson(ARTISAN_SETTINGS_KEY);
  if (cached) return { data: cached, cacheStatus: 'HIT' };

  const row = await catalogRepo.getStoreStatusData();
  if (!row) {
    throw new AppError(503, 'Store settings are not initialized.', 'SETTINGS_MISSING');
  }

  const payload = {
    is_accepting_orders: row.is_accepting_orders,
    pause_message: row.pause_message,
    active_mto_orders: row.active_mto_orders,
    max_active_mto_orders: row.max_active_mto_orders,
    is_mto_capacity_full: row.active_mto_orders >= row.max_active_mto_orders,
    free_shipping_threshold_paise: row.free_shipping_threshold_paise,
    flat_shipping_paise: row.flat_shipping_paise,
  };

  await setJson(ARTISAN_SETTINGS_KEY, payload, ARTISAN_SETTINGS_TTL_SECONDS);
  return { data: payload, cacheStatus: 'MISS' };
}

export async function getProducts(filters) {
  const version = await getCatalogVersion();
  const queryHash = hashQuery(filters);
  const key = productListKey(version, queryHash);
  const cached = await getJson(key);
  if (cached) return { data: cached, cacheStatus: 'HIT' };

  const { rows, total } = await catalogRepo.listProducts(filters);
  const products = rows.map((row) => ({
    id: row.id,
    title: row.title,
    slug: row.slug,
    description: row.description,
    fulfillment_type: row.fulfillment_type,
    lead_time_days: row.lead_time_days,
    base_price_paise: row.base_price_paise,
    min_price_paise: row.min_price_paise,
    max_price_paise: row.max_price_paise,
    images: row.images,
    variant_count: row.variant_count,
    available_qty: row.available_qty,
    in_stock: row.in_stock,
    created_at: row.created_at,
    category: row.category_id
      ? { id: row.category_id, name: row.category_name, slug: row.category_slug }
      : null,
  }));

  const payload = {
    products,
    pagination: {
      page: filters.page,
      limit: filters.limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / filters.limit)),
    },
  };

  await setJson(key, payload, PRODUCT_LIST_TTL_SECONDS);
  return { data: payload, cacheStatus: 'MISS' };
}

export async function getProductBySlug(slug) {
  const key = productDetailKey(slug);
  const cached = await getJson(key);
  if (cached) return { data: cached, cacheStatus: 'HIT' };

  const product = await catalogRepo.findProductBySlug(slug);
  if (!product) {
    throw new AppError(404, 'Product not found.', 'PRODUCT_NOT_FOUND');
  }

  const payload = { product };
  await setJson(key, payload, PRODUCT_DETAIL_TTL_SECONDS);
  return { data: payload, cacheStatus: 'MISS' };
}
