'use client';

interface ClientCacheEntry<T> {
  value: T;
  updatedAt: number;
}

const memoryStore = new Map<string, ClientCacheEntry<unknown>>();
const STORAGE_PREFIX = 'qadaa_cache_v1:';

export function readClientCacheMeta<T>(
  key: string,
  maxAgeMs: number
): { value: T; ageMs: number } | null {
  const mem = memoryStore.get(key);
  if (mem) {
    const ageMs = Date.now() - mem.updatedAt;
    if (ageMs <= maxAgeMs) {
      return { value: mem.value as T, ageMs };
    }
  }

  if (typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage.getItem(STORAGE_PREFIX + key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as ClientCacheEntry<T>;
    const ageMs = Date.now() - parsed.updatedAt;
    if (ageMs > maxAgeMs) {
      window.sessionStorage.removeItem(STORAGE_PREFIX + key);
      return null;
    }
    memoryStore.set(key, parsed);
    return { value: parsed.value, ageMs };
  } catch {
    return null;
  }
}

export function readClientCache<T>(key: string, maxAgeMs: number): T | null {
  return readClientCacheMeta<T>(key, maxAgeMs)?.value ?? null;
}

export function writeClientCache<T>(key: string, value: T): void {
  const entry: ClientCacheEntry<T> = { value, updatedAt: Date.now() };
  memoryStore.set(key, entry);

  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(STORAGE_PREFIX + key, JSON.stringify(entry));
  } catch {
    // Ignore storage quota errors
  }
}

export function invalidateClientCachePrefix(prefix: string): void {
  for (const key of memoryStore.keys()) {
    if (key.startsWith(prefix)) {
      memoryStore.delete(key);
    }
  }
  if (typeof window === 'undefined') return;
  try {
    const fullPrefix = STORAGE_PREFIX + prefix;
    for (let i = window.sessionStorage.length - 1; i >= 0; i--) {
      const k = window.sessionStorage.key(i);
      if (k && k.startsWith(fullPrefix)) {
        window.sessionStorage.removeItem(k);
      }
    }
  } catch {
    // Ignore storage errors
  }
}
