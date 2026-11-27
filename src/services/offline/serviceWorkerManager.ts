export type OfflineCacheStatus = 'READY' | 'UPDATING' | 'UNAVAILABLE' | 'ERROR';

export interface OfflineState {
  cacheStatus: OfflineCacheStatus;
  isOnline: boolean;
  errorMessage: string | null;
}

/**
 * Registers the Vite PWA service worker and reports precache / update state
 * without throwing if Service Workers are unavailable (e.g. unit tests).
 */
export async function registerOfflineServiceWorker(
  onUpdate: (state: OfflineState) => void
): Promise<void> {
  const isOnline = typeof navigator !== 'undefined' ? navigator.onLine : true;

  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) {
    onUpdate({
      cacheStatus: 'UNAVAILABLE',
      isOnline,
      errorMessage: 'Service Worker API not supported in this browser.',
    });
    return;
  }

  try {
    const reg = await navigator.serviceWorker.register('/sw.js', { scope: '/' });
    if (reg.active) {
      onUpdate({ cacheStatus: 'READY', isOnline, errorMessage: null });
    } else {
      onUpdate({ cacheStatus: 'UPDATING', isOnline, errorMessage: null });
    }

    reg.addEventListener('updatefound', () => {
      onUpdate({ cacheStatus: 'UPDATING', isOnline: navigator.onLine, errorMessage: null });
      const worker = reg.installing;
      if (!worker) return;
      worker.addEventListener('statechange', () => {
        if (worker.state === 'activated') {
          onUpdate({ cacheStatus: 'READY', isOnline: navigator.onLine, errorMessage: null });
        }
      });
    });

    const readyReg = await navigator.serviceWorker.ready;
    if (readyReg.active) {
      onUpdate({ cacheStatus: 'READY', isOnline: navigator.onLine, errorMessage: null });
    }
  } catch (err) {
    onUpdate({
      cacheStatus: 'ERROR',
      isOnline,
      errorMessage: err instanceof Error ? err.message : 'Service worker registration failed.',
    });
  }
}
