import { APP_VERSION } from '../constants/appInfo';
import { StrictFocusPreferences } from '../types/study';

export type AndroidPrivilegeTier =
  | 'device-owner'
  | 'personal-device'
  | 'web-browser';

export type AndroidLockTaskState = 'locked' | 'pinned' | 'none';

export interface AndroidCapabilities {
  isNativeAndroidApk: boolean;
  androidRelease: string | null;
  sdkInt: number | null;
  isSupportedAndroidVersion: boolean; // Android 10 (API 29) - Android 16 (API 36)
  privilegeTier: AndroidPrivilegeTier;
  isDeviceOwner: boolean;
  lockTaskState: AndroidLockTaskState;
  isLockTaskActive: boolean;
  supportsSystemAppLocking: boolean;
  supportsScreenPinning: boolean;
  hasDndPolicyAccess: boolean;
  hasNotificationPermission: boolean;
  hasUsageStatsAccess: boolean;
  hasOverlayPermission: boolean;
  apkVersionName: string;
}

export interface HonestLockStatus {
  isOsNavigationLocked: boolean;
  isBackButtonProtected: boolean;
  headline: string;
  explanation: string;
}

export interface NativeAndroidBridgeInterface {
  getCapabilitiesJson: () => string;
  startFocusLockService: (
    sessionId: string,
    endTimeMs: number,
    subjectName: string,
    configJson: string
  ) => void;
  startBreakReleaseService?: (endTimeMs: number, breakLabel: string) => void;
  stopFocusLockService: () => void;
  requestScreenPinning: () => boolean;
  stopScreenPinning: () => void;
  openEmergencyDialer: () => void;
  openPermissionSettings: (kind: string) => void;
  getLockedBackPressCount?: () => number;
}

declare global {
  interface Window {
    PromoFocusAndroid?: NativeAndroidBridgeInterface;
  }
}

export function isRunningInNativeAndroidApk(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.PromoFocusAndroid !== 'undefined'
  );
}

export function getAndroidCapabilities(): AndroidCapabilities {
  if (typeof window !== 'undefined' && window.PromoFocusAndroid) {
    try {
      const parsed = JSON.parse(
        window.PromoFocusAndroid.getCapabilitiesJson()
      ) as Partial<AndroidCapabilities>;
      const sdk = typeof parsed.sdkInt === 'number' ? parsed.sdkInt : null;
      const lockTaskState: AndroidLockTaskState =
        parsed.lockTaskState === 'locked' || parsed.lockTaskState === 'pinned'
          ? parsed.lockTaskState
          : 'none';
      const isLockTaskActive =
        Boolean(parsed.isLockTaskActive) || lockTaskState !== 'none';

      return {
        isNativeAndroidApk: true,
        androidRelease: parsed.androidRelease ?? null,
        sdkInt: sdk,
        isSupportedAndroidVersion: sdk === null ? true : sdk >= 29 && sdk <= 36,
        privilegeTier: parsed.isDeviceOwner ? 'device-owner' : 'personal-device',
        isDeviceOwner: Boolean(parsed.isDeviceOwner),
        lockTaskState,
        isLockTaskActive,
        supportsSystemAppLocking: Boolean(parsed.isDeviceOwner),
        supportsScreenPinning: sdk === null ? true : sdk >= 29,
        hasDndPolicyAccess: Boolean(parsed.hasDndPolicyAccess),
        hasNotificationPermission: Boolean(parsed.hasNotificationPermission),
        hasUsageStatsAccess: Boolean(parsed.hasUsageStatsAccess),
        hasOverlayPermission: Boolean(parsed.hasOverlayPermission),
        apkVersionName: parsed.apkVersionName ?? APP_VERSION,
      };
    } catch {
      return {
        isNativeAndroidApk: true,
        androidRelease: null,
        sdkInt: null,
        isSupportedAndroidVersion: true,
        privilegeTier: 'personal-device',
        isDeviceOwner: false,
        lockTaskState: 'none',
        isLockTaskActive: false,
        supportsSystemAppLocking: false,
        supportsScreenPinning: true,
        hasDndPolicyAccess: false,
        hasNotificationPermission: false,
        hasUsageStatsAccess: false,
        hasOverlayPermission: false,
        apkVersionName: APP_VERSION,
      };
    }
  }

  const ua = typeof navigator !== 'undefined' ? navigator.userAgent.toLowerCase() : '';
  const isAndroidBrowser = /android/.test(ua);
  return {
    isNativeAndroidApk: false,
    androidRelease: isAndroidBrowser ? 'Browser on Android' : null,
    sdkInt: null,
    isSupportedAndroidVersion: isAndroidBrowser,
    privilegeTier: 'web-browser',
    isDeviceOwner: false,
    lockTaskState: 'none',
    isLockTaskActive: false,
    supportsSystemAppLocking: false,
    supportsScreenPinning: false,
    hasDndPolicyAccess: false,
    hasNotificationPermission:
      typeof Notification !== 'undefined' && Notification.permission === 'granted',
    hasUsageStatsAccess: false,
    hasOverlayPermission: false,
    apkVersionName: APP_VERSION,
  };
}

