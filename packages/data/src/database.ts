/** The synchronous SQLite surface used by shared financial operations. */
export interface Database {
  prepare(sql: string): {
    all(...parameters: any[]): unknown[];
    get(...parameters: any[]): unknown;
    run(...parameters: any[]): { changes: number };
  };
  exec(sql: string): unknown;
  pragma(sql: string, options?: { simple?: boolean }): unknown;
  transaction<T>(operation: () => T): { (): T; immediate(): T };
  close(): void;
}
