import { useCallback, useEffect, useState } from 'react';

export interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  readonly userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
  prompt: () => Promise<void>;
}

declare global {
  interface Window {
    __promofocusDeferredPrompt?: BeforeInstallPromptEvent | null;
  }
}

type PromptListener = () => void;

const listeners = new Set<PromptListener>();
let sharedDeferredPrompt: BeforeInstallPromptEvent | null = null;
let sharedIsInstalled = false;
let initializedListeners = false;

function detectStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    window.matchMedia('(display-mode: minimal-ui)').matches ||
    window.matchMedia('(display-mode: window-controls-overlay)').matches ||
    (window.navigator as unknown as { standalone?: boolean }).standalone === true
  );
}

function notifyListeners() {
  listeners.forEach((listener) => listener());
}

function ensureGlobalInstallListeners() {
  if (typeof window === 'undefined' || initializedListeners) return;
  initializedListeners = true;

  sharedIsInstalled = detectStandalone();

  if (window.__promofocusDeferredPrompt) {
    sharedDeferredPrompt = window.__promofocusDeferredPrompt;
  }

  window.addEventListener('beforeinstallprompt', (event: Event) => {
    event.preventDefault();
    const promptEvent = event as BeforeInstallPromptEvent;
    window.__promofocusDeferredPrompt = promptEvent;
    sharedDeferredPrompt = promptEvent;
    notifyListeners();
  });

  window.addEventListener('appinstalled', () => {
    window.__promofocusDeferredPrompt = null;
    sharedDeferredPrompt = null;
    sharedIsInstalled = true;
    notifyListeners();
  });

  const standaloneQuery = window.matchMedia('(display-mode: standalone)');
  const onDisplayModeChange = () => {
    sharedIsInstalled = detectStandalone();
    notifyListeners();
  };
  if (typeof standaloneQuery.addEventListener === 'function') {
    standaloneQuery.addEventListener('change', onDisplayModeChange);
  }
}

ensureGlobalInstallListeners();

export function usePWAInstall() {
  const [, setTick] = useState(0);
  const [isIOS, setIsIOS] = useState(false);
  const [isAndroid, setIsAndroid] = useState(false);

  useEffect(() => {
    ensureGlobalInstallListeners();

    const ua = window.navigator.userAgent.toLowerCase();
    const iosDevice =
      /iphone|ipad|ipod/.test(ua) ||
      (window.navigator.platform === 'MacIntel' &&
        window.navigator.maxTouchPoints > 1);
    setIsIOS(iosDevice);
    setIsAndroid(/android/.test(ua));

    const onUpdate = () => setTick((prev) => prev + 1);
    listeners.add(onUpdate);
    // Sync immediately in case an event arrived between render and effect
    onUpdate();

    return () => {
      listeners.delete(onUpdate);
    };
  }, []);

  const install = useCallback(async (): Promise<
    'accepted' | 'dismissed' | 'unavailable'
  > => {
    const promptEvent =
      sharedDeferredPrompt ?? window.__promofocusDeferredPrompt ?? null;
    if (!promptEvent) {
      return 'unavailable';
    }

    try {
      await promptEvent.prompt();
      const { outcome } = await promptEvent.userChoice;
      // Chromium consumes BeforeInstallPromptEvent after one prompt() call
      sharedDeferredPrompt = null;
      window.__promofocusDeferredPrompt = null;
      if (outcome === 'accepted') {
        sharedIsInstalled = true;
      }
      notifyListeners();
      return outcome;
    } catch {
      sharedDeferredPrompt = null;
      window.__promofocusDeferredPrompt = null;
      notifyListeners();
      return 'unavailable';
    }
  }, []);

  return {
    canPromptInstall: sharedDeferredPrompt !== null,
    isInstalled: sharedIsInstalled,
    isIOS,
    isAndroid,
    install,
  };
}
