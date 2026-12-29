import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { getApiErrorMessage } from '../api/axios.js';
import { cartApi } from '../api/services.js';
import { useAuth } from './AuthContext.jsx';

const GUEST_CART_KEY = 'chambal_knots_guest_cart';

const CartContext = createContext(null);

function readGuestCart() {
  try {
    const raw = window.localStorage.getItem(GUEST_CART_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeGuestCart(items) {
  try {
    window.localStorage.setItem(GUEST_CART_KEY, JSON.stringify(items));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

function clearGuestCart() {
  try {
    window.localStorage.removeItem(GUEST_CART_KEY);
  } catch {
    // Ignore
  }
}

function summarizeGuestCart(items) {
  let itemCount = 0;
  let subtotalPaise = 0;
  const normalized = items.map((item) => {
    const lineTotal = Number(item.unit_price_paise) * Number(item.quantity);
    itemCount += Number(item.quantity);
    subtotalPaise += lineTotal;
    return {
      ...item,
      line_total_paise: lineTotal,
    };
  });
  return {
    items: normalized,
    item_count: itemCount,
    subtotal_paise: subtotalPaise,
  };
}

export function CartProvider({ children }) {
  const { user, isAuthenticated, isBootstrapping } = useAuth();
  const [cart, setCart] = useState(() => summarizeGuestCart(readGuestCart()));
  const [isLoading, setIsLoading] = useState(false);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const syncedUserIdRef = useRef(null);

  const openDrawer = useCallback(() => setIsDrawerOpen(true), []);
  const closeDrawer = useCallback(() => setIsDrawerOpen(false), []);

  const refreshCart = useCallback(async () => {
    if (!isAuthenticated) {
      setCart(summarizeGuestCart(readGuestCart()));
      return;
    }
    setIsLoading(true);
    try {
      const data = await cartApi.getCart();
      setCart(data);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Could not load your cart.'));
    } finally {
      setIsLoading(false);
    }
  }, [isAuthenticated]);

  // Safe merge-first sync on authentication:
  // Always POST /api/cart/merge BEFORE GET /api/cart, and only clear localStorage after merge succeeds.
  useEffect(() => {
    if (isBootstrapping) return;

    if (!isAuthenticated || !user?.id) {
      syncedUserIdRef.current = null;
      setCart(summarizeGuestCart(readGuestCart()));
      return;
    }

    if (syncedUserIdRef.current === user.id) return;
    syncedUserIdRef.current = user.id;

    let cancelled = false;

    async function syncAuthenticatedCart() {
      setIsLoading(true);
      try {
        const guestItems = readGuestCart();
        if (guestItems.length > 0) {
          const mergePayload = guestItems.map((item) => ({
            variant_id: item.variant_id,
            quantity: Number(item.quantity),
            ...(item.custom_note ? { custom_note: item.custom_note } : {}),
          }));

          const merged = await cartApi.mergeCart(mergePayload);
          // Only clear localStorage strictly after merge succeeds
          clearGuestCart();

          if (!cancelled) {
            setCart({
              items: merged.items,
              item_count: merged.item_count,
              subtotal_paise: merged.subtotal_paise,
            });
            if (Array.isArray(merged.warnings) && merged.warnings.length > 0) {
              merged.warnings.forEach((warning) => {
                toast(warning, { icon: '⚠️', duration: 5000 });
              });
            }
          }
          return;
        }

        const serverCart = await cartApi.getCart();
        if (!cancelled) {
          setCart(serverCart);
        }
      } catch (err) {
        // Keep localStorage intact so guest items are never lost if merge fails
        syncedUserIdRef.current = null;
        if (!cancelled) {
          toast.error(getApiErrorMessage(err, 'Failed to sync your cart. Your saved items are safe.'));
        }
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    }

    syncAuthenticatedCart();

    return () => {
      cancelled = true;
    };
  }, [isBootstrapping, isAuthenticated, user?.id]);

  const addItem = useCallback(
    async ({ product, variant, quantity = 1, custom_note = '' }) => {
      const trimmedNote = custom_note.trim() || null;

      if (!isAuthenticated) {
        const current = readGuestCart();
        const existingIndex = current.findIndex((i) => i.variant_id === variant.id);
        const existingQty = existingIndex >= 0 ? Number(current[existingIndex].quantity) : 0;
        const nextQty = existingQty + quantity;

        if (product.fulfillment_type === 'READY_TO_SHIP') {
          const available = Number(variant.available_qty ?? 0);
          if (nextQty > available) {
            toast.error(`Only ${available} left for ${product.title} (${variant.color}).`);
            return false;
          }
        } else if (nextQty > 20) {
          toast.error('Maximum 20 units per made-to-order item.');
          return false;
        }

        const nextEntry = {
          variant_id: variant.id,
          product_id: product.id,
          product_title: product.title,
          product_slug: product.slug,
          fulfillment_type: product.fulfillment_type,
          lead_time_days: product.lead_time_days,
          is_active: true,
          sku: variant.sku,
          color: variant.color,
          size: variant.size,
          image: Array.isArray(product.images) && product.images.length > 0 ? product.images[0] : null,
          unit_price_paise: variant.price_paise,
          quantity: nextQty,
          available_qty: variant.available_qty,
          custom_note: trimmedNote ?? (existingIndex >= 0 ? current[existingIndex].custom_note : null),
        };

        const updated =
          existingIndex >= 0
            ? current.map((item, idx) => (idx === existingIndex ? nextEntry : item))
            : [...current, nextEntry];

        writeGuestCart(updated);
        setCart(summarizeGuestCart(updated));
        toast.success(`Added ${product.title} to your bag`);
        openDrawer();
        return true;
      }

      try {
        const data = await cartApi.addItem({
          variant_id: variant.id,
          quantity,
          custom_note: trimmedNote,
        });
        setCart(data);
        toast.success(`Added ${product.title} to your bag`);
        openDrawer();
        return true;
      } catch (err) {
        toast.error(getApiErrorMessage(err, 'Could not add item to bag.'));
        return false;
      }
    },
    [isAuthenticated, openDrawer],
  );

  const updateItem = useCallback(
    async (variantId, fields) => {
      if (!isAuthenticated) {
        const current = readGuestCart();
        const target = current.find((i) => i.variant_id === variantId);
        if (!target) return;

        if (fields.quantity !== undefined && target.fulfillment_type === 'READY_TO_SHIP') {
          const available = Number(target.available_qty ?? 0);
          if (fields.quantity > available) {
            toast.error(`Only ${available} available in stock.`);
            return;
          }
        }

        const updated = current.map((item) =>
          item.variant_id === variantId ? { ...item, ...fields } : item,
        );
        writeGuestCart(updated);
        setCart(summarizeGuestCart(updated));
        return;
      }

      try {
        const data = await cartApi.updateItem(variantId, fields);
        setCart(data);
      } catch (err) {
        toast.error(getApiErrorMessage(err, 'Could not update cart item.'));
      }
    },
    [isAuthenticated],
  );

  const removeItem = useCallback(
    async (variantId) => {
      if (!isAuthenticated) {
        const updated = readGuestCart().filter((i) => i.variant_id !== variantId);
        writeGuestCart(updated);
        setCart(summarizeGuestCart(updated));
        toast.success('Removed from bag');
        return;
      }

      try {
        const data = await cartApi.removeItem(variantId);
        setCart(data);
        toast.success('Removed from bag');
      } catch (err) {
        toast.error(getApiErrorMessage(err, 'Could not remove item.'));
      }
    },
    [isAuthenticated],
  );

  const value = useMemo(
    () => ({
      items: cart.items || [],
      itemCount: cart.item_count || 0,
      subtotalPaise: cart.subtotal_paise || 0,
      isLoading,
      isDrawerOpen,
      openDrawer,
      closeDrawer,
      refreshCart,
      addItem,
      updateItem,
      removeItem,
    }),
    [cart, isLoading, isDrawerOpen, openDrawer, closeDrawer, refreshCart, addItem, updateItem, removeItem],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) {
    throw new Error('useCart must be used within a CartProvider');
  }
  return ctx;
}
