import React from 'react';
import { Wifi, WifiOff, X } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

export const OfflineBanner: React.FC = () => {
  const { isOnline, justRecovered, dismissRecovery } = useOnlineStatus();

  if (!isOnline) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="fixed bottom-16 lg:bottom-5 left-4 right-4 sm:left-auto sm:right-6 z-40 max-w-sm rounded-xl border border-amber-500/35 bg-[#12100a]/95 backdrop-blur-xl px-4 py-3 shadow-xl flex items-start gap-3"
      >
        <WifiOff
          className="w-4 h-4 text-amber-400 shrink-0 mt-0.5"
          aria-hidden="true"
        />
        <div className="text-xs leading-relaxed">
          <div className="font-semibold text-amber-200">
            Offline Mode Active
          </div>
          <div className="text-amber-100/80 mt-0.5">
            Timer, tasks, analytics, and local storage continue working normally
            from device cache.
          </div>
        </div>
      </div>
    );
  }

  if (justRecovered) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="fixed bottom-16 lg:bottom-5 left-4 right-4 sm:left-auto sm:right-6 z-40 max-w-sm rounded-xl border border-emerald-500/35 bg-[#0a1410]/95 backdrop-blur-xl px-4 py-3 shadow-xl flex items-center justify-between gap-3"
      >
        <div className="flex items-center gap-2.5 text-xs">
          <Wifi className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
          <span className="font-medium text-emerald-100">
            Connection restored — PromoFocus 3.0 is back online.
          </span>
        </div>
        <button
          type="button"
          onClick={dismissRecovery}
          aria-label="Dismiss connection restored notice"
          className="p-1 text-emerald-300 hover:text-white"
        >
          <X className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      </div>
    );
  }

  return null;
};
