interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

declare global {
  var qadaaServerCache: Map<string, CacheEntry<unknown>> | undefined;
}

const store =
  globalThis.qadaaServerCache ?? new Map<string, CacheEntry<unknown>>();
globalThis.qadaaServerCache = store;

export function getServerCache<T>(key: string): T | null {
  const entry = store.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    store.delete(key);
    return null;
  }
  return entry.value as T;
}

export function setServerCache<T>(key: string, value: T, ttlMs: number): void {
  store.set(key, { value, expiresAt: Date.now() + ttlMs });
}

export function invalidateServerCachePrefix(prefix: string): void {
  for (const key of store.keys()) {
    if (key.startsWith(prefix)) {
      store.delete(key);
    }
  }
}
