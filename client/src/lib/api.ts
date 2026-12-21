export interface ApiError extends Error {
  status: number;
  code?: string;
}

// Catch blocks see `unknown` under strict TS. This narrows safely so screens
// can avoid `err: any` while still showing the server's user-facing message.
export function errorMessage(err: unknown, fallback = 'Something went wrong'): string {
  if (err instanceof Error && err.message) return err.message;
  return fallback;
}

export function isPendingVerificationError(err: unknown): boolean {
  return Boolean(
    err &&
    typeof err === 'object' &&
    ((err as ApiError).code === 'COACH_PENDING_VERIFICATION' || (err as ApiError).status === 403)
  ) && (err as ApiError).code === 'COACH_PENDING_VERIFICATION';
}

// Access tokens are short lived (1h). On a 401 we try one silent refresh via
// the httpOnly refreshToken cookie, then retry the original request once.
// A shared in flight promise keeps concurrent 401s from racing the rotation.
// Helper to resolve paths against API base URL when native/iOS or cross-origin
export function getApiUrl(path: string): string {
  const isNative = typeof window !== 'undefined' && (window as any).Capacitor?.isNativePlatform?.();
  const apiBase = isNative || import.meta.env.VITE_API_BASE_URL
    ? (import.meta.env.VITE_API_BASE_URL || 'https://srv1829607.hstgr.cloud')
    : '';
  return path.startsWith('http://') || path.startsWith('https://') ? path : `${apiBase}${path}`;
}

let refreshPromise: Promise<string | null> | null = null;

async function refreshAccessToken(storageKey: 'token' | 'coachToken' = 'token'): Promise<string | null> {
  if (!refreshPromise) {
    refreshPromise = (async () => {
      try {
        const res = await fetch(getApiUrl('/api/auth/refresh'), {
          method: 'POST',
          credentials: 'include',
        });
        if (!res.ok) return null;
        const data = await res.json();
        if (data?.token) {
          localStorage.setItem(storageKey, data.token);
          return data.token as string;
        }
        return null;
      } catch {
        return null;
      } finally {
        refreshPromise = null;
      }
    })();
  }
  return refreshPromise;
}

async function fetchWithBearer<T = any>(
  path: string,
  opts: RequestInit,
  storageKey: 'token' | 'coachToken',
  fallbackStorageKey: 'coachToken' | null,
  expiredEvent: string,
  clearKeys: string[],
): Promise<T> {
  const targetUrl = getApiUrl(path);

  const doFetch = async (token: string | null) => {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...(opts.headers as Record<string, string> | undefined),
    };
    if (token && !headers.Authorization) headers.Authorization = `Bearer ${token}`;
    return fetch(targetUrl, { ...opts, headers });
  };

  const hadPrimaryToken = Boolean(localStorage.getItem(storageKey));
  const initialToken =
    localStorage.getItem(storageKey) || (fallbackStorageKey ? localStorage.getItem(fallbackStorageKey) : null);
  let res = await doFetch(initialToken);

  if (res.status === 401 && !path.startsWith('/api/auth/')) {
    const newToken = await refreshAccessToken(storageKey);
    if (newToken) {
      res = await doFetch(newToken);
    } else if (hadPrimaryToken) {
      clearKeys.forEach((k) => localStorage.removeItem(k));
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new Event(expiredEvent));
      }
    }
  }

  const text = await res.text();
  let data: any = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = null;
  }

  if (!res.ok) {
    const err = new Error(data?.error || data?.message || `Request failed (${res.status})`) as ApiError;
    err.status = res.status;
    if (data?.code) err.code = data.code;
    throw err;
  }
  return data as T;
}

// Wraps fetch: injects the Bearer token, sends/parses JSON, and throws on non-2xx.
export async function apiFetch<T = any>(path: string, opts: RequestInit = {}): Promise<T> {
  return fetchWithBearer<T>(path, opts, 'token', 'coachToken', 'hers:session-expired', ['token', 'user']);
}

// Shared Coach Portal fetch: uses coachToken, silently refreshes on 401, and
// redirects out of stale sessions instead of leaving pages blank or stuck loading.
export async function coachFetch<T = any>(path: string, opts: RequestInit = {}): Promise<T> {
  return fetchWithBearer<T>(path, opts, 'coachToken', null, 'hers:coach-session-expired', ['coachToken', 'coachUser']);
}
