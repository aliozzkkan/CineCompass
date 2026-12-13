import assert from 'node:assert/strict';
import test from 'node:test';
import {
    compactCustomLists,
    compactMovie,
    compactMovieList,
    compactRatings,
    storedTime
} from '../user-state.js';

const fullDetails = {
    id: 27205,
    title: 'Inception',
    original_title: 'Inception',
    poster_path: '/p.jpg',
    release_date: '2010-07-15',
    vote_average: 8.4,
    vote_count: 38000,
    popularity: 90,
    overview: 'A thief who steals corporate secrets...',
    genres: [{ id: 28, name: 'Action' }, { id: 878, name: 'Science Fiction' }],
    credits: { cast: new Array(80).fill({ name: 'Actor' }) },
    reviews: { results: new Array(20).fill({ content: 'x'.repeat(2000) }) },
    lists: { results: new Array(20).fill({ name: 'List' }) },
    keywords: { keywords: new Array(30).fill({ name: 'dream' }) }
};

test('kaydedilen film yalnızca liste ve öneri motorunun ihtiyaç duyduğu alanları tutuyor', () => {
    const compact = compactMovie(fullDetails);
    assert.deepEqual(Object.keys(compact).sort(), [
        'genre_ids', 'id', 'original_title', 'popularity', 'poster_path',
        'release_date', 'title', 'vote_average', 'vote_count'
    ]);
    assert.deepEqual(compact.genre_ids, [28, 878]);
    assert.ok(JSON.stringify(compact).length < 300);
    assert.ok(JSON.stringify(fullDetails).length > 40000);
});

test('geçmiş kaydı izlenme zamanını koruyor, tekrarları ve geçersiz kayıtları atıyor', () => {
    const history = compactMovieList([
        { ...fullDetails, viewedAt: '2026-12-01T10:00:00.000Z' },
        { ...fullDetails, viewedAt: '2026-11-01T10:00:00.000Z' },
        null,
        { title: 'Kimliksiz' }
    ], ['viewedAt']);
    assert.equal(history.length, 1);
    assert.equal(history[0].viewedAt, '2026-12-01T10:00:00.000Z');
});

test('puanlar küçültülüyor ve 1-5 dışındaki değerler atılıyor', () => {
    const ratings = compactRatings({
        27205: { movie: fullDetails, rating: 5, date: '2026-12-01' },
        1: { movie: { id: 1 }, rating: 9 },
        2: { movie: null, rating: 3 }
    });
    assert.deepEqual(Object.keys(ratings), ['27205']);
    assert.equal(ratings[27205].movie.credits, undefined);
});

test('özel listeler küçültülüyor, adlar 60 karakterle sınırlanıyor', () => {
    const [list] = compactCustomLists([
        { id: 1, name: 'a'.repeat(100), movies: [fullDetails] },
        { id: 2 }
    ]);
    assert.equal(list.id, '1');
    assert.equal(list.name.length, 60);
    assert.equal(list.movies[0].reviews, undefined);
});

test('geçersiz veya eksik güncelleme zamanı en eski kabul ediliyor', () => {
    assert.equal(storedTime(null), 0);
    assert.equal(storedTime('bozuk'), 0);
    assert.ok(storedTime('2026-12-02T00:00:00Z') > storedTime('2026-12-01T00:00:00Z'));
});
