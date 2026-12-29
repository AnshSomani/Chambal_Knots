import { useEffect, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Save } from 'lucide-react';
import toast from 'react-hot-toast';
import { getApiErrorMessage } from '../../api/axios.js';
import { adminApi } from '../../api/services.js';
import { useStoreStatus } from '../../hooks/useStoreStatus.js';

export function AdminSettings() {
  const queryClient = useQueryClient();
  const { data: status, isLoading } = useStoreStatus();

  const [form, setForm] = useState({
    is_accepting_orders: true,
    pause_message: '',
    max_active_mto_orders: '10',
    free_shipping_threshold_inr: '1499',
    flat_shipping_inr: '79',
  });

  useEffect(() => {
    if (!status) return;
    setForm({
      is_accepting_orders: Boolean(status.is_accepting_orders),
      pause_message: status.pause_message || '',
      max_active_mto_orders: String(status.max_active_mto_orders ?? 10),
      free_shipping_threshold_inr: String((status.free_shipping_threshold_paise ?? 149900) / 100),
      flat_shipping_inr: String((status.flat_shipping_paise ?? 7900) / 100),
    });
  }, [status]);

  const saveMutation = useMutation({
    mutationFn: adminApi.updateSettings,
    onSuccess: () => {
      // Immediately invalidate storeStatus cache so CapacityBanner updates across the app
      queryClient.invalidateQueries({ queryKey: ['store', 'status'] });
      toast.success('Store settings updated');
    },
    onError: (err) => {
      toast.error(getApiErrorMessage(err, 'Could not update settings.'));
    },
  });

  function handleSubmit(e) {
    e.preventDefault();
    const maxMto = Number(form.max_active_mto_orders);
    const freeThresholdPaise = Math.round(Number(form.free_shipping_threshold_inr) * 100);
    const flatShippingPaise = Math.round(Number(form.flat_shipping_inr) * 100);

    if (!Number.isInteger(maxMto) || maxMto < 0) {
      toast.error('Max active MTO orders must be 0 or greater.');
      return;
    }
    if (!Number.isFinite(freeThresholdPaise) || freeThresholdPaise < 0) {
      toast.error('Enter a valid free-shipping threshold in ₹.');
      return;
    }
    if (!Number.isFinite(flatShippingPaise) || flatShippingPaise < 0) {
      toast.error('Enter a valid flat shipping rate in ₹.');
      return;
    }

    saveMutation.mutate({
      is_accepting_orders: form.is_accepting_orders,
      pause_message: form.pause_message.trim() || null,
      max_active_mto_orders: maxMto,
      free_shipping_threshold_paise: freeThresholdPaise,
      flat_shipping_paise: flatShippingPaise,
    });
  }

  if (isLoading) {
    return (
      <div className="card-surface p-8 text-center text-sm text-charcoal-muted">
        Loading store settings…
      </div>
    );
  }

  return (
    <div className="card-surface max-w-2xl p-6 sm:p-8">
      <h2 className="font-display text-3xl font-bold text-charcoal">
        Store Capacity & Shipping
      </h2>
      <p className="mt-1 text-sm text-charcoal-muted">
        Changes update the global storefront banner immediately via Redis cache invalidation.
      </p>

      <form onSubmit={handleSubmit} className="mt-6 space-y-6">
        <div className="flex items-start justify-between gap-4 rounded-2xl border border-sand bg-parchment/50 p-4">
          <div>
            <p className="text-sm font-semibold text-charcoal">Accepting New Orders</p>
            <p className="mt-0.5 text-xs text-charcoal-muted">
              Toggle off during studio breaks, festivals, or stocktakes to pause all checkouts.
            </p>
          </div>
          <label className="relative inline-flex cursor-pointer items-center">
            <input
              type="checkbox"
              checked={form.is_accepting_orders}
              onChange={(e) => setForm({ ...form, is_accepting_orders: e.target.checked })}
              className="peer sr-only"
            />
            <div className="h-6 w-11 rounded-full bg-sand transition peer-checked:bg-sage after:absolute after:left-0.5 after:top-0.5 after:h-5 after:w-5 after:rounded-full after:bg-white after:shadow after:transition peer-checked:after:translate-x-5" />
          </label>
        </div>

        <div>
          <label
            htmlFor="pause-message"
            className="mb-1 block text-xs font-semibold uppercase tracking-[0.12em] text-charcoal-muted"
          >
            Pause Banner Message (shown when store is paused)
          </label>
          <input
            id="pause-message"
            type="text"
            maxLength={300}
            value={form.pause_message}
            onChange={(e) => setForm({ ...form, pause_message: e.target.value })}
            placeholder="e.g. Studio closed for Diwali week — orders reopen Monday!"
            className="input-field"
          />
        </div>

        <div>
          <label
            htmlFor="max-mto"
            className="mb-1 block text-xs font-semibold uppercase tracking-[0.12em] text-charcoal-muted"
          >
            Max Active Made-to-Order Orders
          </label>
          <input
            id="max-mto"
            type="number"
            min="0"
            max="500"
            value={form.max_active_mto_orders}
            onChange={(e) => setForm({ ...form, max_active_mto_orders: e.target.value })}
            className="input-field max-w-[180px]"
          />
          <p className="mt-1 text-xs text-charcoal-muted">
            Currently active in queue: <strong>{status?.active_mto_orders ?? 0}</strong>. When
            reached, Made-to-Order Add-to-Cart pauses while Ready-to-Ship remains open.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="free-shipping-inr"
              className="mb-1 block text-xs font-semibold uppercase tracking-[0.12em] text-charcoal-muted"
            >
              Free Shipping Threshold (₹)
            </label>
            <input
              id="free-shipping-inr"
              type="number"
              step="0.01"
              min="0"
              value={form.free_shipping_threshold_inr}
              onChange={(e) => setForm({ ...form, free_shipping_threshold_inr: e.target.value })}
              className="input-field"
            />
          </div>
          <div>
            <label
              htmlFor="flat-shipping-inr"
              className="mb-1 block text-xs font-semibold uppercase tracking-[0.12em] text-charcoal-muted"
            >
              Flat Shipping Fee (₹)
            </label>
            <input
              id="flat-shipping-inr"
              type="number"
              step="0.01"
              min="0"
              value={form.flat_shipping_inr}
              onChange={(e) => setForm({ ...form, flat_shipping_inr: e.target.value })}
              className="input-field"
            />
          </div>
        </div>

        <button type="submit" disabled={saveMutation.isPending} className="btn-primary">
          <Save className="h-4 w-4" />
          {saveMutation.isPending ? 'Saving…' : 'Save Settings'}
        </button>
      </form>
    </div>
  );
}
