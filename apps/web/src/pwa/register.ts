type ServiceWorkerHost = Pick<Window, "addEventListener" | "navigator">;

/** Production builds only: dev must always reach Vite. */
export function registerServiceWorker(
  target: ServiceWorkerHost = window,
  production: boolean = import.meta.env.PROD,
): void {
  if (!production || typeof target.navigator?.serviceWorker?.register !== "function") return;
  target.addEventListener(
    "load",
    () => {
      const serviceWorker = target.navigator?.serviceWorker;
      if (typeof serviceWorker?.register !== "function") return;
      serviceWorker.register("/sw.js").catch(() => undefined);
    },
    { once: true },
  );
}
