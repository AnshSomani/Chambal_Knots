import { NavLink, Outlet } from 'react-router-dom';
import {
  ClipboardList,
  LayoutDashboard,
  Package,
  Settings,
  ArrowLeft,
} from 'lucide-react';
import { Link } from 'react-router-dom';

const NAV_ITEMS = [
  { to: '/admin', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/admin/orders', label: 'Orders', icon: ClipboardList },
  { to: '/admin/products', label: 'Products', icon: Package },
  { to: '/admin/settings', label: 'Settings', icon: Settings },
];

export function AdminLayout() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-sand pb-5">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-terracotta">
            Artisan Studio
          </p>
          <h1 className="mt-1 font-display text-3xl font-bold text-charcoal sm:text-4xl">
            Chambal Knots Admin
          </h1>
        </div>
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-charcoal-muted hover:text-terracotta"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Storefront
        </Link>
      </div>

      <div className="grid gap-8 lg:grid-cols-12">
        <aside className="lg:col-span-3 xl:col-span-2">
          <nav className="flex gap-2 overflow-x-auto pb-2 lg:sticky lg:top-24 lg:flex-col lg:gap-1 lg:overflow-visible lg:pb-0">
            {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                className={({ isActive }) =>
                  `inline-flex shrink-0 items-center gap-2.5 rounded-xl px-4 py-2.5 text-sm font-medium transition ${
                    isActive
                      ? 'bg-terracotta text-white shadow-sm'
                      : 'border border-sand bg-white text-charcoal hover:border-terracotta/50 hover:text-terracotta lg:border-transparent lg:bg-transparent lg:hover:bg-parchment'
                  }`
                }
              >
                <Icon className="h-4 w-4" />
                {label}
              </NavLink>
            ))}
          </nav>
        </aside>

        <section className="min-w-0 lg:col-span-9 xl:col-span-10">
          <Outlet />
        </section>
      </div>
    </div>
  );
}
