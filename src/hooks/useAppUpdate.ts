import { useCallback, useEffect, useState } from 'react';
import { APP_VERSION } from '../constants/appInfo';

const LAST_VERSION_KEY = 'promofocus_v3_last_version';
const PENDING_UPDATE_NOTICE_KEY = 'promofocus_v3_update_completed';

interface PendingUpdateNotice {
  fromVersion: string;
  toVersion: string;
  completedAt: number;
}

export interface JustUpdatedInfo {
  fromVersion: string;
  toVersion: string;
}

type UpdateListener = () => void;

const listeners = new Set<UpdateListener>();
let sharedUpdateAvailable = false;
let sharedBannerDismissed = false;
let sharedAvailableVersion: string | null = null;
let sharedIsApplying = false;
let sharedUpdateError: string | null = null;
let sharedLastCheckedAt: number | null = null;
let sharedJustUpdatedInfo: JustUpdatedInfo | null = null;
let waitingWorker: ServiceWorker | null = null;
let swRegistration: ServiceWorkerRegistration | null = null;
let initialized = false;
let manualUpdateRequested = false;

function notify() {
  listeners.forEach((fn) => fn());
}

export function compareVersions(a: string, b: string): number {
  const pa = a
    .replace(/^v/i, '')
    .split('.')
    .map((n) => parseInt(n, 10) || 0);
  const pb = b
    .replace(/^v/i, '')
    .split('.')
    .map((n) => parseInt(n, 10) || 0);
  const len = Math.max(pa.length, pb.length, 3);
  for (let i = 0; i < len; i += 1) {
    const va = pa[i] ?? 0;
    const vb = pb[i] ?? 0;
    if (va > vb) return 1;
    if (va < vb) return -1;
  }
  return 0;
}

function hydratePostUpdateNotice() {
  if (typeof window === 'undefined' || !window.localStorage) return;

  try {
    const rawNotice = window.localStorage.getItem(PENDING_UPDATE_NOTICE_KEY);
    if (rawNotice) {
      window.localStorage.removeItem(PENDING_UPDATE_NOTICE_KEY);
      const parsed = JSON.parse(rawNotice) as Partial<PendingUpdateNotice>;
      sharedJustUpdatedInfo = {
        fromVersion:
          typeof parsed.fromVersion === 'string' && parsed.fromVersion
            ? parsed.fromVersion
            : 'previous version',
        toVersion: APP_VERSION,
      };
      window.localStorage.setItem(LAST_VERSION_KEY, APP_VERSION);
      return;
    }

    const previousVersion = window.localStorage.getItem(LAST_VERSION_KEY);
    if (previousVersion && previousVersion !== APP_VERSION) {
      sharedJustUpdatedInfo = {
        fromVersion: previousVersion,
        toVersion: APP_VERSION,
      };
    }
    window.localStorage.setItem(LAST_VERSION_KEY, APP_VERSION);
  } catch {
    // Non-fatal if storage is restricted
  }
}

async function fetchRemoteVersion(): Promise<string | null> {
  if (typeof fetch === 'undefined' || (typeof navigator !== 'undefined' && !navigator.onLine)) {
    return null;
  }
  try {
    const response = await fetch(`/version.json?t=${Date.now()}`, {
      cache: 'no-store',
    });
    if (!response.ok) return null;
    const data = (await response.json()) as { version?: unknown };
    if (typeof data.version === 'string' && data.version.trim()) {
      return data.version.trim();
    }
    return null;
  } catch {
    return null;
  }
}

function bindInstallingWorker(worker: ServiceWorker) {
  worker.addEventListener('statechange', () => {
    if (worker.state === 'installed' && navigator.serviceWorker.controller) {
      waitingWorker = worker;
      sharedUpdateAvailable = true;
      sharedBannerDismissed = false;
      sharedUpdateError = null;
      notify();
      void fetchRemoteVersion().then((remoteVersion) => {
        if (remoteVersion && compareVersions(remoteVersion, APP_VERSION) > 0) {
          sharedAvailableVersion = remoteVersion;
          notify();
        }
      });
    } else if (worker.state === 'redundant' && manualUpdateRequested) {
      manualUpdateRequested = false;
      sharedIsApplying = false;
      sharedUpdateError = `Update could not be installed. Keeping your working version (v${APP_VERSION}) with all data intact.`;
      notify();
    }
  });
}

