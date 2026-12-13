// Shared JSON request layer for TMDb and OMDb.
// - A failed HTTP status always throws, so callers never render an error body.
// - Identical requests that are still running share one promise.
// - Responses are cached in memory for a TTL; long-lived ones (keyword ids,
//   hidden gem checks) can also be kept in localStorage across visits.

export const MINUTE = 60 * 1000;
export const HOUR = 60 * MINUTE;
export const DAY = 24 * HOUR;

const DEFAULT_STORAGE_PREFIX = 'cinecompass_cache_';

export function createJsonClient({
    fetchImpl = (...args) => fetch(...args),
    now = () => Date.now(),
    storage = null,
    storagePrefix = DEFAULT_STORAGE_PREFIX,
    maxMemoryEntries = 400
} = {}) {
    const memory = new Map();
    const inflight = new Map();

    function rememberInMemory(key, value, expires) {
        memory.delete(key);
        memory.set(key, { value, expires });
        while (memory.size > maxMemoryEntries) memory.delete(memory.keys().next().value);
    }

    function readStored(key) {
        if (!storage) return undefined;
        try {
            const raw = storage.getItem(storagePrefix + key);
            if (!raw) return undefined;
            const entry = JSON.parse(raw);
            if (entry && entry.expires > now()) return entry;
            storage.removeItem(storagePrefix + key);
        } catch {
            // Unreadable entries are treated as missing.
        }
        return undefined;
    }

    function pruneStored() {
        try {
            const keys = [];
            for (let index = 0; index < storage.length; index++) {
                const key = storage.key(index);
                if (key?.startsWith(storagePrefix)) keys.push(key);
            }
            keys.forEach(key => {
                try {
                    const entry = JSON.parse(storage.getItem(key));
                    if (!entry || entry.expires <= now()) storage.removeItem(key);
                } catch {
                    storage.removeItem(key);
                }
            });
        } catch {
            // Storage can be unavailable (private mode); caching is optional.
        }
    }

    function writeStored(key, value, expires) {
        if (!storage) return;
        const raw = JSON.stringify({ value, expires });
        try {
            storage.setItem(storagePrefix + key, raw);
        } catch {
            pruneStored();
            try {
                storage.setItem(storagePrefix + key, raw);
            } catch {
                // Still full: skip persisting, the memory cache still works.
            }
        }
    }

    function recall(key, { persist = false } = {}) {
        const cached = memory.get(key);
        if (cached && cached.expires > now()) return cached.value;
        if (cached) memory.delete(key);
        if (!persist) return undefined;
        const stored = readStored(key);
        if (!stored) return undefined;
        rememberInMemory(key, stored.value, stored.expires);
        return stored.value;
    }

    function remember(key, value, ttl, { persist = false } = {}) {
        if (!(ttl > 0)) return;
        const expires = now() + ttl;
        rememberInMemory(key, value, expires);
        if (persist) writeStored(key, value, expires);
    }

    async function getJson(url, { ttl = 0, persist = false, cacheKey = url } = {}) {
        const cached = recall(cacheKey, { persist });
        if (cached !== undefined) return cached;
        if (inflight.has(cacheKey)) return inflight.get(cacheKey);

        const request = (async () => {
            const response = await fetchImpl(url);
            if (!response.ok) {
                const error = new Error(`Request failed: ${response.status}`);
                error.status = response.status;
                throw error;
            }
            const value = await response.json();
            remember(cacheKey, value, ttl, { persist });
            return value;
        })();
        inflight.set(cacheKey, request);
        try {
            return await request;
        } finally {
            inflight.delete(cacheKey);
        }
    }

    return { getJson, recall, remember };
}

// The cache key of a TMDb URL leaves the API key out, so nothing secret is
// written to localStorage and keys stay stable if the API key changes.
export function tmdbCacheKey(url) {
    const parsed = new URL(url);
    parsed.searchParams.delete('api_key');
    return parsed.toString();
}

export function buildTmdbUrl(baseUrl, path, params = {}) {
    const url = new URL(`${baseUrl}${path}`);
    Object.entries(params).forEach(([key, value]) => {
        if (value !== undefined && value !== null && value !== '') url.searchParams.set(key, String(value));
    });
    return url.toString();
}
