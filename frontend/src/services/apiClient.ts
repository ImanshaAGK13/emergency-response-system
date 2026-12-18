export const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL?.replace(/\/+$/, '') || '';

export const isRemoteApiConfigured = Boolean(API_BASE_URL);

export class ApiClientError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.name = 'ApiClientError';
    this.status = status;
  }
}

/** Normalizes MongoDB `_id` fields onto `id` and unwraps `{ success, data }` response envelopes. */
export function normalizeApiPayload<T>(raw: unknown): T {
  const unwrapped =
    raw &&
    typeof raw === 'object' &&
    !Array.isArray(raw) &&
    'success' in raw &&
    'data' in raw
      ? (raw as { data: unknown }).data
      : raw;

  const mapIds = (val: unknown): unknown => {
    if (Array.isArray(val)) return val.map(mapIds);
    if (val && typeof val === 'object') {
      const obj = val as Record<string, unknown>;
      const next: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(obj)) {
        next[k] = mapIds(v);
      }
      if (typeof next.id !== 'string' && typeof obj._id === 'string') {
        next.id = obj._id;
      }
      return next;
    }
    return val;
  };

  return mapIds(unwrapped) as T;
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit & { accessToken?: string } = {}
): Promise<T> {
  if (!API_BASE_URL) {
    throw new ApiClientError(
      503,
      'VITE_API_BASE_URL is not configured; using local simulation store.'
    );
  }

  const headers = new Headers(options.headers);
  if (!headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (options.accessToken) {
    headers.set('Authorization', `Bearer ${options.accessToken}`);
  }

  const res = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers,
    signal: options.signal ?? AbortSignal.timeout(10_000),
  });

  if (!res.ok) {
    const text = await res.text().catch(() => res.statusText);
    let message = text || `HTTP ${res.status}`;
    try {
      const parsed = JSON.parse(text) as { message?: string; error?: string };
      message = parsed.message || parsed.error || message;
    } catch {
      // Keep raw error text when response is not JSON
    }
    throw new ApiClientError(res.status, message);
  }

  if (res.status === 204) {
    return undefined as T;
  }
  const json = (await res.json()) as unknown;
  return normalizeApiPayload<T>(json);
}
