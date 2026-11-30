type Provider = {
  configure(webClientId: string): void;
  signIn(): Promise<boolean>;
  requestAccess(): Promise<string | null>;
  accessToken(): Promise<string>;
  signOut(): Promise<void>;
};
export function createMobileAuthorization({
  provider,
  verify,
  onAccessFailure,
}: {
  provider: Provider;
  onAccessFailure?: () => void;
  verify: (token: string) => Promise<void>;
}) {
  let token: string | null = null,
    busy = false;
  function configure(id: string) {
    if (!/^\d+-[a-zA-Z0-9_-]+\.apps\.googleusercontent\.com$/.test(id))
      throw new Error("Choose a valid desktop sync connection first");
    provider.configure(id);
  }
  async function signIn(webClientId: string) {
    if (busy) throw new Error("Wait for the current Google operation");
    busy = true;
    try {
      configure(webClientId);
      if (!(await provider.signIn()))
        return { connected: false, cancelled: true };
      const granted = await provider.requestAccess();
      if (!granted) return { connected: false, cancelled: true };
      await verify(granted);
      return { connected: true };
    } catch {
      throw new Error(
        "Google Drive sign-in failed or was cancelled. Local data and pending edits were retained.",
      );
    } finally {
      busy = false;
    }
  }
  async function accessToken() {
    if (!token)
      throw new Error("Google access requires an explicit sync operation");
    return token;
  }
  async function withAccess<T>(
    webClientId: string,
    operation: () => Promise<T>,
  ): Promise<T> {
    if (busy) throw new Error("Wait for the current Google operation");
    busy = true;
    try {
      configure(webClientId);
      try {
        token = await provider.accessToken();
        await verify(token);
      } catch {
        onAccessFailure?.();
        throw new Error(
          "Google Drive access is unavailable. Sign in again; local data and pending edits were retained.",
        );
      }
      return await operation();
    } finally {
      token = null;
      busy = false;
    }
  }
  async function signOut() {
    if (busy) throw new Error("Wait for the current Google operation");
    await provider.signOut();
    return { connected: false };
  }
  return { signIn, signOut, accessToken, withAccess };
}
