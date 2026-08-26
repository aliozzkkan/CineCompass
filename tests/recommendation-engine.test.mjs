import assert from 'node:assert/strict';
import test from 'node:test';

import {
    buildUserSignals,
    diversifyRecommendations,
    rankHybridRecommendations,
    scoreHybridMovie
} from '../recommendation-engine.js';

const now = Date.parse('2026-08-25T12:00:00Z');

function movie(id, genreIds, overrides = {}) {
    return {
        id,
        title: `Movie ${id}`,
        genre_ids: genreIds,
        vote_average: 7.2,
        vote_count: 800,
        popularity: 45,
        ...overrides
    };
}

test('yüksek ve düşük puanlar ayrı olumlu/olumsuz sinyaller oluşturuyor', () => {
    const signals = buildUserSignals({
        ratings: {
            1: { rating: 5, movie: movie(1, [878, 12]) },
            2: { rating: 1, movie: movie(2, [27]) }
        },
        watchlist: [],
        history: []
    }, now);

    assert.ok(signals.positiveGenres.get(878) > 0);
    assert.ok(signals.negativeGenres.get(27) > 0);
    assert.ok(signals.likedMovieIds.has(1));
    assert.ok(signals.dislikedMovieIds.has(2));
});

test('olumlu tür eşleşmesi yükselirken olumsuz tür eşleşmesi düşürülüyor', () => {
    const signals = buildUserSignals({
        ratings: {
            1: { rating: 5, movie: movie(1, [878]) },
            2: { rating: 1, movie: movie(2, [27]) }
        }, watchlist: [], history: []
    }, now);

    const likedGenreScore = scoreHybridMovie(movie(10, [878]), { signals });
    const dislikedGenreScore = scoreHybridMovie(movie(11, [27]), { signals });
    assert.ok(likedGenreScore > dislikedGenreScore);
    assert.equal(scoreHybridMovie(movie(2, [27]), { signals }), Number.NEGATIVE_INFINITY);
});

test('yakın zamanda görüntülenen film tekrar önerilmek yerine aşağı çekiliyor', () => {
    const viewed = movie(20, [53], { viewedAt: '2026-08-24T12:00:00Z' });
    const signals = buildUserSignals({ ratings: {}, watchlist: [], history: [viewed] }, now);
    const freshScore = scoreHybridMovie(movie(21, [53]), { signals });
    const viewedScore = scoreHybridMovie(movie(20, [53]), { signals });
    assert.ok(freshScore > viewedScore);
});

test('hibrit sıralama tekrarları ve düşük puanlanan filmi çıkarıyor', () => {
    const signals = buildUserSignals({
        ratings: { 3: { rating: 1, movie: movie(3, [35]) } },
        watchlist: [], history: []
    }, now);
    const ranked = rankHybridRecommendations([
        movie(1, [878]), movie(1, [878]), movie(2, [18]), movie(3, [35])
    ], { signals }, 20);
    assert.deepEqual(ranked.map(item => item.id).sort(), [1, 2]);
});

test('çeşitlilik katmanı tek bir ana türün ilk sıraları ele geçirmesini sınırlar', () => {
    const candidates = [
        ...Array.from({ length: 8 }, (_, index) => ({ ...movie(index + 1, [878]), hybridScore: 100 - index })),
        ...Array.from({ length: 5 }, (_, index) => ({ ...movie(index + 20, [18]), hybridScore: 88 - index }))
    ];
    const diversified = diversifyRecommendations(candidates, 10);
    const firstFiveGenres = diversified.slice(0, 5).map(item => item.genre_ids[0]);
    assert.ok(firstFiveGenres.includes(18), 'İlk beş sonuçta alternatif tür bulunmalı');
    assert.equal(new Set(diversified.map(item => item.id)).size, diversified.length);
});

test('tema ve davranış eşleşmeleri temel kalite puanından daha güçlü sinyaldir', () => {
    const signals = buildUserSignals(null, now);
    const matched = movie(30, [878], { recommendationMatchCount: 2, vote_average: 6 });
    const popular = movie(31, [878], { popularity: 150, vote_average: 9, vote_count: 5000 });
    assert.ok(scoreHybridMovie(matched, { signals }) > scoreHybridMovie(popular, { signals }));
});