export function describeHonestLockStatus(
  caps: AndroidCapabilities
): HonestLockStatus {
  if (!caps.isNativeAndroidApk) {
    return {
      isOsNavigationLocked: false,
      isBackButtonProtected: true,
      headline: 'Web / PWA Mode — Device Home & Recent Apps Cannot Be Locked',
      explanation:
        'Browsers cannot block your phone’s Home button, Recent Apps switcher, or third-party apps. Timer controls stay locked, Back gestures and tab departures are guarded, and Android Lock Task requires the native Android APK.',
    };
  }

  if (caps.lockTaskState === 'locked') {
    return {
      isOsNavigationLocked: true,
      isBackButtonProtected: true,
      headline: 'Full Android Lock Task Active (Home & Recents Locked)',
      explanation:
        'Device Owner Lock Task Mode is locking Home, Recent Apps, and Back navigation at the OS level while keeping phone calls and Emergency Dialer access available.',
    };
  }

  if (caps.lockTaskState === 'pinned') {
    return {
      isOsNavigationLocked: true,
      isBackButtonProtected: true,
      headline: 'Android Screen Pinning Active (Home & Recents Blocked)',
      explanation:
        'Native Screen Pinning is blocking Back, Home, and Recent Apps while pinned. On personal phones Android still permits unpinning via the system touch-and-hold gesture.',
    };
  }

  return {
    isOsNavigationLocked: false,
    isBackButtonProtected: true,
    headline: 'Android Screen Pinning Not Active — Home & Recents Remain Unlocked',
    explanation:
      'Back button exits are blocked inside PromoFocus, but Home and Recent Apps are NOT blocked because Screen Pinning was declined or disabled in Android Security settings.',
  };
}

export function startNativeFocusLock(
  sessionId: string,
  endTimeMs: number,
  subjectName: string,
  strictConfig: StrictFocusPreferences
): void {
  if (typeof window === 'undefined' || !window.PromoFocusAndroid) return;
  try {
    window.PromoFocusAndroid.startFocusLockService(
      sessionId,
      endTimeMs,
      subjectName || 'Focus Session',
      JSON.stringify(strictConfig)
    );
  } catch {
    // Non-fatal in case native call is unavailable
  }
}

export function releaseNativeRestrictionsForBreak(
  endTimeMs: number,
  breakLabel: string
): void {
  if (typeof window === 'undefined' || !window.PromoFocusAndroid) return;
  try {
    if (window.PromoFocusAndroid.startBreakReleaseService) {
      window.PromoFocusAndroid.startBreakReleaseService(endTimeMs, breakLabel);
    } else {
      window.PromoFocusAndroid.stopFocusLockService();
    }
  } catch {
    // Non-fatal
  }
}

export function stopNativeFocusLock(): void {
  if (typeof window === 'undefined' || !window.PromoFocusAndroid) return;
  try {
    window.PromoFocusAndroid.stopFocusLockService();
  } catch {
    // Non-fatal
  }
}

export function requestNativeScreenPinning(): boolean {
  if (typeof window === 'undefined' || !window.PromoFocusAndroid) return false;
  try {
    return window.PromoFocusAndroid.requestScreenPinning();
  } catch {
    return false;
  }
}

export function openNativeEmergencyDialer(): boolean {
  if (typeof window === 'undefined') return false;
  if (window.PromoFocusAndroid) {
    try {
      window.PromoFocusAndroid.openEmergencyDialer();
      return true;
    } catch {
      return false;
    }
  }
  return false;
}

export function openNativePermissionSettings(
  kind: 'dnd' | 'usage' | 'overlay' | 'notifications' | 'app-pinning'
): boolean {
  if (typeof window === 'undefined' || !window.PromoFocusAndroid) return false;
  try {
    window.PromoFocusAndroid.openPermissionSettings(kind);
    return true;
  } catch {
    return false;
  }
}
