export const pinStorageKey = 'financial-life.app-unlock.pin';
const waitMs = 30_000;
const iterations = 600_000;
type PinRecord = { version: 1; salt: string; verifier: string; lockId: string; failures: number; retryAt: number };
export type UnlockSnapshot = {
  mode: 'loading' | 'setup' | 'locked' | 'unlocked' | 'error';
  covered: boolean;
  visible: boolean;
  busy: boolean;
  error: string;
  retryAt: number;
};
const hex = (bytes: ArrayBuffer) => Array.from(new Uint8Array(bytes), n => n.toString(16).padStart(2, '0')).join('');

/** Local privacy policy. The API remains unauthenticated. */
export function createDesktopUnlock(ports: {
  storage: Pick<Storage, 'getItem' | 'setItem'>;
  crypto: Crypto;
  visible(): boolean;
  now?: () => number;
  exclusive<T>(action: () => Promise<T>): Promise<T>;
}) {
  const now = ports.now ?? (() => Date.now());
  let state: UnlockSnapshot = { mode: 'loading', covered: true, visible: ports.visible(), busy: false, error: '', retryAt: 0 };
  let record: PinRecord | null = null;
  let visible = ports.visible(), hiddenAt: number | null = visible ? null : now();
  let epoch = 0, operation = 0;
  const listeners = new Set<() => void>();
  function update(change: Partial<UnlockSnapshot>) {
    const next = { ...state, ...change };
    next.covered = next.mode !== 'unlocked' || !visible;
    next.visible = visible;
    if (next.covered !== state.covered) epoch++;
    if (Object.keys(next).every(key => next[key as keyof UnlockSnapshot] === state[key as keyof UnlockSnapshot])) return;
    state = next;
    listeners.forEach(listener => listener());
  }
  function fail() {
    operation++;
    update({ mode: 'error', error: 'Could not load or verify app protection. Retry, or follow the PIN recovery steps.' });
  }
  function read(): PinRecord | null {
    const raw = ports.storage.getItem(pinStorageKey);
    if (raw === null) return null;
    const value = JSON.parse(raw) as PinRecord;
    if (!value || value.version !== 1 || !/^[a-f0-9]{32}$/.test(value.salt)
      || !/^[a-f0-9]{64}$/.test(value.verifier) || typeof value.lockId !== 'string' || value.lockId.length !== 36
      || !Number.isInteger(value.failures) || value.failures < 0 || value.failures > 4
      || !Number.isSafeInteger(value.retryAt) || value.retryAt < 0) throw new Error('Invalid PIN setup');
    return value;
  }
  function save(next: PinRecord) {
    ports.storage.setItem(pinStorageKey, JSON.stringify(next));
    record = next;
    update({ retryAt: next.retryAt });
  }
  function refresh() {
    try {
      if (!ports.crypto?.subtle) throw new Error('PIN verification is unavailable');
      const next = read();
      if (state.mode === 'loading' || state.mode === 'error' || next?.lockId !== record?.lockId
        || next?.salt !== record?.salt || next?.verifier !== record?.verifier) {
        operation++;
        record = next;
        update({ mode: next ? 'locked' : 'setup', retryAt: next?.retryAt ?? 0, error: '' });
      } else if (next) {
        record = next;
        update({ retryAt: next.retryAt });
      }
    } catch { fail(); }
  }
  function requestEpoch(): number | null {
    if (state.mode === 'unlocked') refresh();
    return state.mode === 'unlocked' && visible && ports.visible() ? epoch : null;
  }
  async function derive(pin: string, salt: string) {
    const key = await ports.crypto.subtle.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, ['deriveBits']);
    const bytes = Uint8Array.from(salt.match(/../g)!, pair => parseInt(pair, 16));
    return hex(await ports.crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', iterations, salt: bytes }, key, 256));
  }
  const validPin = (pin: string) => /^[0-9]{6}$/.test(pin);
  async function verify(pin: string, current: PinRecord) {
    if (current.retryAt > now()) {
      update({ retryAt: current.retryAt, error: 'Too many attempts. Wait 30 seconds before trying again.' });
      return false;
    }
    if (await derive(pin, current.salt) === current.verifier) return true;
    const failures = current.failures + 1;
    save({ ...current, failures: failures === 5 ? 0 : failures, retryAt: failures === 5 ? now() + waitMs : 0 });
    update({ error: failures === 5 ? 'Too many attempts. Wait 30 seconds before trying again.' : 'Incorrect PIN. Try again.' });
    return false;
  }
  async function submit(kind: 'setup' | 'unlock' | 'change', pin: string, nextPin = '', confirmation = '') {
    if (state.busy || !visible || !ports.visible()) return false;
    refresh();
    if (state.mode === 'error' || kind === 'setup' && state.mode !== 'setup'
      || kind === 'unlock' && state.mode !== 'locked' || kind === 'change' && state.mode !== 'unlocked') return false;
    if (!validPin(pin) || kind !== 'unlock' && !validPin(kind === 'setup' ? pin : nextPin)) {
      update({ error: 'Enter a six-digit PIN.' }); return false;
    }
    if (kind !== 'unlock' && (kind === 'setup' ? pin : nextPin) !== confirmation) {
      update({ error: 'The new PINs do not match.' }); return false;
    }
    const started = operation;
    update({ busy: true, error: '' });
    try {
      return await ports.exclusive(async () => {
        const current = read();
        if (operation !== started || !visible || !ports.visible()) return false;
        if (kind === 'setup' ? current !== null : !current || current.lockId !== record?.lockId || current.verifier !== record?.verifier) {
          refresh(); return false;
        }
        if (kind !== 'setup' && !await verify(pin, current!)) return false;
        if (operation !== started || !visible || !ports.visible()) return false;
        if (kind === 'unlock') {
          save({ ...current!, failures: 0, retryAt: 0 });
          update({ mode: 'unlocked', error: '' });
        } else {
          const salt = hex(ports.crypto.getRandomValues(new Uint8Array(16)).buffer);
          const verifier = await derive(kind === 'setup' ? pin : nextPin, salt);
          if (operation !== started || !visible || !ports.visible()) return false;
          save({ version: 1, salt, verifier, lockId: ports.crypto.randomUUID(), failures: 0, retryAt: 0 });
          operation++;
          update({ mode: kind === 'setup' ? 'unlocked' : 'locked', error: '' });
        }
        return true;
      });
    } catch { fail(); return false; }
    finally { update({ busy: false }); }
  }
  return {
    snapshot: () => state,
    subscribe(listener: () => void) { listeners.add(listener); return () => { listeners.delete(listener); }; },
    initialize: refresh,
    refresh,
    requestEpoch,
    setVisible(value: boolean) {
      if (value === visible) return;
      operation++;
      visible = value;
      if (!value) hiddenAt = now();
      else {
        refresh();
        if (hiddenAt !== null && now() - hiddenAt >= waitMs && state.mode === 'unlocked') update({ mode: 'locked' });
        hiddenAt = null;
      }
      update({});
    },
    setup: (pin: string, confirmation: string) => submit('setup', pin, '', confirmation),
    unlock: (pin: string) => submit('unlock', pin),
    changePin: (current: string, next: string, confirmation: string) => submit('change', current, next, confirmation),
    async lockAll() {
      operation++;
      update({ mode: record ? 'locked' : 'setup', error: '' });
      try {
        await ports.exclusive(async () => {
          const current = read();
          if (current) save({ ...current, lockId: ports.crypto.randomUUID() });
          else refresh();
        });
        return true;
      } catch { fail(); return false; }
    },
    waitForAccess(signal?: AbortSignal): Promise<void> {
      if (signal?.aborted) return Promise.reject(signal.reason);
      if (requestEpoch() !== null) return Promise.resolve();
      return new Promise((resolve, reject) => {
        const finish = () => { unsubscribe(); signal?.removeEventListener('abort', abort); };
        const check = () => { if (requestEpoch() !== null) { finish(); resolve(); } };
        const abort = () => { finish(); reject(signal!.reason); };
        const unsubscribe = this.subscribe(check);
        signal?.addEventListener('abort', abort, { once: true });
        check();
      });
    },
  };
}

export const appUnlock = createDesktopUnlock({
  storage: { getItem: key => localStorage.getItem(key), setItem: (key, value) => localStorage.setItem(key, value) },
  crypto: globalThis.crypto,
  visible: () => typeof document !== 'undefined' && document.visibilityState === 'visible',
  exclusive: action => navigator.locks.request(pinStorageKey, action),
});
