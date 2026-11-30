export type OAuthConfig = { clientId: string; clientSecret?: string };
export type Tokens = { accessToken: string; refreshToken?: string };
type Fetcher = (url: string, init?: RequestInit) => Promise<Response>;
export function authorizeDesktop(
  config: OAuthConfig,
  options?: {
    open?: (url: string) => Promise<unknown>;
    fetcher?: Fetcher;
    timeoutMs?: number;
  },
): Promise<Tokens>;
export function refreshAccessToken(
  config: OAuthConfig,
  refreshToken: string,
  fetcher?: Fetcher,
): Promise<string>;
