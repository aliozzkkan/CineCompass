import assert from 'node:assert/strict';
import test from 'node:test';

import {
    buildUserSignals,
    diversifyRecommendations,
    isHiddenGemCandidate,
    movieNotorietyScore,
    rankHiddenGemRecommendations,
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

test('saklı cevher filtresi film yaşına göre yeterli oy ve kalite arıyor', () => {
    assert.equal(isHiddenGemCandidate(movie(40, [18], {
        vote_average: 7.1, vote_count: 35, popularity: 8, release_date: '2025-01-10'
    }), 2026), true);
    assert.equal(isHiddenGemCandidate(movie(41, [18], {
        vote_average: 7.1, vote_count: 35, popularity: 8, release_date: '2005-01-10'
    }), 2026), false);
    assert.ok(movieNotorietyScore(movie(42, [18], { vote_count: 5000, popularity: 150 })) >
        movieNotorietyScore(movie(43, [18], { vote_count: 150, popularity: 12 })));
});

test('çok bilinen gişe filmleri anlık popülerliği düşse bile saklı cevher sayılmıyor', () => {
    const endgameLikeMovie = movie(44, [28, 878], {
        vote_average: 8.2,
        vote_count: 26000,
        popularity: 12,
        release_date: '2019-04-24'
    });
    const genuineHiddenGem = movie(45, [28, 878], {
        vote_average: 7.2,
        vote_count: 640,
        popularity: 9,
        release_date: '2019-04-24'
    });
    assert.equal(isHiddenGemCandidate(endgameLikeMovie, 2026), false);
    assert.equal(isHiddenGemCandidate(genuineHiddenGem, 2026), true);
});

test('saklı cevher sıralaması ana önerileri tekrar etmeden 10 film döndürüyor', () => {
    const signals = buildUserSignals(null, now);
    const candidates = Array.from({ length: 16 }, (_, index) => movie(100 + index, [18 + index % 3], {
        vote_average: 6.5 + (index % 5) * 0.2,
        vote_count: 120 + index * 20,
        popularity: 5 + index % 7,
        release_date: '2018-05-10',
        recommendationMatchCount: 1
    }));
    const hiddenGems = rankHiddenGemRecommendations(candidates, {
        signals,
        currentYear: 2026,
        excludedIds: new Set([100, 101])
    }, 10);

    assert.equal(hiddenGems.length, 10);
    assert.ok(hiddenGems.every(item => item.isHiddenGem));
    assert.ok(hiddenGems.every(item => item.id !== 100 && item.id !== 101));
});
