import { Suspense, lazy } from 'react';

// project imports
import Loader from './Loader';

// ==============================|| LAZY WITH RETRY ||============================== //

export function lazyWithRetry(importFn) {
  return lazy(async () => {
    const storageKey = 'traceu_chunk_retry_ts';
    const maxAttempts = 3;

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        const mod = await importFn();
        try {
          sessionStorage.removeItem(storageKey);
        } catch {
          // ignore storage errors
        }
        return mod;
      } catch (err) {
        if (attempt < maxAttempts) {
          await new Promise((resolve) => setTimeout(resolve, 350 * attempt));
          continue;
        }

        // Last resort: reload once if we haven't reloaded in the last 10 seconds
        try {
          const lastReload = Number(sessionStorage.getItem(storageKey) || 0);
          if (Date.now() - lastReload > 10000) {
            sessionStorage.setItem(storageKey, String(Date.now()));
            window.location.reload();
            return new Promise(() => {});
          }
        } catch {
          // ignore storage errors
        }
        throw err;
      }
    }
  });
}

// ==============================|| LOADABLE - LAZY LOADING ||============================== //

const Loadable = (Component) => (props) => {
  return (
    <Suspense fallback={<Loader />}>
      <Component {...props} />
    </Suspense>
  );
};

export default Loadable;
