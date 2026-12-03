export function scheduleAutomaticSync({ active, ready, exchange }: {
  active: () => boolean;
  ready: () => number | null | Promise<number | null>;
  exchange: () => Promise<unknown>;
}) {
  let stopped = false;
  let retryAfter = 0;
  let retryDelay = 30000;
  let observed: number | null = null;
  let timer = setTimeout(check, 3000);

  async function check() {
    try {
      const current = active() ? await ready() : null;
      const settled = current !== null && current === observed;
      observed = current;
      if (!settled || stopped || !active() || Date.now() < retryAfter) return;
      try {
        await exchange();
        retryAfter = 0;
        retryDelay = 30000;
        observed = null;
      } catch {
        retryAfter = Date.now() + retryDelay;
        retryDelay = Math.min(retryDelay * 2, 300000);
      }
    } catch {
      // The next check can read status again if the app loses access during a check.
    } finally {
      if (!stopped) timer = setTimeout(check, 3000);
    }
  }

  return () => {
    stopped = true;
    clearTimeout(timer);
  };
}
