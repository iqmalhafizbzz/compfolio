export const SHADCN_SHA = "055aa6b7837b1808456a24beb4c97a677864aa82";
export const SHADCN_BASE = "apps/v4/registry/bases/base";

export class FetchError extends Error {
  constructor(
    readonly path: string,
    readonly status: number,
  ) {
    super(`Failed to fetch ${path} at ${SHADCN_SHA.slice(0, 7)} (HTTP ${status})`);
    this.name = "FetchError";
  }
}

/** Fetch a file from shadcn-ui/ui at the pinned commit. `path` is relative to the repository root. */
export async function fetchShadcn(path: string): Promise<string> {
  const res = await fetch(`https://raw.githubusercontent.com/shadcn-ui/ui/${SHADCN_SHA}/${path}`, {
    signal: AbortSignal.timeout(30_000),
  });
  if (res.status !== 200) throw new FetchError(path, res.status);
  return res.text();
}
