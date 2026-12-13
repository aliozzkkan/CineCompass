import assert from 'node:assert/strict';
import test from 'node:test';
import { buildTmdbUrl, createJsonClient, tmdbCacheKey } from '../tmdb-client.js';

function fakeFetch(responses) {
    const calls = [];
    const impl = async url => {
        calls.push(url);
        const next = typeof responses === 'function' ? responses(url, calls.length) : responses;
        return { ok: next.status === 200, status: next.status, json: async () => next.body };
    };
    return { impl, calls };
}

function memoryStorage() {
    const map = new Map();
    return {
        get length() { return map.size; },
        key: index => [...map.keys()][index] ?? null,
        getItem: key => (map.has(key) ? map.get(key) : null),
        setItem: (key, value) => map.set(key, String(value)),
        removeItem: key => map.delete(key),
        map
    };
}

test('aynı anda yapılan aynı istekler tek ağ isteğinde birleşiyor', async () => {
    const { impl, calls } = fakeFetch({ status: 200, body: { results: [1] } });
    const client = createJsonClient({ fetchImpl: impl });
    const [a, b] = await Promise.all([client.getJson('https://x/a'), client.getJson('https://x/a')]);
    assert.equal(calls.length, 1);
    assert.deepEqual(a, b);
});

test('TTL süresince önbellekten okunuyor, süre bitince yeniden isteniyor', async () => {
    let time = 1000;
    const { impl, calls } = fakeFetch({ status: 200, body: { ok: true } });
    const client = createJsonClient({ fetchImpl: impl, now: () => time });
    await client.getJson('https://x/a', { ttl: 500 });
    await client.getJson('https://x/a', { ttl: 500 });
    assert.equal(calls.length, 1);
    time += 600;
    await client.getJson('https://x/a', { ttl: 500 });
    assert.equal(calls.length, 2);
});

test('başarısız HTTP durumu hata fırlatıyor ve önbelleğe alınmıyor', async () => {
    const { impl, calls } = fakeFetch((url, n) => (n === 1 ? { status: 503, body: {} } : { status: 200, body: { ok: 1 } }));
    const client = createJsonClient({ fetchImpl: impl });
    await assert.rejects(client.getJson('https://x/a', { ttl: 1000 }), error => error.status === 503);
    assert.deepEqual(await client.getJson('https://x/a', { ttl: 1000 }), { ok: 1 });
    assert.equal(calls.length, 2);
});

test('kalıcı önbellek yeni bir oturumda (yeni istemci) da kullanılıyor', async () => {
    const storage = memoryStorage();
    const first = fakeFetch({ status: 200, body: { id: 7 } });
    await createJsonClient({ fetchImpl: first.impl, storage }).getJson('https://x/k', { ttl: 10000, persist: true, cacheKey: 'k' });
    const second = fakeFetch({ status: 200, body: { id: 8 } });
    const value = await createJsonClient({ fetchImpl: second.impl, storage }).getJson('https://x/k', { ttl: 10000, persist: true, cacheKey: 'k' });
    assert.deepEqual(value, { id: 7 });
    assert.equal(second.calls.length, 0);
});

test('depolama doluysa süresi geçmiş kayıtlar temizlenip yeniden deneniyor, yine olmazsa hata vermiyor', async () => {
    let time = 0;
    const storage = memoryStorage();
    storage.setItem('cinecompass_cache_old', JSON.stringify({ value: 1, expires: 5 }));
    const realSet = storage.setItem;
    let failNext = true;
    storage.setItem = (key, value) => {
        if (failNext && key !== 'cinecompass_cache_old') { failNext = false; throw new Error('QuotaExceeded'); }
        realSet(key, value);
    };
    time = 10;
    const { impl } = fakeFetch({ status: 200, body: 1 });
    const client = createJsonClient({ fetchImpl: impl, storage, now: () => time });
    await client.getJson('https://x/n', { ttl: 100, persist: true, cacheKey: 'n' });
    assert.equal(storage.getItem('cinecompass_cache_old'), null);
    assert.ok(storage.getItem('cinecompass_cache_n'));
});

test('önbellek anahtarı API anahtarını içermiyor', () => {
    const url = buildTmdbUrl('https://api.themoviedb.org/3', '/search/keyword', { api_key: 'SECRET', query: 'time travel', page: 1, empty: '' });
    assert.match(url, /api_key=SECRET/);
    assert.doesNotMatch(url, /empty=/);
    assert.doesNotMatch(tmdbCacheKey(url), /SECRET|api_key/);
});
