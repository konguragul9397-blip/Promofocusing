import React, { useEffect, useState } from 'react';
import {
  Bell,
  Check,
  Info,
  PhoneCall,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
} from 'lucide-react';
import { useAppUpdate } from '../hooks/useAppUpdate';
import {
  AndroidCapabilities,
  getAndroidCapabilities,
  openNativePermissionSettings,
} from '../services/androidBridge';
import { StrictFocusPreferences } from '../types/study';

interface StrictFocusSectionProps {
  strictFocus: StrictFocusPreferences;
  isTimerLocked: boolean;
  onUpdateStrictFocus: (
    patch: Partial<StrictFocusPreferences>
  ) => Promise<void>;
}

export const StrictFocusSection: React.FC<StrictFocusSectionProps> = ({
  strictFocus,
  isTimerLocked,
  onUpdateStrictFocus,
}) => {
  const [draft, setDraft] = useState<StrictFocusPreferences>(strictFocus);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [capabilities, setCapabilities] = useState<AndroidCapabilities>(() =>
    getAndroidCapabilities()
  );
  const [notifStatus, setNotifStatus] = useState<string>(() =>
    typeof Notification !== 'undefined' ? Notification.permission : 'unsupported'
  );
  const [updateCheckNote, setUpdateCheckNote] = useState<string | null>(null);

  const {
    appVersion,
    availableVersion,
    updateAvailable,
    isChecking,
    isApplying,
    updateError,
    lastCheckedAt,
    checkForUpdates,
    applyUpdateNow,
    dismissForLater,
  } = useAppUpdate();

  useEffect(() => {
    setDraft(strictFocus);
  }, [strictFocus]);

  const refreshCapabilities = () => {
    setCapabilities(getAndroidCapabilities());
    if (typeof Notification !== 'undefined') {
      setNotifStatus(Notification.permission);
    }
  };

  const handleRequestNotifications = async () => {
    if (capabilities.isNativeAndroidApk) {
      openNativePermissionSettings('notifications');
      return;
    }
    if (typeof Notification === 'undefined') return;
    try {
      const result = await Notification.requestPermission();
      setNotifStatus(result);
    } catch {
      // Ignore permission prompt error
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    await onUpdateStrictFocus(draft);
    setSavedMsg('Strict Focus preferences saved.');
    window.setTimeout(() => setSavedMsg(null), 2600);
  };

  const handleCheckUpdate = async () => {
    setUpdateCheckNote(null);
    const result = await checkForUpdates();
    if (result.error) {
      setUpdateCheckNote(result.error);
      return;
    }
    if (result.hasUpdate) {
      setUpdateCheckNote(
        result.availableVersion
          ? `Update available: v${result.availableVersion}. Press Update Now when ready.`
          : 'A new update is ready. Press Update Now when ready.'
      );
    } else {
      setUpdateCheckNote(`PromoFocus v${appVersion} is up to date.`);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      {/* Left 7 columns: Strict Focus & Call / Emergency Exceptions */}
      <form
        onSubmit={handleSave}
        className="lg:col-span-7 rounded-2xl border border-white/10 bg-[#0b0e17]/82 backdrop-blur-xl p-6 space-y-6"
      >
        <div>
          <h2 className="text-base font-semibold text-white">
            Strict Focus Mode &amp; Safety Exceptions
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Harden focus sessions against distractions while ensuring incoming
            calls and emergency access always remain available.
          </p>
        </div>

        <div className="space-y-4">
          <label className="flex items-start gap-3 cursor-pointer">
            <input
              type="checkbox"
              disabled={isTimerLocked}
              checked={draft.enabled}
              onChange={(e) =>
                setDraft((p) => ({ ...p, enabled: e.target.checked }))
              }
              className="mt-0.5 w-4 h-4 rounded border-white/20 bg-[#06080f] accent-indigo-500"
            />
            <div>
              <span className="block text-xs font-medium text-slate-100">
                Enable Strict Focus Mode by default
              </span>
              <span className="block text-[11px] text-slate-400">
                Activates distraction safeguards, Android pinning/DND helpers
                (when permitted), and timestamped background persistence.
              </span>
            </div>
          </label>

          <label className="flex items-start gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={draft.distractionGuard}
              onChange={(e) =>
                setDraft((p) => ({ ...p, distractionGuard: e.target.checked }))
              }
              className="mt-0.5 w-4 h-4 rounded border-white/20 bg-[#06080f] accent-indigo-500"
            />
            <div>
              <span className="block text-xs font-medium text-slate-100">
                Tab &amp; App Departure Accountability
              </span>
              <span className="block text-[11px] text-slate-400">
                Logs when you switch away from the timer during Strict Focus and
                displays a focus reminder upon returning.
              </span>
            </div>
          </label>

          <label className="flex items-start gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={draft.fullscreenLock}
              onChange={(e) =>
                setDraft((p) => ({ ...p, fullscreenLock: e.target.checked }))
              }
              className="mt-0.5 w-4 h-4 rounded border-white/20 bg-[#06080f] accent-indigo-500"
            />
            <div>
              <span className="block text-xs font-medium text-slate-100">
                Auto-enter Fullscreen on Strict Focus start
              </span>
              <span className="block text-[11px] text-slate-400">
                Hides browser tabs and URL chrome on supported browsers.
              </span>
            </div>
          </label>

          <label className="flex items-start gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={draft.wakeLockEnabled}
              onChange={(e) =>
                setDraft((p) => ({ ...p, wakeLockEnabled: e.target.checked }))
              }
              className="mt-0.5 w-4 h-4 rounded border-white/20 bg-[#06080f] accent-indigo-500"
            />
            <div>
              <span className="block text-xs font-medium text-slate-100">
                Keep screen awake while timer view is open
              </span>
              <span className="block text-[11px] text-slate-400">
                Even if your screen turns off, elapsed time still relies on
                system timestamps so background timers remain accurate.
              </span>
            </div>
          </label>

          <label className="flex items-start gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={draft.backgroundNotifications}
              onChange={(e) =>
                setDraft((p) => ({
                  ...p,
                  backgroundNotifications: e.target.checked,
                }))
              }
              className="mt-0.5 w-4 h-4 rounded border-white/20 bg-[#06080f] accent-indigo-500"
            />
            <div className="flex-1">
              <span className="block text-xs font-medium text-slate-100">
                Background session completion alerts
              </span>
              <span className="block text-[11px] text-slate-400">
                Notify you when a focus session or break finishes while the app
                is minimized or in the background.
              </span>
            </div>
            {notifStatus !== 'granted' && notifStatus !== 'unsupported' && (
              <button
                type="button"
                onClick={() => void handleRequestNotifications()}
                className="inline-flex items-center gap-1 rounded-lg border border-indigo-400/35 bg-indigo-500/15 hover:bg-indigo-500/25 px-2.5 py-1 text-[11px] font-medium text-indigo-100 whitespace-nowrap shrink-0"
              >
                <Bell className="w-3 h-3" aria-hidden="true" />
                <span>Enable</span>
              </button>
            )}
          </label>
        </div>

        {/* Calls & Emergency Exceptions */}
        <div className="pt-4 border-t border-white/10 space-y-4">
          <div className="flex items-center gap-2 text-xs font-semibold text-emerald-300">
            <PhoneCall className="w-4 h-4" aria-hidden="true" />
            <span>Calls &amp; Emergency Access (Always Respected)</span>
          </div>

          <label className="flex items-start gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={draft.allowIncomingCalls}
              onChange={(e) =>
                setDraft((p) => ({
                  ...p,
                  allowIncomingCalls: e.target.checked,
                }))
              }
              className="mt-0.5 w-4 h-4 rounded border-white/20 bg-[#06080f] accent-emerald-500"
            />
            <div>
              <span className="block text-xs font-medium text-slate-100">
                Allow incoming phone calls during Strict Focus
              </span>
              <span className="block text-[11px] text-slate-400">
                Android Do Not Disturb policies explicitly preserve incoming calls
                and repeat callers; Telecom calls are never blocked.
              </span>
            </div>
          </label>

          <label className="flex items-start gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={draft.allowEmergencyAccess}
              onChange={(e) =>
                setDraft((p) => ({
                  ...p,
                  allowEmergencyAccess: e.target.checked,
                }))
              }
              className="mt-0.5 w-4 h-4 rounded border-white/20 bg-[#06080f] accent-emerald-500"
            />
            <div>
              <span className="block text-xs font-medium text-slate-100">
                Keep Emergency Dialer access visible during locked focus
              </span>
              <span className="block text-[11px] text-slate-400">
                Shows a dedicated Emergency Access shortcut during active
                Strict Focus without cancelling your focus session.
              </span>
            </div>
          </label>
        </div>

        {/* Android APK Restriction Options */}
        <div className="pt-4 border-t border-white/10 space-y-3">
          <div className="flex items-center gap-2 text-xs font-semibold text-sky-300">
            <Smartphone className="w-4 h-4" aria-hidden="true" />
            <span>Android 10–16 Companion App Controls</span>
          </div>

          <label className="flex items-start gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={draft.androidScreenPinning}
              onChange={(e) =>
                setDraft((p) => ({
                  ...p,
                  androidScreenPinning: e.target.checked,
                }))
              }
              className="mt-0.5 w-4 h-4 rounded border-white/20 bg-[#06080f] accent-sky-500"
            />
            <div>
              <span className="block text-xs font-medium text-slate-100">
                Prompt Android Screen Pinning in Native APK
              </span>
              <span className="block text-[11px] text-slate-400">
                Uses Android&apos;s official App Pinning API on personal phones
                (user-confirmed; unpinnable by system gesture).
              </span>
            </div>
          </label>

          <label className="flex items-start gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={draft.androidDndSuppression}
              onChange={(e) =>
                setDraft((p) => ({
                  ...p,
                  androidDndSuppression: e.target.checked,
                }))
              }
              className="mt-0.5 w-4 h-4 rounded border-white/20 bg-[#06080f] accent-sky-500"
            />
            <div>
              <span className="block text-xs font-medium text-slate-100">
                Enable Priority Do Not Disturb (with calls allowed)
              </span>
              <span className="block text-[11px] text-slate-400">
                Silences distracting social/game alerts while preserving calls
                and alarms when DND policy access is granted.
              </span>
            </div>
          </label>

          <label className="flex items-start gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={draft.autoResumeAfterBreak}
              onChange={(e) =>
                setDraft((p) => ({
                  ...p,
                  autoResumeAfterBreak: e.target.checked,
                }))
              }
              className="mt-0.5 w-4 h-4 rounded border-white/20 bg-[#06080f] accent-sky-500"
            />
            <div>
              <span className="block text-xs font-medium text-slate-100">
                Automatically resume Strict Focus when Break ends
              </span>
              <span className="block text-[11px] text-slate-400">
                Short and Long Breaks temporarily release restrictions, then
                re-engage Strict Focus Lock as soon as the break completes.
              </span>
            </div>
          </label>
        </div>

        <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs text-emerald-300 font-medium">
            {savedMsg || ''}
          </span>
          <button
            type="submit"
            className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 px-5 py-2.5 text-xs font-semibold text-white transition-colors whitespace-nowrap shrink-0"
          >
            <Check className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Save Strict Focus Settings</span>
          </button>
        </div>
      </form>

      {/* Right 5 columns: Honest Android Privilege Transparency + Updates */}
      <div className="lg:col-span-5 space-y-6">
        <div className="rounded-2xl border border-white/10 bg-[#0b0e17]/82 backdrop-blur-xl p-6 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-white">
              {capabilities.isDeviceOwner ? (
                <ShieldCheck
                  className="w-4 h-4 text-emerald-400"
                  aria-hidden="true"
                />
              ) : (
                <Info className="w-4 h-4 text-sky-400" aria-hidden="true" />
              )}
              <span>Android Restriction Capabilities</span>
            </div>
            <button
              type="button"
              onClick={refreshCapabilities}
              className="text-[11px] text-slate-400 hover:text-white"
            >
              Refresh
            </button>
          </div>

          <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3.5 text-xs space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-slate-400">Current Runtime</span>
              <span className="font-medium text-slate-100">
                {capabilities.isNativeAndroidApk
                  ? `Android APK (API ${capabilities.sdkInt ?? '?'})`
                  : 'Web / PWA Browser'}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-400">Device Privilege Level</span>
              <span className="font-medium text-slate-100">
                {capabilities.isDeviceOwner
                  ? 'Managed Device Owner'
                  : capabilities.isNativeAndroidApk
                  ? 'Personal Device (Standard)'
                  : 'Browser Sandbox'}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-400">Home &amp; Recents Lock Task</span>
              <span
                className={`font-medium ${
                  capabilities.lockTaskState === 'locked' ||
                  capabilities.lockTaskState === 'pinned'
                    ? 'text-emerald-300'
                    : 'text-amber-300'
                }`}
              >
                {capabilities.isNativeAndroidApk
                  ? capabilities.lockTaskState === 'locked'
                    ? 'Active (Full Lock Task)'
                    : capabilities.lockTaskState === 'pinned'
                    ? 'Active (Screen Pinning)'
                    : 'Ready (Not Pinned Yet)'
                  : 'Unavailable in Browser'}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-400">Full System App Locking</span>
              <span
                className={`font-medium ${
                  capabilities.supportsSystemAppLocking
                    ? 'text-emerald-300'
                    : 'text-amber-300'
                }`}
              >
                {capabilities.supportsSystemAppLocking
                  ? 'Available (Device Owner)'
                  : 'Requires Device Owner / MDM'}
              </span>
            </div>
          </div>

          <div className="rounded-xl border border-amber-500/25 bg-amber-950/20 p-3.5 flex items-start gap-2.5 text-[11px] text-amber-100/90 leading-relaxed">
            <ShieldAlert
              className="w-4 h-4 text-amber-400 shrink-0 mt-0.5"
              aria-hidden="true"
            />
            <span>
              On ordinary personal phones (Android 10–16), Android prohibits
              third-party apps from enforcing unbreakable OS-wide app locks
              without enterprise Device Owner privileges. PromoFocus uses
              supported Foreground Services, Priority DND (calls allowed), and
              system Screen Pinning instead.
            </span>
          </div>

          {capabilities.isNativeAndroidApk && (
            <div className="flex flex-wrap gap-2 pt-1">
              <button
                type="button"
                onClick={() => openNativePermissionSettings('dnd')}
                className="px-3 py-1.5 rounded-lg border border-white/10 bg-white/[0.04] hover:bg-white/10 text-[11px] font-medium text-slate-200 transition-colors"
              >
                DND Policy Access
              </button>
              <button
                type="button"
                onClick={() => openNativePermissionSettings('notifications')}
                className="px-3 py-1.5 rounded-lg border border-white/10 bg-white/[0.04] hover:bg-white/10 text-[11px] font-medium text-slate-200 transition-colors"
              >
                Notification Permission
              </button>
              <button
                type="button"
                onClick={() => openNativePermissionSettings('app-pinning')}
                className="px-3 py-1.5 rounded-lg border border-white/10 bg-white/[0.04] hover:bg-white/10 text-[11px] font-medium text-slate-200 transition-colors"
              >
                Screen Pinning Settings
              </button>
            </div>
          )}
        </div>

        {/* Version & Manual Updates Card */}
        <div className="rounded-2xl border border-white/10 bg-[#0b0e17]/82 backdrop-blur-xl p-6 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-semibold text-white">
              <RefreshCw className="w-4 h-4 text-indigo-400" aria-hidden="true" />
              <span>App Version &amp; Manual Updates</span>
            </div>
            <span className="text-xs font-mono text-slate-200 tabular-nums">
              v{appVersion}
            </span>
          </div>

          <p className="text-xs text-slate-400 leading-relaxed">
            Updates are strictly manual and never forced. All saved sessions,
            tasks, subjects, themes, and active timer timestamps remain
            preserved in place without uninstalling.
          </p>

          {lastCheckedAt && (
            <p className="text-[11px] text-slate-500">
              Last checked: {new Date(lastCheckedAt).toLocaleTimeString()}
            </p>
          )}

          {updateAvailable ? (
            <div className="rounded-xl border border-indigo-400/30 bg-indigo-950/30 p-3.5 space-y-2.5">
              <p className="text-xs font-medium text-indigo-100">
                {availableVersion && availableVersion !== appVersion
                  ? `Update Available: v${availableVersion}`
                  : 'Update Available'}
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => void applyUpdateNow()}
                  disabled={isApplying}
                  className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 px-4 py-2 text-xs font-semibold text-white transition-colors whitespace-nowrap shrink-0"
                >
                  <RefreshCw
                    className={`w-3.5 h-3.5 ${isApplying ? 'animate-spin' : ''}`}
                    aria-hidden="true"
                  />
                  <span>{isApplying ? 'Updating...' : 'Update Now'}</span>
                </button>
                <button
                  type="button"
                  onClick={dismissForLater}
                  disabled={isApplying}
                  className="px-3 py-2 rounded-lg border border-white/10 text-xs font-medium text-slate-300 hover:text-white transition-colors"
                >
                  Later
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => void handleCheckUpdate()}
              disabled={isChecking}
              className="inline-flex items-center gap-2 rounded-lg border border-white/15 bg-white/5 hover:bg-white/10 px-4 py-2 text-xs font-medium text-slate-100 transition-colors whitespace-nowrap shrink-0"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${isChecking ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>{isChecking ? 'Checking...' : 'Check for Updates'}</span>
            </button>
          )}

          {updateError && (
            <p className="text-[11px] text-amber-300 leading-relaxed" role="alert">
              {updateError}
            </p>
          )}

          {!updateError && updateCheckNote && (
            <p
              className={`text-[11px] ${
                updateAvailable ? 'text-indigo-300' : 'text-emerald-300'
              }`}
            >
              {updateCheckNote}
            </p>
          )}
        </div>
      </div>
    </div>
  );
};
