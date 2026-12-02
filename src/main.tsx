import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

if ('serviceWorker' in navigator) {
  window.addEventListener('load', async () => {
    try {
      // Remove legacy service worker (/sw.js) and old caches automatically
      const registrations = await navigator.serviceWorker.getRegistrations();
      for (const reg of registrations) {
        const url = reg.active?.scriptURL || reg.installing?.scriptURL || reg.waiting?.scriptURL || '';
        if (url.endsWith('/sw.js')) {
          await reg.unregister();
        }
      }
      if ('caches' in window) {
        const keys = await caches.keys();
        await Promise.all(keys.filter((k) => k.startsWith('bizerp-pro-')).map((k) => caches.delete(k)));
      }
      await navigator.serviceWorker.register('/service-worker.js', { updateViaCache: 'none' });
    } catch (err) {
      console.warn('ServiceWorker registration skipped:', err);
    }
  });
}

createRoot(document.getElementById('root')!).render(<App />);
