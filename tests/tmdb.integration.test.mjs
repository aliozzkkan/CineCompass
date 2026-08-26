import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const BASE_URL = 'https://api.themoviedb.org/3';
let localConfig = '';
try {
    localConfig = await readFile(new URL('../config.local.js', import.meta.url), 'utf8');
} catch {
    // CI ortamında yerel yapılandırma dosyasının bulunmaması normaldir.
}
const sourceKey = localConfig.match(/tmdbApiKey\s*:\s*['"]([^'"]*)['"]/)?.[1]?.trim();
const API_KEY = process.env.TMDB_API_KEY?.trim() || sourceKey;
const integrationTest = API_KEY ? test : test.skip;

test('gerçek film testi için TMDb API anahtarı yapılandırılmış', () => {
    assert.ok(
        API_KEY,
        'Gerçek film entegrasyon testi için TMDB_API_KEY ortam değişkenini ayarlayın ' +
        'veya config.local.js içindeki tmdbApiKey değerini doldurun.'
    );
});

async function tmdb(path, params = {}) {
    const url = new URL(`${BASE_URL}${path}`);
    url.search = new URLSearchParams({ api_key: API_KEY, ...params });
    const response = await fetch(url);
    if (!response.ok) {
        const errorBody = await response.text();
        assert.fail(`TMDb ${response.status}: ${errorBody}`);
    }
    return response.json();
}

async function resolveKeyword(keyword) {
    const data = await tmdb('/search/keyword', { query: keyword, page: '1' });
    assert.ok(data.results?.length > 0, `"${keyword}" anahtar kelimesi bulunamadı`);
    const normalized = keyword.toLocaleLowerCase('en-US');
    return data.results.find(result => result.name?.toLocaleLowerCase('en-US') === normalized)
        || data.results[0];
}

integrationTest('film adıyla arama gerçek film döndürüyor', async () => {
    const data = await tmdb('/search/movie', {
        query: 'Interstellar',
        language: 'tr-TR'
    });

    assert.ok(data.results?.length > 0, 'Film araması boş döndü');
    assert.ok(data.results.some(movie => movie.title && movie.id), 'Geçerli film kaydı bulunamadı');
});

integrationTest('bilim kurgu > zaman yolculuğu gerçek filmler döndürüyor', async () => {
    const keyword = await resolveKeyword('time travel');
    const data = await tmdb('/discover/movie', {
        language: 'tr-TR',
        sort_by: 'popularity.desc',
        include_adult: 'false',
        'vote_count.gte': '30',
        with_genres: '878',
        with_keywords: String(keyword.id)
    });

    assert.ok(data.results?.length > 0, 'Zaman yolculuğu kategorisi film döndürmedi');
    assert.ok(data.results.every(movie => movie.id && movie.title), 'Eksik film verisi döndü');
});

integrationTest('korku > psikolojik korku gerçek filmler döndürüyor', async () => {
    const keyword = await resolveKeyword('psychological horror');
    const data = await tmdb('/discover/movie', {
        language: 'tr-TR',
        sort_by: 'popularity.desc',
        include_adult: 'false',
        'vote_count.gte': '30',
        with_genres: '27',
        with_keywords: String(keyword.id)
    });

    assert.ok(data.results?.length > 0, 'Psikolojik korku kategorisi film döndürmedi');
    assert.ok(data.results.every(movie => movie.id && movie.title), 'Eksik film verisi döndü');
});

integrationTest('üç farklı zevk tercihi kişisel aday havuzu oluşturuyor', async () => {
    const preferences = [
        { genre: '878', keyword: 'time travel' },
        { genre: '878', keyword: 'cyberpunk' },
        { genre: '27', keyword: 'psychological horror' }
    ];
    const groups = await Promise.all(preferences.map(async preference => {
        const keyword = await resolveKeyword(preference.keyword);
        const data = await tmdb('/discover/movie', {
            language: 'tr-TR',
            sort_by: 'popularity.desc',
            include_adult: 'false',
            'vote_count.gte': '30',
            with_genres: preference.genre,
            with_keywords: String(keyword.id)
        });
        return data.results || [];
    }));

    const uniqueMovies = new Map(groups.flat().map(movie => [movie.id, movie]));
    assert.ok(uniqueMovies.size >= 10, 'Kişisel öneri için yeterli aday film oluşmadı');
});

integrationTest('bilim kurgu ve casusluk birlikte film döndürüyor', async () => {
    const espionage = await resolveKeyword('espionage');
    const data = await tmdb('/discover/movie', {
        language: 'tr-TR',
        sort_by: 'popularity.desc',
        include_adult: 'false',
        'vote_count.gte': '30',
        with_genres: '878,53',
        with_keywords: String(espionage.id)
    });

    assert.ok(data.results?.length > 0, 'Bilim kurgu + casusluk birleşimi film döndürmedi');
    assert.ok(data.results.every(movie => movie.id && movie.title), 'Eksik film verisi döndü');
});

integrationTest('casusluk alt türlerinin tamamı gerçek film döndürüyor', async () => {
    const repairedThemes = [
        { label: 'Politik Casusluk', keyword: 'political thriller' },
        { label: 'Teknoloji Casusluğu', keyword: 'hacking' },
        { label: 'Siber Casusluk', keyword: 'cybercrime' }
    ];

    for (const theme of repairedThemes) {
        const keyword = await resolveKeyword(theme.keyword);
        const data = await tmdb('/discover/movie', {
            language: 'tr-TR',
            sort_by: 'popularity.desc',
            include_adult: 'false',
            'vote_count.gte': '30',
            with_genres: '53',
            with_keywords: String(keyword.id)
        });
        assert.ok(data.results?.length > 0, `${theme.label} film döndürmedi`);
    }
});
