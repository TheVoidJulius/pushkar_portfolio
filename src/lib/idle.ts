/**
 * Resolves once the browser has a quiet moment (or after `timeout` ms at the
 * latest). Heavy, non-urgent work, like starting a 3D renderer, waits for this
 * so it doesn't compete with the first paint and hydration on slow phones.
 */
export function afterIdle(timeout = 1500): Promise<void> {
  return new Promise((resolve) => {
    if (typeof window === "undefined") return resolve();
    if ("requestIdleCallback" in window) window.requestIdleCallback(() => resolve(), { timeout });
    else setTimeout(resolve, 200);
  });
}
