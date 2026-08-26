import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

async function readOptional(relativePath) {
    try {
        return await readFile(new URL(relativePath, import.meta.url), 'utf8');
    } catch {
        return '';
    }
}

const tmdbConfig = await readOptional('../config.local.js');
const ratingsConfig = await readOptional('../ratings.local.js');
const TMDB_API_KEY = process.env.TMDB_API_KEY?.trim()
    || tmdbConfig.match(/tmdbApiKey\s*:\s*['"]([^'"]*)['"]/)?.[1]?.trim();
const OMDB_API_KEY = process.env.OMDB_API_KEY?.trim()
    || ratingsConfig.match(/omdbApiKey\s*:\s*['"]([^'"]*)['"]/)?.[1]?.trim();
const omdbTest = OMDB_API_KEY ? test : test.skip;

test('TMDb film detayı doğrudan IMDb bağlantısı için kimlik döndürüyor', async () => {
    assert.ok(TMDB_API_KEY, 'TMDb anahtarı gerekli');
    const searchUrl = new URL('https://api.themoviedb.org/3/search/movie');
    searchUrl.search = new URLSearchParams({
        api_key: TMDB_API_KEY,
        query: 'Interstellar',
        language: 'tr-TR'
    });
    const searchResponse = await fetch(searchUrl);
    assert.ok(searchResponse.ok, `TMDb search ${searchResponse.status}`);
    const searchData = await searchResponse.json();
    const movieId = searchData.results?.[0]?.id;
    assert.ok(movieId, 'Test filmi bulunamadı');

    const detailsUrl = new URL(`https://api.themoviedb.org/3/movie/${movieId}`);
    detailsUrl.search = new URLSearchParams({ api_key: TMDB_API_KEY, language: 'tr-TR' });
    const detailsResponse = await fetch(detailsUrl);
    assert.ok(detailsResponse.ok, `TMDb details ${detailsResponse.status}`);
    const movie = await detailsResponse.json();
    assert.match(movie.imdb_id || '', /^tt\d+$/, 'Geçerli IMDb kimliği dönmedi');
});

omdbTest('OMDb IMDb, Rotten Tomatoes ve Metacritic puan yapısını döndürüyor', async () => {
    const url = new URL('https://www.omdbapi.com/');
    url.search = new URLSearchParams({ apikey: OMDB_API_KEY, i: 'tt0816692', plot: 'short' });
    const response = await fetch(url);
    assert.ok(response.ok, `OMDb ${response.status}`);
    const data = await response.json();
    assert.equal(data.Response, 'True', data.Error || 'OMDb filmi döndürmedi');
    assert.notEqual(data.imdbRating, 'N/A', 'IMDb puanı bulunamadı');
    assert.ok(Array.isArray(data.Ratings), 'Puan kaynakları listesi bulunamadı');
    assert.ok('Metascore' in data, 'Metascore alanı bulunamadı');
});
