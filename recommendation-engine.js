const RECENT_HISTORY_DAYS = 30;

export function getMovieGenreIds(movie) {
    const genres = Array.isArray(movie?.genre_ids)
        ? movie.genre_ids
        : (movie?.genres || []).map(genre => genre.id);
    return [...new Set(genres.map(Number).filter(Number.isFinite))];
}

function addGenreWeight(map, movie, weight) {
    getMovieGenreIds(movie).forEach(genreId => {
        map.set(genreId, (map.get(genreId) || 0) + weight);
    });
}

export function buildUserSignals(user, now = Date.now()) {
    const positiveGenres = new Map();
    const negativeGenres = new Map();
    const likedMovieIds = new Set();
    const dislikedMovieIds = new Set();
    const watchlistMovieIds = new Set();
    const viewedMovieIds = new Map();
    const seedMovies = [];

    Object.values(user?.ratings || {}).forEach(entry => {
        const rating = Number(entry?.rating || 0);
        const movie = entry?.movie;
        if (!movie?.id) return;
        if (rating >= 4) {
            const weight = rating - 2.5;
            likedMovieIds.add(movie.id);
            addGenreWeight(positiveGenres, movie, weight);
            seedMovies.push({ movie, strength: weight + 1, source: 'rating' });
        } else if (rating <= 2) {
            dislikedMovieIds.add(movie.id);
            addGenreWeight(negativeGenres, movie, 3 - rating);
        }
    });

    (user?.watchlist || []).forEach(movie => {
        if (!movie?.id) return;
        watchlistMovieIds.add(movie.id);
        addGenreWeight(positiveGenres, movie, 0.65);
        seedMovies.push({ movie, strength: 0.8, source: 'watchlist' });
    });

    (user?.history || []).forEach(movie => {
        if (!movie?.id) return;
        const timestamp = Date.parse(movie.viewedAt || movie.release_date || 0);
        const ageDays = Number.isFinite(timestamp) ? Math.max(0, (now - timestamp) / 86400000) : Infinity;
        viewedMovieIds.set(movie.id, ageDays);
    });

    seedMovies.sort((a, b) => b.strength - a.strength);
    const uniqueSeeds = [];
    const seenSeeds = new Set();
    seedMovies.forEach(seed => {
        if (seenSeeds.has(seed.movie.id) || dislikedMovieIds.has(seed.movie.id)) return;
        seenSeeds.add(seed.movie.id);
        uniqueSeeds.push(seed);
    });

    return {
        positiveGenres,
        negativeGenres,
        likedMovieIds,
        dislikedMovieIds,
        watchlistMovieIds,
        viewedMovieIds,
        seedMovies: uniqueSeeds
    };
}

function normalizedGenreAffinity(movie, weights) {
    const genreIds = getMovieGenreIds(movie);
    if (!genreIds.length || !weights.size) return 0;
    const maximum = Math.max(...weights.values(), 1);
    return genreIds.reduce((sum, genreId) => sum + (weights.get(genreId) || 0), 0) / (maximum * genreIds.length);
}

function qualityScore(movie) {
    const rating = Math.max(0, Math.min(10, Number(movie.vote_average || 0))) / 10;
    const confidence = 1 - Math.exp(-Math.max(0, Number(movie.vote_count || 0)) / 350);
    return rating * confidence;
}

function popularityScore(movie) {
    return Math.min(1, Math.log1p(Math.max(0, Number(movie.popularity || 0))) / Math.log(151));
}

export function scoreHybridMovie(movie, context = {}) {
    const signals = context.signals || buildUserSignals(null);
    const themeMatches = Number(movie.recommendationMatchCount || 0);
    const behaviorMatches = Number(movie.behaviorMatchCount || 0);
    const positiveAffinity = normalizedGenreAffinity(movie, signals.positiveGenres);
    const negativeAffinity = normalizedGenreAffinity(movie, signals.negativeGenres);
    const viewedAgeDays = signals.viewedMovieIds.get(movie.id);
    const recentlyViewed = Number.isFinite(viewedAgeDays) && viewedAgeDays <= RECENT_HISTORY_DAYS;
    const previouslyViewed = Number.isFinite(viewedAgeDays);

    if (signals.dislikedMovieIds.has(movie.id)) return Number.NEGATIVE_INFINITY;

    return (
        themeMatches * 38 +
        behaviorMatches * 20 +
        positiveAffinity * 24 -
        negativeAffinity * 30 +
        qualityScore(movie) * 22 +
        popularityScore(movie) * 5 +
        (signals.watchlistMovieIds.has(movie.id) ? 4 : 0) +
        (signals.likedMovieIds.has(movie.id) ? 2 : 0) -
        (recentlyViewed ? 34 : previouslyViewed ? 12 : 0)
    );
}

