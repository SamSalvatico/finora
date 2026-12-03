export class TemporarySyncError extends Error {}

export const isTemporaryStatus = (status: number) =>
  status === 408 || status === 429 || status >= 500;

export async function readSyncJson(response: Response) {
  try {
    return await response.json();
  } catch (error) {
    if (error instanceof SyntaxError) throw error;
    throw new TemporarySyncError("Google's response was interrupted. Pending changes were retained.", { cause: error });
  }
}

export async function syncFetch(
  fetcher: (url: string, init?: RequestInit) => Promise<Response>,
  url: string,
  init: RequestInit,
): Promise<Response> {
  try {
    return await fetcher(url, init);
  } catch (error) {
    throw new TemporarySyncError(
      init.signal?.aborted
        ? "Google request timed out. Pending changes were retained."
        : "Could not reach Google. Pending changes were retained.",
      { cause: error },
    );
  }
}
