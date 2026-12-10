import React from 'react';
import { AlertTriangle, CheckCircle2, RefreshCw, X } from 'lucide-react';
import { useAppUpdate } from '../hooks/useAppUpdate';

interface UpdateBannerProps {
  hasActiveTimer?: boolean;
}

export const UpdateBanner: React.FC<UpdateBannerProps> = ({
  hasActiveTimer = false,
}) => {
  const {
    appVersion,
    availableVersion,
    bannerVisible,
    isApplying,
    updateError,
    justUpdatedInfo,
    applyUpdateNow,
    dismissForLater,
    clearUpdateError,
    dismissJustUpdatedNotice,
  } = useAppUpdate();

  if (updateError) {
    return (
      <div
        role="alert"
        className="fixed top-20 right-4 left-4 sm:left-auto sm:right-6 z-40 max-w-md rounded-2xl border border-amber-400/40 bg-[#171108]/95 backdrop-blur-xl p-4 shadow-2xl flex items-start gap-3"
      >
        <AlertTriangle
          className="w-4 h-4 text-amber-400 shrink-0 mt-0.5"
          aria-hidden="true"
        />
        <div className="flex-1 min-w-0 space-y-2.5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-xs font-semibold text-amber-100">
                Update Could Not Be Applied
              </p>
              <p className="text-[11px] text-amber-100/85 leading-relaxed mt-0.5">
                {updateError}
              </p>
            </div>
            <button
              type="button"
              onClick={clearUpdateError}
              aria-label="Dismiss update error"
              className="p-1 rounded text-amber-300 hover:text-white"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void applyUpdateNow()}
              disabled={isApplying}
              className="inline-flex items-center gap-1.5 rounded-lg bg-amber-600 hover:bg-amber-500 px-3 py-1.5 text-xs font-semibold text-white transition-colors whitespace-nowrap shrink-0"
            >
              <span>Retry Update</span>
            </button>
            <button
              type="button"
              onClick={clearUpdateError}
              className="px-2.5 py-1.5 rounded-lg text-xs font-medium text-amber-200 hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Keep v{appVersion}
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (bannerVisible) {
    const versionBadgeText =
      availableVersion && availableVersion !== appVersion
        ? `v${appVersion} → v${availableVersion}`
        : `New release ready`;

    return (
      <div
        role="status"
        aria-live="polite"
        className="fixed top-20 right-4 left-4 sm:left-auto sm:right-6 z-40 max-w-md rounded-2xl border border-indigo-400/40 bg-[#0b1020]/95 backdrop-blur-xl p-4 shadow-2xl flex items-start gap-3"
      >
        <RefreshCw
          className={`w-4 h-4 text-indigo-300 shrink-0 mt-0.5 ${
            isApplying ? 'animate-spin' : ''
          }`}
          aria-hidden="true"
        />
        <div className="flex-1 min-w-0 space-y-2.5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-xs font-semibold text-white">
                  Update Available
                </p>
                <span className="text-[11px] font-mono text-indigo-300">
                  {versionBadgeText}
                </span>
              </div>
              <p className="text-[11px] text-slate-300 leading-relaxed mt-0.5">
                {hasActiveTimer
                  ? 'Press Update Now whenever you are ready. Updates are never forced—your running countdown and saved data stay preserved.'
                  : 'A new version is available. Press Update Now to update in place without uninstalling—your sessions, tasks, and settings remain intact.'}
              </p>
            </div>
            <button
              type="button"
              onClick={dismissForLater}
              aria-label="Postpone update for later"
              className="p-1 rounded text-slate-400 hover:text-white"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void applyUpdateNow()}
              disabled={isApplying}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 px-3.5 py-1.5 text-xs font-semibold text-white transition-colors whitespace-nowrap shrink-0"
            >
              <span>{isApplying ? 'Updating...' : 'Update Now'}</span>
            </button>
            <button
              type="button"
              onClick={dismissForLater}
              disabled={isApplying}
              className="px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-300 hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Later
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (justUpdatedInfo) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="fixed top-20 right-4 left-4 sm:left-auto sm:right-6 z-40 max-w-md rounded-2xl border border-emerald-500/40 bg-[#091512]/95 backdrop-blur-xl p-4 shadow-2xl flex items-start gap-3"
      >
        <CheckCircle2
          className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5"
          aria-hidden="true"
        />
        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-xs font-semibold text-emerald-100">
                Updated to PromoFocus v{justUpdatedInfo.toVersion}
              </p>
              <p className="text-[11px] text-emerald-100/80 leading-relaxed mt-0.5">
                Successfully updated from v{justUpdatedInfo.fromVersion}. All
                study sessions, tasks, streaks, and settings were preserved.
              </p>
            </div>
            <button
              type="button"
              onClick={dismissJustUpdatedNotice}
              aria-label="Dismiss update confirmation"
              className="p-1 rounded text-emerald-300 hover:text-white"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  return null;
};