export function setServiceWorkerRegistration(reg: ServiceWorkerRegistration) {
  swRegistration = reg;
  sharedLastCheckedAt = Date.now();

  if (reg.waiting && navigator.serviceWorker.controller) {
    waitingWorker = reg.waiting;
    sharedUpdateAvailable = true;
    notify();
    void fetchRemoteVersion().then((remoteVersion) => {
      if (remoteVersion && compareVersions(remoteVersion, APP_VERSION) > 0) {
        sharedAvailableVersion = remoteVersion;
        notify();
      }
    });
  }

  if (reg.installing) {
    bindInstallingWorker(reg.installing);
  }

  reg.addEventListener('updatefound', () => {
    const newWorker = reg.installing;
    if (!newWorker) return;
    bindInstallingWorker(newWorker);
  });

  notify();
}

export async function probeRemoteUpdateSilently(): Promise<void> {
  const remoteVersion = await fetchRemoteVersion();
  if (remoteVersion && compareVersions(remoteVersion, APP_VERSION) > 0) {
    sharedAvailableVersion = remoteVersion;
    sharedUpdateAvailable = true;
    notify();
  }
}

export function useAppUpdate() {
  const [, setTick] = useState(0);
  const [isChecking, setIsChecking] = useState(false);

  useEffect(() => {
    if (!initialized && typeof window !== 'undefined') {
      initialized = true;
      hydratePostUpdateNotice();

      if ('serviceWorker' in navigator) {
        navigator.serviceWorker
          .getRegistration('/')
          .then((reg) => {
            if (reg) {
              setServiceWorkerRegistration(reg);
            }
          })
          .catch(() => {
            // Ignore when offline
          });
      }
    }

    const onUpdate = () => setTick((t) => t + 1);
    listeners.add(onUpdate);
    onUpdate();
    return () => {
      listeners.delete(onUpdate);
    };
  }, []);

  const checkForUpdates = useCallback(async (): Promise<{
    hasUpdate: boolean;
    availableVersion: string | null;
    error: string | null;
  }> => {
    if (typeof navigator === 'undefined' || !navigator.onLine) {
      sharedLastCheckedAt = Date.now();
      const offlineMsg = `Offline — keeping working version v${APP_VERSION}. Connect to check for updates.`;
      sharedUpdateError = offlineMsg;
      notify();
      return {
        hasUpdate: sharedUpdateAvailable,
        availableVersion: sharedAvailableVersion,
        error: offlineMsg,
      };
    }

    setIsChecking(true);
    sharedUpdateError = null;
    notify();

    try {
      const [remoteVersion, reg] = await Promise.all([
        fetchRemoteVersion(),
        swRegistration
          ? Promise.resolve(swRegistration)
          : typeof navigator !== 'undefined' && 'serviceWorker' in navigator
          ? navigator.serviceWorker.getRegistration('/').catch(() => undefined)
          : Promise.resolve(undefined),
      ]);

      if (remoteVersion && compareVersions(remoteVersion, APP_VERSION) > 0) {
        sharedAvailableVersion = remoteVersion;
        sharedUpdateAvailable = true;
        sharedBannerDismissed = false;
      }

      if (reg) {
        swRegistration = reg;
        await reg.update();
        if (reg.waiting && navigator.serviceWorker.controller) {
          waitingWorker = reg.waiting;
          sharedUpdateAvailable = true;
          sharedBannerDismissed = false;
        }
      }

      sharedLastCheckedAt = Date.now();
      notify();
      return {
        hasUpdate: sharedUpdateAvailable,
        availableVersion: sharedAvailableVersion,
        error: null,
      };
    } catch {
      sharedLastCheckedAt = Date.now();
      const errMsg = `Unable to reach update server. Keeping working version v${APP_VERSION}.`;
      sharedUpdateError = errMsg;
      notify();
      return {
        hasUpdate: sharedUpdateAvailable,
        availableVersion: sharedAvailableVersion,
        error: errMsg,
      };
    } finally {
      setIsChecking(false);
    }
  }, []);

  const applyUpdateNow = useCallback(async () => {
    if (typeof window === 'undefined' || sharedIsApplying) return;

    sharedUpdateError = null;
    sharedIsApplying = true;
    manualUpdateRequested = true;
    notify();

    const failGracefully = (reason: string) => {
      manualUpdateRequested = false;
      sharedIsApplying = false;
      sharedUpdateError = `${reason} Keeping your working version (v${APP_VERSION}) with all data preserved.`;
      notify();
    };

    try {
      if (!('serviceWorker' in navigator)) {
        failGracefully('Background updater is unavailable in this environment.');
        return;
      }

      const reg =
        swRegistration ?? (await navigator.serviceWorker.getRegistration('/'));

      let targetWaiting = waitingWorker ?? reg?.waiting ?? null;

      // If remote version signaled an update before SW finished downloading, fetch SW now
      if (!targetWaiting && reg) {
        swRegistration = reg;
        if (typeof navigator !== 'undefined' && !navigator.onLine) {
          failGracefully('You are offline.');
          return;
        }
        await reg.update();
        targetWaiting = reg.waiting ?? null;

        if (!targetWaiting && reg.installing) {
          const installing = reg.installing;
          targetWaiting = await new Promise<ServiceWorker | null>((resolve) => {
            const timeout = window.setTimeout(() => resolve(reg.waiting), 8000);
            installing.addEventListener('statechange', () => {
              if (installing.state === 'installed') {
                window.clearTimeout(timeout);
                resolve(installing);
              } else if (installing.state === 'redundant') {
                window.clearTimeout(timeout);
                resolve(null);
              }
            });
          });
        }
      }

      if (!targetWaiting) {
        failGracefully('New version package failed to download or is not ready yet.');
        return;
      }

      if (targetWaiting.state === 'redundant') {
        waitingWorker = null;
        failGracefully('The staged update became invalid.');
        return;
      }

      let activated = false;
      let timeoutId: number | undefined;

      const onRedundant = () => {
        if (targetWaiting.state === 'redundant' && !activated) {
          if (timeoutId !== undefined) window.clearTimeout(timeoutId);
          navigator.serviceWorker.removeEventListener('controllerchange', onControllerChange);
          failGracefully('New service worker activation failed.');
        }
      };

      const onControllerChange = () => {
        if (!manualUpdateRequested || activated) return;
        activated = true;
        if (timeoutId !== undefined) window.clearTimeout(timeoutId);
        targetWaiting.removeEventListener('statechange', onRedundant);

        try {
          const notice: PendingUpdateNotice = {
            fromVersion: APP_VERSION,
            toVersion: sharedAvailableVersion ?? APP_VERSION,
            completedAt: Date.now(),
          };
          window.localStorage.setItem(
            PENDING_UPDATE_NOTICE_KEY,
            JSON.stringify(notice)
          );
        } catch {
          // Non-fatal
        }

        window.location.reload();
      };

      navigator.serviceWorker.addEventListener('controllerchange', onControllerChange, {
        once: true,
      });
      targetWaiting.addEventListener('statechange', onRedundant);

      timeoutId = window.setTimeout(() => {
        if (!activated) {
          navigator.serviceWorker.removeEventListener('controllerchange', onControllerChange);
          targetWaiting.removeEventListener('statechange', onRedundant);
          failGracefully('Update activation timed out.');
        }
      }, 5000);

      targetWaiting.postMessage({ type: 'SKIP_WAITING' });
    } catch {
      failGracefully('Update failed unexpectedly.');
    }
  }, []);

  const dismissForLater = useCallback(() => {
    sharedBannerDismissed = true;
    notify();
  }, []);

  const reopenUpdatePrompt = useCallback(() => {
    sharedBannerDismissed = false;
    notify();
  }, []);

  const clearUpdateError = useCallback(() => {
    sharedUpdateError = null;
    notify();
  }, []);

  const dismissJustUpdatedNotice = useCallback(() => {
    sharedJustUpdatedInfo = null;
    notify();
  }, []);

  return {
    appVersion: APP_VERSION,
    availableVersion: sharedAvailableVersion,
    updateAvailable: sharedUpdateAvailable,
    bannerVisible: sharedUpdateAvailable && !sharedBannerDismissed,
    bannerDismissed: sharedBannerDismissed,
    isApplying: sharedIsApplying,
    isChecking,
    updateError: sharedUpdateError,
    lastCheckedAt: sharedLastCheckedAt,
    justUpdatedInfo: sharedJustUpdatedInfo,
    checkForUpdates,
    applyUpdateNow,
    dismissForLater,
    reopenUpdatePrompt,
    clearUpdateError,
    dismissJustUpdatedNotice,
  };
}
