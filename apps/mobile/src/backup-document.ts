/** A selected document is backup data, never an internal recovery/cancellation action. */
export function parseBackupDocument(text: string): Record<string,unknown> {
  const value:unknown=JSON.parse(text);
  if(!value||typeof value!=='object'||Array.isArray(value))throw new Error('Select a JSON financial backup object.');
  return value as Record<string,unknown>;
}
