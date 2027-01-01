/**
 * Shared client-side fetcher for `/api/student/dashboard` so that
 * DashboardShell (SidebarStreak / MobileStreakCount) and dashboard pages
 * deduplicate concurrent requests and avoid redundant Supabase queries.
 */

const CACHE_TTL_MS = 15_000;

let inFlightPromise: Promise<unknown> | null = null;
let cachedData: unknown = null;
let cachedAt = 0;
let cacheEpoch = 0;

export function invalidateStudentDashboardCache(): void {
  cacheEpoch += 1;
  inFlightPromise = null;
  cachedData = null;
  cachedAt = 0;
}

export async function fetchStudentDashboard<T = Record<string, unknown>>(
  options?: { force?: boolean }
): Promise<T> {
  const force = options?.force ?? false;
  const now = Date.now();

  if (!force && cachedData !== null && now - cachedAt < CACHE_TTL_MS) {
    return cachedData as T;
  }

  if (inFlightPromise) {
    return inFlightPromise as Promise<T>;
  }

  const requestEpoch = cacheEpoch;
  const promise = (async () => {
    const res = await fetch("/api/student/dashboard", { cache: "no-store" });
    const json = await res.json();
    if (!res.ok || json?.error) {
      throw new Error(json?.error || "Unable to load dashboard data.");
    }
    if (requestEpoch === cacheEpoch) {
      cachedData = json;
      cachedAt = Date.now();
    }
    return json;
  })();

  inFlightPromise = promise;

  try {
    return (await promise) as T;
  } finally {
    if (inFlightPromise === promise) {
      inFlightPromise = null;
    }
  }
}
