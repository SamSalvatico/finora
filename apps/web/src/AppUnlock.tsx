import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { flushSync } from 'react-dom';
import { appUnlock, pinStorageKey } from './app-unlock.ts';
import './styles.css';

const useUnlock = () => useSyncExternalStore(appUnlock.subscribe, appUnlock.snapshot);

function PinForm({ kind, onCancel }: { kind: 'setup' | 'unlock' | 'change'; onCancel?: () => void }) {
  const state = useUnlock();
  const [pin, setPin] = useState(''), [next, setNext] = useState(''), [confirmation, setConfirmation] = useState('');
  const [now, setNow] = useState(Date.now);
  const remaining = Math.max(0, Math.ceil((state.retryAt - now) / 1000));
  useEffect(() => {
    setNow(Date.now());
    if (state.retryAt <= Date.now()) return;
    const timer = window.setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(timer);
  }, [state.retryAt]);
  useEffect(() => {
    if (!state.visible) { setPin(''); setNext(''); setConfirmation(''); }
  }, [state.visible]);
  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (kind === 'setup') await appUnlock.setup(pin, confirmation);
    else if (kind === 'unlock') await appUnlock.unlock(pin);
    else await appUnlock.changePin(pin, next, confirmation);
    setPin(''); setNext(''); setConfirmation('');
  }
  const field = (label: string, value: string, set: (value: string) => void, current: boolean, focus = false) =>
    <label className="field">{label}<input type="password" inputMode="numeric" pattern="[0-9]{6}" maxLength={6}
      autoComplete={current ? 'current-password' : 'new-password'} value={value} required autoFocus={focus}
      aria-describedby={`${kind}-pin-help`} onChange={event => set(event.target.value)} /></label>;
  return <form className="app-pin-form" aria-label="App PIN" onSubmit={event => void submit(event)}>
    <fieldset disabled={state.busy}>
      {field(kind === 'setup' ? 'New PIN' : kind === 'change' ? 'Current PIN' : 'PIN', pin, setPin, kind !== 'setup', true)}
      {kind === 'change' && field('New PIN', next, setNext, false)}
      {kind !== 'unlock' && field('Confirm new PIN', confirmation, setConfirmation, false)}
      <p className="field-help" id={`${kind}-pin-help`}>{kind === 'unlock' ? 'Enter your six-digit PIN.' : 'Use six digits. This PIN stays in this browser profile.'}</p>
      {state.error && <p className="error-list" role="alert">{state.error}</p>}
      {remaining > 0 && <p role="status">Try again in {remaining} seconds.</p>}
      <div className="form-actions">
        <button className="primary" disabled={remaining > 0} type="submit">{state.busy ? 'Verifying…' : kind === 'setup' ? 'Create PIN' : kind === 'change' ? 'Save PIN' : 'Unlock'}</button>
        {onCancel && <button type="button" onClick={onCancel}>Cancel PIN change</button>}
      </div>
    </fieldset>
  </form>;
}

export function AppUnlock({ children }: { children: ReactNode }) {
  const state = useUnlock();
  const opened = useRef(false);
  if (!state.covered) opened.current = true;
  useLayoutEffect(() => {
    const visibility = () => flushSync(() => appUnlock.setVisible(document.visibilityState === 'visible'));
    const hide = () => flushSync(() => appUnlock.setVisible(false));
    const storage = (event: StorageEvent) => { if (event.key === null || event.key === pinStorageKey) flushSync(() => appUnlock.refresh()); };
    document.addEventListener('visibilitychange', visibility);
    window.addEventListener('pagehide', hide);
    window.addEventListener('pageshow', visibility);
    window.addEventListener('storage', storage);
    appUnlock.initialize();
    return () => {
      document.removeEventListener('visibilitychange', visibility);
      window.removeEventListener('pagehide', hide);
      window.removeEventListener('pageshow', visibility);
      window.removeEventListener('storage', storage);
    };
  }, []);
  useEffect(() => {
    if (!state.covered) window.dispatchEvent(new Event('app-access-resumed'));
  }, [state.covered]);
  return <>
    {opened.current && <div hidden={state.covered} inert={state.covered} style={state.covered ? { display: 'none' } : undefined}>{children}</div>}
    {state.covered && <main className="app-unlock-shell">
      <div className="app-unlock-panel">
        <img className="brand-logo" src="/brand/finora-horizontal-graphite.svg" width="160" height="43" alt="Finora" />
        <h1>{state.mode === 'setup' ? 'Create your PIN' : state.mode === 'error' ? 'App protection unavailable' : state.mode === 'unlocked' ? 'Finora is hidden' : 'Unlock Finora'}</h1>
        {state.mode === 'loading' ? <p role="status">Loading app protection…</p>
          : state.mode === 'error' ? <><p className="error-list" role="alert">{state.error}</p><button onClick={() => appUnlock.initialize()}>Retry app protection</button></>
          : state.mode === 'unlocked' ? <p>Return to this page to continue. Your drafts are retained.</p>
          : <><p>{state.mode === 'setup' ? 'Set a PIN before opening your local financial records.' : 'Your local records are locked. Enter your PIN to continue.'}</p><PinForm key={state.mode} kind={state.mode === 'setup' ? 'setup' : 'unlock'} /></>}
        <p className="field-help app-unlock-help">{state.mode === 'setup' ? 'The PIN controls access through this browser. It does not encrypt your financial database.' : 'Forgot your PIN? Follow the desktop PIN recovery steps in the project documentation.'}</p>
      </div>
    </main>}
  </>;
}

export function AppUnlockSettings() {
  const state = useUnlock();
  const [changing, setChanging] = useState(false);
  useEffect(() => { if (state.covered) setChanging(false); }, [state.covered]);
  return <section aria-labelledby="app-unlock-heading" className="app-unlock-settings">
    <h2 id="app-unlock-heading">App unlock</h2>
    <p>A PIN is required in this browser. Data hides when you leave the page. Unlock is required after 30 seconds away.</p>
    {changing ? <PinForm kind="change" onCancel={() => setChanging(false)} /> : <div className="form-actions">
      <button onClick={() => void appUnlock.lockAll()}>Lock now</button>
      <button onClick={() => setChanging(true)}>Change PIN</button>
    </div>}
    <p className="field-help">Lock now and PIN changes lock every tab for this site. Each tab unlocks separately.</p>
  </section>;
}
