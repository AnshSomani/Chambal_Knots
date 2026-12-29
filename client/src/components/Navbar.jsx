import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { LogOut, Menu, ShoppingBag, User, X } from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext.jsx';
import { useCart } from '../context/CartContext.jsx';

export function Navbar() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { user, isAuthenticated, isAdmin, logout } = useAuth();
  const { itemCount, openDrawer } = useCart();
  const navigate = useNavigate();

  const linkClass = ({ isActive }) =>
    `text-sm font-medium transition ${
      isActive ? 'text-terracotta' : 'text-charcoal hover:text-terracotta'
    }`;

  async function handleLogout() {
    await logout();
    toast.success('Signed out');
    setMobileOpen(false);
    navigate('/');
  }

  return (
    <header className="sticky top-0 z-40 border-b border-sand bg-linen/95 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link
          to="/"
          className="flex items-center gap-2.5 text-charcoal"
          onClick={() => setMobileOpen(false)}
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-terracotta text-sm font-bold text-white font-display">
            CK
          </span>
          <div className="leading-none">
            <span className="block font-display text-xl font-bold tracking-tight">
              Chambal Knots
            </span>
            <span className="block text-[10px] uppercase tracking-[0.2em] text-sage-dark">
              Kota · Rajasthan
            </span>
          </div>
        </Link>

        <nav className="hidden items-center gap-7 md:flex">
          <NavLink to="/" end className={linkClass}>
            Home
          </NavLink>
          <NavLink to="/shop" className={linkClass}>
            Shop
          </NavLink>
          {isAuthenticated && (
            <NavLink to="/orders" className={linkClass}>
              Orders
            </NavLink>
          )}
          {isAdmin && (
            <NavLink
              to="/admin"
              className={({ isActive }) =>
                `rounded-full px-3 py-1 text-xs font-semibold transition ${
                  isActive
                    ? 'bg-terracotta text-white'
                    : 'bg-terracotta-soft text-terracotta hover:bg-terracotta hover:text-white'
                }`
              }
            >
              Admin
            </NavLink>
          )}
        </nav>

        <div className="flex items-center gap-2">
          {isAuthenticated ? (
            <div className="hidden items-center gap-2 md:flex">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-parchment px-3 py-1.5 text-xs font-medium text-charcoal">
                <User className="h-3.5 w-3.5 text-terracotta" />
                {user?.name?.split(' ')[0]}
              </span>
              <button
                type="button"
                onClick={handleLogout}
                className="btn-ghost px-3 py-1.5 text-xs"
                title="Sign out"
              >
                <LogOut className="h-4 w-4" />
                Logout
              </button>
            </div>
          ) : (
            <Link to="/login" className="btn-ghost hidden px-3.5 py-2 md:inline-flex">
              Sign In
            </Link>
          )}

          <button
            type="button"
            onClick={openDrawer}
            aria-label={`Open shopping bag (${itemCount} items)`}
            className="relative inline-flex h-10 w-10 items-center justify-center rounded-full border border-sand bg-white text-charcoal transition hover:border-terracotta hover:text-terracotta"
          >
            <ShoppingBag className="h-4 w-4" />
            {itemCount > 0 && (
              <span className="absolute -right-1 -top-1 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-terracotta px-1 text-[10px] font-bold text-white">
                {itemCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-sand bg-white text-charcoal md:hidden"
            aria-label="Toggle menu"
          >
            {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="border-t border-sand bg-linen px-4 py-4 md:hidden">
          <nav className="flex flex-col gap-3">
            <NavLink to="/" end className={linkClass} onClick={() => setMobileOpen(false)}>
              Home
            </NavLink>
            <NavLink to="/shop" className={linkClass} onClick={() => setMobileOpen(false)}>
              Shop
            </NavLink>
            <NavLink to="/cart" className={linkClass} onClick={() => setMobileOpen(false)}>
              Bag ({itemCount})
            </NavLink>
            {isAuthenticated ? (
              <>
                <NavLink to="/orders" className={linkClass} onClick={() => setMobileOpen(false)}>
                  Orders
                </NavLink>
                {isAdmin && (
                  <NavLink to="/admin" className={linkClass} onClick={() => setMobileOpen(false)}>
                    Admin Studio
                  </NavLink>
                )}
                <button
                  type="button"
                  onClick={handleLogout}
                  className="mt-1 inline-flex items-center gap-2 text-left text-sm font-medium text-terracotta"
                >
                  <LogOut className="h-4 w-4" />
                  Sign out ({user?.name?.split(' ')[0]})
                </button>
              </>
            ) : (
              <div className="mt-2 flex gap-2">
                <Link
                  to="/login"
                  className="btn-secondary flex-1 py-2 text-center"
                  onClick={() => setMobileOpen(false)}
                >
                  Sign In
                </Link>
                <Link
                  to="/register"
                  className="btn-primary flex-1 py-2 text-center"
                  onClick={() => setMobileOpen(false)}
                >
                  Register
                </Link>
              </div>
            )}
          </nav>
        </div>
      )}
    </header>
  );
}
