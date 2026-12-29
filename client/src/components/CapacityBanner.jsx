import { AlertCircle, Clock } from 'lucide-react';
import { useStoreStatus } from '../hooks/useStoreStatus.js';

export function CapacityBanner() {
  const { data: status } = useStoreStatus();

  if (!status) return null;

  if (!status.is_accepting_orders) {
    return (
      <div
        role="status"
        className="border-b border-terracotta/20 bg-terracotta text-white"
      >
        <div className="mx-auto flex max-w-7xl items-center justify-center gap-2 px-4 py-2.5 text-center text-xs font-medium sm:text-sm">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>
            {status.pause_message ||
              'Chambal Knots is taking a short studio pause. Orders will reopen soon.'}
          </span>
        </div>
      </div>
    );
  }

  if (status.is_mto_capacity_full) {
    return (
      <div
        role="status"
        className="border-b border-sage/25 bg-sage-soft text-charcoal"
      >
        <div className="mx-auto flex max-w-7xl items-center justify-center gap-2 px-4 py-2.5 text-center text-xs font-medium sm:text-sm">
          <Clock className="h-4 w-4 shrink-0 text-sage-dark" />
          <span>
            Made-to-Order batch full ({status.active_mto_orders}/{status.max_active_mto_orders}) —
            Ready-to-Ship items still available.
          </span>
        </div>
      </div>
    );
  }

  return null;
}
