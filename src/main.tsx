import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';

createRoot(document.getElementById('root')!).render(<App />);

// Register offline-shell service worker only in standard web browsers (never inside Capacitor native WebView)
if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  const isCapacitorNative =
    typeof (window as Window & { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor
      ?.isNativePlatform === 'function' &&
    Boolean(
      (window as Window & { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor?.isNativePlatform?.()
    );

  if (!isCapacitorNative && window.location.protocol.startsWith('http')) {
    window.addEventListener('load', () => {
      void navigator.serviceWorker.register('/sw.js').catch(() => undefined);
    });
  }
}
