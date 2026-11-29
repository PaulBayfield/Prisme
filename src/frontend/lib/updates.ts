"use server";

// "Is a newer Prisme out?" - shown in Settings -> About, same contract as
// the update check in every other *.bayfield.dev app. The frontend isn't
// published as GitHub releases (only the browser extension is), so the
// latest version is the one in src/frontend/package.json on main - which is
// exactly what CI builds into the prisme-frontend image.
//
// Runs on the server: the page CSP only allows connect-src 'self', and one
// cached answer serves every open tab. Cached 6h, 10 min after a failure,
// with concurrent callers sharing one in-flight request.

const REPO = "PaulBayfield/Prisme";
const PACKAGE_URL = `https://api.github.com/repos/${REPO}/contents/src/frontend/package.json?ref=main`;
const FETCH_TIMEOUT_MS = 10_000;
const CACHE_MS = 6 * 60 * 60 * 1000;
const ERROR_CACHE_MS = 10 * 60 * 1000;

export interface UpdateStatus {
  current: string;
  latest: string | null;
  available: boolean;
  releasesUrl: string;
  checkedAt: string;
  error?: string;
}

const RELEASES_URL = `https://github.com/${REPO}/commits/main/src/frontend`;

let cached: { status: UpdateStatus; expiresAt: number } | null = null;
let pending: Promise<UpdateStatus> | null = null;

function currentVersion(): string {
  return process.env.NEXT_PUBLIC_APP_VERSION || "dev";
}

// Numeric, segment-by-segment: "v0.10.0" > "0.9.1".
function compareVersions(a: string, b: string): number {
  const parse = (v: string) => v.replace(/^v/i, "").split(/[.-]/).map((part) => Number.parseInt(part, 10) || 0);
  const left = parse(a);
  const right = parse(b);
  for (let i = 0; i < Math.max(left.length, right.length); i++) {
    const diff = (left[i] ?? 0) - (right[i] ?? 0);
    if (diff !== 0) return diff > 0 ? 1 : -1;
  }
  return 0;
}

async function fetchLatest(): Promise<UpdateStatus> {
  const current = currentVersion();
  const checkedAt = new Date().toISOString();
  try {
    const response = await fetch(PACKAGE_URL, {
      headers: { Accept: "application/vnd.github.raw+json", "User-Agent": "prisme-update-check" },
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      cache: "no-store",
    });
    if (!response.ok) throw new Error(`GitHub responded ${response.status}`);
    const latest = String(((await response.json()) as { version?: unknown }).version ?? "");
    if (!latest) throw new Error("No version on main");
    const status: UpdateStatus = {
      current,
      latest,
      available: current !== "dev" && compareVersions(latest, current) > 0,
      releasesUrl: RELEASES_URL,
      checkedAt,
    };
    cached = { status, expiresAt: Date.now() + CACHE_MS };
    return status;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    // Keep showing a previously-known update rather than replacing it with
    // the error.
    const status: UpdateStatus = cached?.status.available
      ? { ...cached.status, checkedAt, error: message }
      : { current, latest: cached?.status.latest ?? null, available: false, releasesUrl: RELEASES_URL, checkedAt, error: message };
    cached = { status, expiresAt: Date.now() + ERROR_CACHE_MS };
    return status;
  }
}

export async function getUpdateStatus(force = false): Promise<UpdateStatus> {
  if (!force && cached && cached.expiresAt > Date.now()) return cached.status;
  pending ??= fetchLatest().finally(() => {
    pending = null;
  });
  return pending;
}
