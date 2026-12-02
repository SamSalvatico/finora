import { createContext, useContext } from 'react';
import type { UnlockSnapshot } from './app-unlock';

export type UnlockSettings = Pick<UnlockSnapshot, 'enabled' | 'busy' | 'error' | 'covered'> & {
  setEnabled(enabled: boolean): Promise<void>;
};
export const AppUnlockContext = createContext<UnlockSettings | null>(null);
export function useAppUnlock() {
  const context = useContext(AppUnlockContext);
  if (!context) throw new Error('App unlock settings need AppUnlock.');
  return context;
}
