import React, { useState } from 'react';
import {
  CheckCircle2,
  Download,
  Monitor,
  Share,
  Smartphone,
  X,
} from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { APP_NAME } from '../constants/appInfo';
import { isRunningInNativeAndroidApk } from '../services/androidBridge';

interface PWAInstallButtonProps {
  variant?: 'sidebar' | 'header' | 'settings';
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  variant = 'sidebar',
}) => {
  const { canPromptInstall, isInstalled, isIOS, isAndroid, install } =
    usePWAInstall();
  const [showInstructions, setShowInstructions] = useState(false);

  const handleClick = async () => {
    if (canPromptInstall) {
      const outcome = await install();
      if (outcome === 'unavailable') {
        setShowInstructions(true);
      }
    } else {
      setShowInstructions(true);
    }
  };

  // Hide PWA install triggers when running inside native Android APK or already installed PWA
  if (isRunningInNativeAndroidApk()) {
    return null;
  }

  if (isInstalled && variant !== 'settings') {
    return null;
  }

  const buttonNode =
    variant === 'settings' ? (
      isInstalled ? (
        <div className="inline-flex items-center gap-2 rounded-lg border border-emerald-500/30 bg-emerald-950/35 px-3.5 py-2 text-xs font-medium text-emerald-200 whitespace-nowrap shrink-0">
          <CheckCircle2 className="w-4 h-4 text-emerald-400" aria-hidden="true" />
          <span>Installed (Standalone App)</span>
        </div>
      ) : (
        <div className="space-y-2">
          <button
            type="button"
            onClick={() => void handleClick()}
            className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 px-4 py-2 text-xs font-semibold text-white transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Install PromoFocus</span>
          </button>
          <p className="text-[11px] text-slate-400">
            {canPromptInstall
              ? 'Native one-click browser installation is ready.'
              : 'Opens browser-specific install steps if the native prompt is not active.'}
          </p>
        </div>
      )
    ) : variant === 'header' ? (
      <button
        type="button"
        onClick={() => void handleClick()}
        aria-label="Install PromoFocus"
        className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-400/35 bg-indigo-500/15 hover:bg-indigo-500/25 px-3 py-2 text-xs font-medium text-indigo-100 transition-colors whitespace-nowrap shrink-0"
      >
        <Download className="w-3.5 h-3.5" aria-hidden="true" />
        <span className="hidden sm:inline">Install PromoFocus</span>
        <span className="sm:hidden">Install</span>
      </button>
    ) : (
      <button
        type="button"
        onClick={() => void handleClick()}
        className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium text-indigo-200 bg-indigo-600/15 hover:bg-indigo-600/25 border border-indigo-400/25 transition-colors whitespace-nowrap shrink-0"
      >
        <Download className="w-4 h-4 text-indigo-300 shrink-0" aria-hidden="true" />
        <span>Install PromoFocus</span>
      </button>
    );

  return (
    <>
      {buttonNode}

      {showInstructions && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-install-guide-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-sm"
        >
          <div className="w-full max-w-md rounded-2xl border border-white/15 bg-[#0b0e17] p-6 shadow-2xl space-y-5">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2
                  id="pwa-install-guide-title"
                  className="text-base font-semibold text-white"
                >
                  Install {APP_NAME}
                </h2>
                <p className="text-xs text-slate-400 mt-1">
                  Run PromoFocus in its own distraction-free standalone window
                  with full offline study support.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowInstructions(false)}
                aria-label="Close installation instructions"
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <div className="space-y-3 text-xs text-slate-300">
              {isIOS ? (
                <div className="rounded-xl border border-indigo-400/25 bg-indigo-950/25 p-4 space-y-2">
                  <div className="flex items-center gap-2 font-semibold text-white">
                    <Share className="w-4 h-4 text-indigo-400" aria-hidden="true" />
                    <span>iPhone &amp; iPad (Safari)</span>
                  </div>
                  <ol className="list-decimal list-inside space-y-1 text-slate-300 leading-relaxed">
                    <li>Tap the Share icon in the Safari toolbar.</li>
                    <li>Scroll down and tap &ldquo;Add to Home Screen&rdquo;.</li>
                    <li>Tap &ldquo;Add&rdquo; to install {APP_NAME}.</li>
                  </ol>
                </div>
              ) : isAndroid ? (
                <div className="rounded-xl border border-sky-400/25 bg-sky-950/20 p-4 space-y-2.5">
                  <div className="flex items-center gap-2 font-semibold text-white">
                    <Smartphone
                      className="w-4 h-4 text-sky-400"
                      aria-hidden="true"
                    />
                    <span>Android Chrome Installation</span>
                  </div>
                  <ol className="list-decimal list-inside space-y-1.5 text-slate-300 leading-relaxed">
                    <li>
                      Open this site directly in standard{' '}
                      <strong className="text-white">Google Chrome</strong>{' '}
                      (not Incognito or an in-app browser).
                    </li>
                    <li>
                      Tap the Chrome menu (<strong className="text-white">⋮</strong>) in
                      the top-right corner.
                    </li>
                    <li>
                      Tap <strong className="text-white">&ldquo;Install app&rdquo;</strong>{' '}
                      or <strong className="text-white">&ldquo;Add to Home screen&rdquo;</strong>.
                    </li>
                    <li>
                      Choose <strong className="text-white">&ldquo;Install&rdquo;</strong>{' '}
                      when Chrome prompts to confirm.
                    </li>
                  </ol>
                  <p className="text-[11px] text-slate-400 leading-relaxed">
                    If you previously dismissed Chrome&apos;s prompt or just updated
                    the site, reload once so Chrome refreshes the service worker
                    installability check.
                  </p>
                </div>
              ) : (
                <>
                  <div className="rounded-xl border border-white/10 bg-white/[0.03] p-4 space-y-1.5">
                    <div className="flex items-center gap-2 font-semibold text-white">
                      <Monitor
                        className="w-4 h-4 text-indigo-400"
                        aria-hidden="true"
                      />
                      <span>Windows / macOS (Chrome or Edge)</span>
                    </div>
                    <p className="text-slate-300 leading-relaxed">
                      Click the install icon on the right side of the browser
                      address bar, or open the browser menu (⋮) and choose
                      &ldquo;Cast, save, and share&rdquo; &rarr; &ldquo;Install{' '}
                      {APP_NAME}&rdquo;.
                    </p>
                  </div>

                  <div className="rounded-xl border border-white/10 bg-white/[0.03] p-4 space-y-2">
                    <div className="flex items-center gap-2 font-semibold text-white">
                      <Smartphone
                        className="w-4 h-4 text-sky-400"
                        aria-hidden="true"
                      />
                      <span>Android Chrome</span>
                    </div>
                    <ol className="list-decimal list-inside space-y-1 text-slate-300 leading-relaxed">
                      <li>Tap Chrome&apos;s three-dot menu (⋮) in the top-right.</li>
                      <li>
                        Select &ldquo;Install app&rdquo; or &ldquo;Add to Home
                        screen&rdquo; &rarr; &ldquo;Install&rdquo;.
                      </li>
                    </ol>
                  </div>
                </>
              )}
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setShowInstructions(false)}
                className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-xs font-semibold text-white transition-colors"
              >
                Got it
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
