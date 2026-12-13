import { getMovieGenreIds } from './recommendation-engine.js?v=21';

// Saved movies keep only what lists and the recommendation engine need. Full
// TMDb details (credits, reviews, lists...) would make the synced state grow
// past the Appwrite column limit and silently stop syncing.
export const STORED_MOVIE_FIELDS = ['id', 'title', 'original_title', 'poster_path', 'release_date', 'vote_average', 'vote_count', 'popularity'];

export function compactMovie(movie, extraFields = []) {
    if (!movie?.id) return null;
    const compact = {};
    [...STORED_MOVIE_FIELDS, ...extraFields].forEach(field => {
        if (movie[field] !== undefined && movie[field] !== null) compact[field] = movie[field];
    });
    compact.genre_ids = getMovieGenreIds(movie);
    return compact;
}

export function compactMovieList(movies, extraFields = []) {
    const seen = new Set();
    return (Array.isArray(movies) ? movies : [])
        .map(movie => compactMovie(movie, extraFields))
        .filter(movie => movie && !seen.has(movie.id) && seen.add(movie.id));
}

export function compactRatings(ratings) {
    const compacted = {};
    Object.entries(ratings && typeof ratings === 'object' ? ratings : {}).forEach(([movieId, entry]) => {
        const movie = compactMovie(entry?.movie);
        const rating = Number(entry?.rating);
        if (!movie || !Number.isInteger(rating) || rating < 1 || rating > 5) return;
        compacted[movieId] = { movie, rating, date: entry.date || null };
    });
    return compacted;
}

export function compactCustomLists(lists) {
    return (Array.isArray(lists) ? lists : [])
        .filter(list => list && list.id !== undefined && list.id !== null && list.name)
        .map(list => ({
            id: String(list.id),
            name: String(list.name).slice(0, 60),
            movies: compactMovieList(list.movies),
            createdAt: list.createdAt || null
        }));
}

export function storedTime(value) {
    const time = Date.parse(value || '');
    return Number.isFinite(time) ? time : 0;
}

