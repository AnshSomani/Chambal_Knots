import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowRight,
  Clock,
  IndianRupee,
  Package,
  PauseCircle,
  PlayCircle,
  ShoppingBag,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { getApiErrorMessage } from '../../api/axios.js';
import { adminApi } from '../../api/services.js';
import { useStoreStatus } from '../../hooks/useStoreStatus.js';
import { formatINR } from '../../utils/formatINR.js';

const REVENUE_STATUSES = new Set(['PAID', 'CRAFTING', 'PACKED', 'SHIPPED', 'DELIVERED']);

export function AdminOverview() {
  const queryClient = useQueryClient();
  const { data: storeStatus } = useStoreStatus();

  const { data: ordersData, isLoading: ordersLoading } = useQuery({
    queryKey: ['admin', 'orders', { status: '', page: 1, limit: 100 }],
    queryFn: () => adminApi.listOrders({ page: 1, limit: 100 }),
  });

  const { data: productsData, isLoading: productsLoading } = useQuery({
    queryKey: ['admin', 'products'],
    queryFn: adminApi.listProducts,
  });

  const togglePauseMutation = useMutation({
    mutationFn: (nextAccepting) =>
      adminApi.updateSettings({ is_accepting_orders: nextAccepting }),
    onSuccess: (_data, nextAccepting) => {
      queryClient.invalidateQueries({ queryKey: ['store', 'status'] });
      toast.success(nextAccepting ? 'Store reopened for orders' : 'Store paused');
    },
    onError: (err) => {
      toast.error(getApiErrorMessage(err, 'Could not update store status.'));
    },
  });

  const orders = ordersData?.orders || [];
  const totalOrdersCount = ordersData?.pagination?.total ?? orders.length;
  const products = productsData?.products || [];

  const totalRevenuePaise = orders.reduce(
    (sum, o) => (REVENUE_STATUSES.has(o.status) ? sum + Number(o.total_paise || 0) : sum),
    0,
  );
  const activeCraftCount = orders.filter((o) =>
    ['PAID', 'CRAFTING', 'PACKED'].includes(o.status),
  ).length;

  const lowStockAlerts = [];
  for (const product of products) {
    if (!product.is_active || product.fulfillment_type !== 'READY_TO_SHIP') continue;
    for (const v of product.variants || []) {
      const available = Math.max(0, Number(v.stock_qty) - Number(v.reserved_qty));
      if (available <= 2) {
        lowStockAlerts.push({
          id: v.id,
          productTitle: product.title,
          sku: v.sku,
          label: `${v.color} · ${v.size}`,
          available,
          reserved: v.reserved_qty,
        });
      }
    }
  }

  const isAccepting = storeStatus?.is_accepting_orders ?? true;
  const activeMto = storeStatus?.active_mto_orders ?? 0;
  const maxMto = storeStatus?.max_active_mto_orders ?? 10;

  return (
    <div className="space-y-6">
      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="card-surface p-5">
          <div className="flex items-center justify-between text-charcoal-muted">
            <span className="text-xs font-semibold uppercase tracking-[0.14em]">Total Revenue</span>
            <IndianRupee className="h-4 w-4 text-terracotta" />
          </div>
          <p className="mt-3 font-display text-3xl font-bold text-charcoal">
            {ordersLoading ? '—' : formatINR(totalRevenuePaise)}
          </p>
          <p className="mt-1 text-xs text-charcoal-muted">PAID through DELIVERED orders</p>
        </div>

        <div className="card-surface p-5">
          <div className="flex items-center justify-between text-charcoal-muted">
            <span className="text-xs font-semibold uppercase tracking-[0.14em]">MTO Queue</span>
            <Clock className="h-4 w-4 text-sage-dark" />
          </div>
          <p className="mt-3 font-display text-3xl font-bold text-charcoal">
            {activeMto} <span className="text-lg font-normal text-charcoal-muted">/ {maxMto}</span>
          </p>
          <p className="mt-1 text-xs text-charcoal-muted">
            {storeStatus?.is_mto_capacity_full
              ? 'Queue full — new MTO paused'
              : `${Math.max(0, maxMto - activeMto)} slots open`}
          </p>
        </div>

        <div className="card-surface p-5">
          <div className="flex items-center justify-between text-charcoal-muted">
            <span className="text-xs font-semibold uppercase tracking-[0.14em]">Total Orders</span>
            <ShoppingBag className="h-4 w-4 text-charcoal" />
          </div>
          <p className="mt-3 font-display text-3xl font-bold text-charcoal">
            {ordersLoading ? '—' : totalOrdersCount}
          </p>
          <p className="mt-1 text-xs text-charcoal-muted">
            {activeCraftCount} active to craft/pack
          </p>
        </div>

        <div className="card-surface p-5">
          <div className="flex items-center justify-between text-charcoal-muted">
            <span className="text-xs font-semibold uppercase tracking-[0.14em]">Low Stock</span>
            <AlertTriangle className="h-4 w-4 text-terracotta" />
          </div>
          <p className="mt-3 font-display text-3xl font-bold text-charcoal">
            {productsLoading ? '—' : lowStockAlerts.length}
          </p>
          <p className="mt-1 text-xs text-charcoal-muted">Ready-to-Ship variants ≤ 2 left</p>
        </div>
      </div>

      {/* Quick Store Pause Control */}
      <div className="card-surface flex flex-col justify-between gap-4 p-6 sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-2">
            <span
              className={`h-2.5 w-2.5 rounded-full ${isAccepting ? 'bg-sage' : 'bg-terracotta'}`}
            />
            <h2 className="font-display text-2xl font-semibold text-charcoal">
              {isAccepting ? 'Store is Accepting Orders' : 'Store is Currently Paused'}
            </h2>
          </div>
          <p className="mt-1 text-sm text-charcoal-muted">
            {isAccepting
              ? 'Customers can place both Ready-to-Ship and open Made-to-Order checkouts.'
              : storeStatus?.pause_message || 'Checkout is temporarily disabled across the storefront.'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={togglePauseMutation.isPending}
            onClick={() => togglePauseMutation.mutate(!isAccepting)}
            className={isAccepting ? 'btn-secondary' : 'btn-primary'}
          >
            {isAccepting ? (
              <>
                <PauseCircle className="h-4 w-4 text-terracotta" />
                Pause Store
              </>
            ) : (
              <>
                <PlayCircle className="h-4 w-4" />
                Resume Orders
              </>
            )}
          </button>
          <Link to="/admin/settings" className="btn-ghost text-xs">
            Full Settings
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>

      {/* Low Stock + Active Orders Preview */}
      <div className="grid gap-6 xl:grid-cols-2">
        <div className="card-surface p-6">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-2xl font-semibold text-charcoal">
              Low-Stock Alerts
            </h2>
            <Link to="/admin/products" className="text-xs font-medium text-terracotta hover:underline">
              Manage Inventory
            </Link>
          </div>
          {lowStockAlerts.length === 0 ? (
            <p className="mt-4 text-sm text-charcoal-muted">
              All Ready-to-Ship variants have healthy stock.
            </p>
          ) : (
            <ul className="mt-4 divide-y divide-sand text-sm">
              {lowStockAlerts.map((item) => (
                <li key={item.id} className="flex items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <p className="truncate font-medium text-charcoal">{item.productTitle}</p>
                    <p className="text-xs text-charcoal-muted">
                      {item.label} · <code>{item.sku}</code>
                    </p>
                  </div>
                  <span
                    className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                      item.available === 0
                        ? 'bg-charcoal text-white'
                        : 'bg-terracotta-soft text-terracotta'
                    }`}
                  >
                    {item.available} left{item.reserved > 0 ? ` (${item.reserved} held)` : ''}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="card-surface p-6">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-2xl font-semibold text-charcoal">Crafting Queue</h2>
            <Link to="/admin/orders" className="text-xs font-medium text-terracotta hover:underline">
              View All Orders
            </Link>
          </div>
          {orders.filter((o) => ['PAID', 'CRAFTING', 'PACKED'].includes(o.status)).length === 0 ? (
            <div className="mt-4 flex items-center gap-3 text-sm text-charcoal-muted">
              <Package className="h-5 w-5 text-sage" />
              No active orders waiting in the queue right now.
            </div>
          ) : (
            <ul className="mt-4 divide-y divide-sand text-sm">
              {orders
                .filter((o) => ['PAID', 'CRAFTING', 'PACKED'].includes(o.status))
                .slice(0, 6)
                .map((order) => (
                  <li key={order.id} className="flex items-center justify-between gap-3 py-3">
                    <div>
                      <p className="font-medium text-charcoal">
                        {order.order_number} · {order.customer_name}
                      </p>
                      <p className="text-xs text-charcoal-muted">
                        {order.items?.length || 0} item(s) · {formatINR(order.total_paise)}
                      </p>
                    </div>
                    <span className="rounded-full bg-sage-soft px-2.5 py-0.5 text-xs font-semibold text-sage-dark">
                      {order.status}
                    </span>
                  </li>
                ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