function genreSimilarity(left, right) {
    const leftGenres = new Set(getMovieGenreIds(left));
    const rightGenres = new Set(getMovieGenreIds(right));
    if (!leftGenres.size || !rightGenres.size) return 0;
    const intersection = [...leftGenres].filter(id => rightGenres.has(id)).length;
    const union = new Set([...leftGenres, ...rightGenres]).size;
    return union ? intersection / union : 0;
}

function titleFamily(movie) {
    return String(movie.original_title || movie.title || '')
        .toLocaleLowerCase('en-US')
        .replace(/\b(part|chapter|episode|volume|vol)\.?\s*\d+\b/g, '')
        .split(/[:\-–—]/)[0]
        .replace(/\d+/g, '')
        .replace(/\s+/g, ' ')
        .trim();
}

export function diversifyRecommendations(scoredMovies, limit = 20) {
    const pool = scoredMovies.filter(movie => Number.isFinite(movie.hybridScore));
    const selected = [];
    const primaryGenreCounts = new Map();
    const familyCounts = new Map();

    while (selected.length < limit && pool.length) {
        let bestIndex = -1;
        let bestAdjustedScore = Number.NEGATIVE_INFINITY;

        pool.forEach((movie, index) => {
            const primaryGenre = getMovieGenreIds(movie)[0];
            const primaryCount = primaryGenre ? primaryGenreCounts.get(primaryGenre) || 0 : 0;
            const family = titleFamily(movie);
            const familyCount = family ? familyCounts.get(family) || 0 : 0;
            const maximumSimilarity = selected.reduce(
                (maximum, chosen) => Math.max(maximum, genreSimilarity(movie, chosen)),
                0
            );
            const earlyGenreLimit = selected.length < 10 ? 3 : 6;
            const dominancePenalty = primaryCount >= earlyGenreLimit ? 36 : primaryCount * 2.5;
            const sequelPenalty = family && familyCount >= 2 ? 45 : familyCount * 8;
            const explorationBonus = Number(movie.popularity || 0) < 35 && selected.length % 5 === 4 ? 7 : 0;
            const adjustedScore = movie.hybridScore - maximumSimilarity * 12 - dominancePenalty - sequelPenalty + explorationBonus;
            if (adjustedScore > bestAdjustedScore) {
                bestAdjustedScore = adjustedScore;
                bestIndex = index;
            }
        });

        if (bestIndex < 0) break;
        const [chosen] = pool.splice(bestIndex, 1);
        chosen.diversityScore = Math.round(bestAdjustedScore * 100) / 100;
        selected.push(chosen);
        const primaryGenre = getMovieGenreIds(chosen)[0];
        if (primaryGenre) primaryGenreCounts.set(primaryGenre, (primaryGenreCounts.get(primaryGenre) || 0) + 1);
        const family = titleFamily(chosen);
        if (family) familyCounts.set(family, (familyCounts.get(family) || 0) + 1);
    }

    return selected;
}

export function rankHybridRecommendations(movies, context = {}, limit = 20) {
    const uniqueMovies = new Map();
    movies.forEach(movie => {
        if (movie?.id && !uniqueMovies.has(movie.id)) uniqueMovies.set(movie.id, movie);
    });
    const scored = [...uniqueMovies.values()]
        .map(movie => ({ ...movie, hybridScore: scoreHybridMovie(movie, context) }))
        .filter(movie => Number.isFinite(movie.hybridScore))
        .sort((a, b) => b.hybridScore - a.hybridScore);
    return diversifyRecommendations(scored, limit);
}
