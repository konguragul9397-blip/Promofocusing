import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import {
  probeRemoteUpdateSilently,
  setServiceWorkerRegistration,
} from './hooks/useAppUpdate';
import './index.css';

const UPDATE_INTERVAL_MS = 30 * 60 * 1000;

if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  const swUrl = import.meta.env.PROD ? '/sw.js' : '/dev-sw.js?dev-sw';
  const swType = import.meta.env.PROD ? 'classic' : 'module';

  navigator.serviceWorker
    .register(swUrl, {
      scope: '/',
      type: swType,
      updateViaCache: 'none',
    })
    .then((registration) => {
      setServiceWorkerRegistration(registration);

      const triggerUpdate = () => {
        if (navigator.onLine) {
          void registration.update().catch(() => {
            // Ignore transient offline update check errors
          });
          void probeRemoteUpdateSilently();
        }
      };

      triggerUpdate();
      window.setInterval(triggerUpdate, UPDATE_INTERVAL_MS);
      window.addEventListener('online', triggerUpdate);
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') {
          triggerUpdate();
        }
      });
    })
    .catch(() => {
      // Service worker registration failed cleanly without breaking the app
    });
}

createRoot(document.getElementById('root')!).render(<App />);
