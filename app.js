// API Configuration
const API_KEY = '923bc2837a99639add75829138f6945f'; // Lütfen buraya kendi TMDb API anahtarınızı yapıştırın.
const BASE_URL = 'https://api.themoviedb.org/3';
const IMAGE_BASE_URL = 'https://image.tmdb.org/t/p/w500';

// Algorithm Selection
let useContentBasedAlgorithm = false; // false = TMDb recommendations, true = content-based

// Weight configuration for content-based algorithm
const SIMILARITY_WEIGHTS = {
    genres: 0.35,        // Tür eşleşmesi ağırlığı
    cast: 0.30,          // Oyuncu eşleşmesi ağırlığı
    year: 0.15,          // Yıl yakınlığı ağırlığı
    rating: 0.10,        // Puan benzerliği ağırlığı
    crew: 0.10           // Yönetmen/yazar eşleşmesi ağırlığı
};

// Elements
const searchInput = document.getElementById('searchInput');
const searchBtn = document.getElementById('searchBtn');
const movieGrid = document.getElementById('movieGrid');
const sectionTitle = document.getElementById('sectionTitle');
const loading = document.getElementById('loading');
const errorDiv = document.getElementById('error');
const searchSuggestions = document.getElementById('searchSuggestions');

// Details Elements
const movieDetails = document.getElementById('movie-details');
const backBtn = document.getElementById('backBtn');
const detailPoster = document.getElementById('detailPoster');
const detailTitle = document.getElementById('detailTitle');
const detailDate = document.getElementById('detailDate');
const detailRating = document.getElementById('detailRating');
const detailRuntime = document.getElementById('detailRuntime');
const detailOverview = document.getElementById('detailOverview');
const trailerContainer = document.getElementById('trailerContainer');
const similarGrid = document.getElementById('similarGrid');

// Event Listeners
searchBtn.addEventListener('click', handleSearch);
searchInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') {
        searchSuggestions.classList.add('hidden');
        handleSearch();
    }
});

// Algorithm Toggle Event Listener
const algorithmToggle = document.getElementById('algorithmToggle');
const algorithmLabel = document.getElementById('algorithmLabel');

if (algorithmToggle && algorithmLabel) {
    algorithmToggle.addEventListener('change', (e) => {
        useContentBasedAlgorithm = e.target.checked;
        algorithmLabel.textContent = useContentBasedAlgorithm 
            ? 'İçerik Bazlı Algoritma' 
            : 'TMDb Önerileri';
        
        // If search already performed, refresh results
        if (searchInput.value.trim() && movieGrid.innerHTML !== '') {
            handleSearch();
        }
    });
}

let debounceTimer;
searchInput.addEventListener('input', (e) => {
    const query = e.target.value.trim();
    clearTimeout(debounceTimer);

    if (query.length < 2) {
        searchSuggestions.classList.add('hidden');
        return;
    }

    debounceTimer = setTimeout(() => {
        fetchSearchSuggestions(query);
    }, 300);
});

// Close suggestions when clicking outside
document.addEventListener('click', (e) => {
    if (!e.target.closest('.search-container')) {
        searchSuggestions.classList.add('hidden');
    }
});
backBtn.addEventListener('click', () => {
    closeMovieDetails();
    // Return to popular movies if no search query
    if (!searchInput.value.trim()) {
        fetchPopularMovies();
    }
});

// Initialization
document.addEventListener('DOMContentLoaded', () => {
    // Show popular/trending movies on load
    fetchPopularMovies();
});

// Fetch Popular Movies for homepage
async function fetchPopularMovies() {
    console.log('Fetching popular movies...');
    showLoading(true);
    showError(null);
    movieGrid.innerHTML = '';
    sectionTitle.innerHTML = '🔥 Bu Hafta <span class="highlight">Popüler</span> Filmler';
    sectionTitle.classList.remove('hidden');

    try {
        // Fetch trending movies for the week
        const trendingUrl = `${BASE_URL}/trending/movie/week?api_key=${API_KEY}&language=tr-TR`;
        console.log('URL:', trendingUrl);
        const trendingRes = await fetch(trendingUrl);
        const trendingData = await trendingRes.json();
        console.log('Results:', trendingData.results?.length || 0, 'movies');

        if (!trendingData.results || trendingData.results.length === 0) {
            showError('Popüler filmler yüklenemedi.');
        } else {
            displayMovies(trendingData.results.slice(0, 20));
        }
    } catch (err) {
        console.error('Error fetching popular movies:', err);
        showError('Popüler filmler alınırken bir hata oluştu.');
    } finally {
        showLoading(false);
    }
}

async function handleSearch() {
    const query = searchInput.value.trim();
    if (!query) return;

    // Ensure we go back to grid view if searching while in details view
    closeMovieDetails();
    await searchAndRecommend(query);
}

// Core Logic: Search -> Get ID -> Get Recommendations
// Core Logic: Search -> Get ID -> Get Recommendations
async function searchAndRecommend(query) {
    if (API_KEY === 'YOUR_TMDB_API_KEY_HERE') {
        showError('Lütfen app.js dosyasındaki API_KEY değişkenine kendi TMDb API anahtarınızı ekleyin.');
        return;
    }

    showLoading(true);
    showError(null);
    movieGrid.innerHTML = '';
    searchSuggestions.classList.add('hidden');

    try {
        // 1. Search for the movie
        const searchUrl = `${BASE_URL}/search/movie?api_key=${API_KEY}&query=${encodeURIComponent(query)}&language=tr-TR`;
        const searchRes = await fetch(searchUrl);
        const searchData = await searchRes.json();

        if (!searchData.results || searchData.results.length === 0) {
            showError(`"${query}" için sonuç bulunamadı.`);
            showLoading(false);
            return;
        }

        // Get the first result (most relevant)
        const bestMatch = searchData.results[0];

        // 2. Get Recommendations
        await getRecommendations(bestMatch.id, bestMatch.title);

    } catch (err) {
        console.error(err);
        showError('Bir hata oluştu. Lütfen internet bağlantınızı veya API anahtarınızı kontrol edin.');
        showLoading(false);
    }
}

async function getRecommendations(movieId, movieTitle) {
    if (useContentBasedAlgorithm) {
        await getContentBasedRecommendations(movieId, movieTitle);
        return;
    }
    
    showLoading(true);
    showError(null);
    sectionTitle.innerHTML = `<span class="highlight">${movieTitle}</span> için Öneriler <small style="color: #666;">(TMDb Algoritması)</small>`;
    sectionTitle.classList.remove('hidden');

    try {
        const recommendUrl = `${BASE_URL}/movie/${movieId}/recommendations?api_key=${API_KEY}&language=tr-TR`;
        const recommendRes = await fetch(recommendUrl);
        const recommendData = await recommendRes.json();

        if (!recommendData.results || recommendData.results.length === 0) {
            showError(`${movieTitle} için benzer film önerisi bulunamadı.`);
        } else {
            displayMovies(recommendData.results);
        }
    } catch (err) {
        console.error(err);
        showError('Öneriler alınırken bir hata oluştu.');
    } finally {
        showLoading(false);
    }
}

// ============================================
// CONTENT-BASED RECOMMENDATION ALGORITHM
// ============================================

async function getContentBasedRecommendations(movieId, movieTitle) {
    showLoading(true);
    showError(null);
    sectionTitle.innerHTML = `<span class="highlight">${movieTitle}</span> için Öneriler <small style="color: #666;">(İçerik Bazlı Algoritma)</small>`;
    sectionTitle.classList.remove('hidden');

    try {
        // 1. Ana film detaylarını çek (tür, oyuncu, yönetmen vb.)
        const sourceMovie = await fetchMovieDetailsWithCredits(movieId);
        if (!sourceMovie) {
            showError('Film detayları alınamadı.');
            showLoading(false);
            return;
        }

        // 2. Alternatif film havuzu oluştur (farklı kaynaklardan)
        const candidateMovies = await fetchCandidateMovies(sourceMovie);
        
        if (candidateMovies.length === 0) {
            showError(`${movieTitle} için aday film bulunamadı.`);
            showLoading(false);
            return;
        }

        // 3. Her aday film için benzerlik skoru hesapla
        const moviesWithScores = await Promise.all(
            candidateMovies.map(async (movie) => {
                const movieDetails = await fetchMovieDetailsWithCredits(movie.id);
                if (!movieDetails) return null;
                
                const similarityScore = calculateSimilarityScore(sourceMovie, movieDetails);
                return {
                    ...movie,
                    similarityScore,
                    details: movieDetails
                };
            })
        );

        // 4. Null olanları filtrele ve skora göre sırala
        const validMovies = moviesWithScores
            .filter(m => m !== null)
            .sort((a, b) => b.similarityScore.total - a.similarityScore.total);

        // 5. İlk 20 sonucu göster (ve skor bilgisi ekle)
        displayMoviesWithScores(validMovies.slice(0, 20));

    } catch (err) {
        console.error(err);
        showError('İçerik bazlı öneriler hesaplanırken hata oluştu.');
    } finally {
        showLoading(false);
    }
}

// Film detayları + cast/crew bilgisi çek
async function fetchMovieDetailsWithCredits(movieId) {
    try {
        const [detailsRes, creditsRes] = await Promise.all([
            fetch(`${BASE_URL}/movie/${movieId}?api_key=${API_KEY}&language=tr-TR`),
            fetch(`${BASE_URL}/movie/${movieId}/credits?api_key=${API_KEY}`)
        ]);

        const details = await detailsRes.json();
        const credits = await creditsRes.json();

        return {
            ...details,
            cast: credits.cast || [],
            crew: credits.crew || []
        };
    } catch (err) {
        console.error('Movie details fetch error:', err);
        return null;
    }
}

// Aday film havuzu oluştur
async function fetchCandidateMovies(sourceMovie) {
    const candidates = [];
    const seenIds = new Set();
    
    try {
        // Kaynak filmin türlerini al
        const genreIds = sourceMovie.genres.map(g => g.id);
        
        // 1. Aynı türlerdeki popüler filmleri çek
        for (const genreId of genreIds.slice(0, 2)) { // İlk 2 tür için
            const url = `${BASE_URL}/discover/movie?api_key=${API_KEY}&language=tr-TR&with_genres=${genreId}&sort_by=popularity.desc&page=1`;
            const res = await fetch(url);
            const data = await res.json();
            
            if (data.results) {
                data.results.forEach(movie => {
                    if (!seenIds.has(movie.id) && movie.id !== sourceMovie.id) {
                        seenIds.add(movie.id);
                        candidates.push(movie);
                    }
                });
            }
        }

        // 2. Aynı dönemdeki filmleri de ekle (±10 yıl)
        const year = parseInt(sourceMovie.release_date?.split('-')[0]) || 0;
        if (year > 0) {
            const startYear = Math.max(1900, year - 10);
            const endYear = year + 10;
            const yearUrl = `${BASE_URL}/discover/movie?api_key=${API_KEY}&language=tr-TR&primary_release_date.gte=${startYear}-01-01&primary_release_date.lte=${endYear}-12-31&sort_by=popularity.desc&page=1`;
            
            const yearRes = await fetch(yearUrl);
            const yearData = await yearRes.json();
            
            if (yearData.results) {
                yearData.results.forEach(movie => {
                    if (!seenIds.has(movie.id) && movie.id !== sourceMovie.id) {
                        seenIds.add(movie.id);
                        candidates.push(movie);
                    }
                });
            }
        }

        // 3. TMDb'nin kendi önerilerini de ekle (fallback + ekstra)
        const recommendUrl = `${BASE_URL}/movie/${sourceMovie.id}/recommendations?api_key=${API_KEY}&language=tr-TR`;
        const recommendRes = await fetch(recommendUrl);
        const recommendData = await recommendRes.json();
        
        if (recommendData.results) {
            recommendData.results.forEach(movie => {
                if (!seenIds.has(movie.id)) {
                    seenIds.add(movie.id);
                    candidates.push(movie);
                }
            });
        }

    } catch (err) {
        console.error('Candidate fetch error:', err);
    }

    return candidates;
}

// Benzerlik skoru hesaplama
function calculateSimilarityScore(source, candidate) {
    const scores = {
        genres: 0,
        cast: 0,
        year: 0,
        rating: 0,
        crew: 0
    };

    // 1. Tür benzerliği (Jaccard index)
    const sourceGenres = new Set(source.genres.map(g => g.id));
    const candidateGenres = new Set(candidate.genres.map(g => g.id));
    const intersection = [...sourceGenres].filter(x => candidateGenres.has(x));
    const union = new Set([...sourceGenres, ...candidateGenres]);
    scores.genres = union.size > 0 ? intersection.length / union.size : 0;

    // 2. Oyuncu benzerliği (İlk 5 ana oyuncuyu karşılaştır)
    const sourceCast = new Set((source.cast || []).slice(0, 5).map(c => c.id));
    const candidateCast = new Set((candidate.cast || []).slice(0, 5).map(c => c.id));
    const castIntersection = [...sourceCast].filter(x => candidateCast.has(x));
    scores.cast = sourceCast.size > 0 ? castIntersection.length / sourceCast.size : 0;

    // 3. Yıl yakınlığı (±10 yıl içinde normalize edilmiş)
    const sourceYear = parseInt(source.release_date?.split('-')[0]) || 0;
    const candidateYear = parseInt(candidate.release_date?.split('-')[0]) || 0;
    const yearDiff = Math.abs(sourceYear - candidateYear);
    scores.year = Math.max(0, 1 - (yearDiff / 30)); // 30 yılda 0'a düşer

    // 4. Puan benzerliği (0-10 arası normalize)
    const sourceRating = source.vote_average || 0;
    const candidateRating = candidate.vote_average || 0;
    scores.rating = Math.max(0, 1 - (Math.abs(sourceRating - candidateRating) / 5));

    // 5. Crew benzerliği (Yönetmen, senarist vb.)
    const sourceDirectors = new Set(
        (source.crew || []).filter(c => c.job === 'Director').map(c => c.id)
    );
    const candidateDirectors = new Set(
        (candidate.crew || []).filter(c => c.job === 'Director').map(c => c.id)
    );
    const directorMatch = [...sourceDirectors].some(id => candidateDirectors.has(id));
    scores.crew = directorMatch ? 1.0 : 0;

    // Ağırlıklı toplam skor
    const total = 
        scores.genres * SIMILARITY_WEIGHTS.genres +
        scores.cast * SIMILARITY_WEIGHTS.cast +
        scores.year * SIMILARITY_WEIGHTS.year +
        scores.rating * SIMILARITY_WEIGHTS.rating +
        scores.crew * SIMILARITY_WEIGHTS.crew;

    return {
        total: Math.round(total * 100) / 100,
        breakdown: scores
    };
}

// Autocomplete Logic
async function fetchSearchSuggestions(query) {
    try {
        const searchUrl = `${BASE_URL}/search/movie?api_key=${API_KEY}&query=${encodeURIComponent(query)}&language=tr-TR&page=1`;
        const res = await fetch(searchUrl);
        const data = await res.json();

        if (data.results && data.results.length > 0) {
            displaySuggestions(data.results.slice(0, 5)); // Show top 5 suggestions
        } else {
            searchSuggestions.classList.add('hidden');
        }
    } catch (err) {
        console.error('Suggestion fetch error:', err);
    }
}

function displaySuggestions(movies) {
    searchSuggestions.innerHTML = '';
    if (movies.length === 0) {
        searchSuggestions.classList.add('hidden');
        return;
    }

    movies.forEach(movie => {
        const item = document.createElement('div');
        item.className = 'suggestion-item';

        const posterSrc = movie.poster_path
            ? `${IMAGE_BASE_URL}${movie.poster_path}`
            : 'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSIyNCIgaGVpZ2h0PSIyNCIgdmlld0JveD0iMCAwIDI0IDI0IiBmaWxsPSJub25lIiBzdHJva2U9IiM1NTUiIHN0cm9rZS13aWR0aD0iMiIgc3Ryb2tlLWxpbmVjYXA9InJvdW5kIiBzdHJva2UtbGluZWpvaW49InJvdW5kIj48cmVjdCB4PSIyIiB5PSIyIiB3aWR0aD0iMjAiIGhlaWdodD0iMjAiIHJ4PSIyLjE4IiByeT0iMi4xOCIvPjxsaW5lIHgxPSI3IiB5MT0iMiIgeDI9IjciIHkyPSIyMiIvPjxsaW5lIHgxPSIxNyIgeTE9IjIiIHgyPSIxNyIgeTI9IjIyIi8+PGxpbmUgeDE9IjIiIHkxPSIxMiIgeDI9IjIyIiB5Mj0iMTIiLz48bGluZSB4MT0iMiIgeTE9IjciIHgyPSI3IiB5Mj0iNyIvPjxsaW5lIHgxPSIyIiB5MT0iMTciIHgyPSI3IiB5Mj0iMTciLz48bGluZSB4MT0iMTciIHkxPSIxNyIgeDI9IjIyIiB5Mj0iMTciLz48bGluZSB4MT0iMTciIHkxPSI3IiB5Mj0iMjIiIHkyPSI3Ii8+PC9zdmc+'; // Tiny SVG placeholder

        const year = movie.release_date ? movie.release_date.split('-')[0] : '';

        item.innerHTML = `
            <img src="${posterSrc}" alt="${movie.title}" class="suggestion-poster">
            <div class="suggestion-info">
                <div class="suggestion-title">${movie.title}</div>
                <div class="suggestion-year">${year}</div>
            </div>
        `;

        item.addEventListener('click', () => {
            searchInput.value = movie.title; // Set input value
            searchSuggestions.classList.add('hidden'); // Hide suggestions
            closeMovieDetails(); // Close details if open
            getRecommendations(movie.id, movie.title); // Trigger recommendations directly
        });

        searchSuggestions.appendChild(item);
    });

    searchSuggestions.classList.remove('hidden');
}

function displayMovies(movies) {
    movieGrid.innerHTML = '';

    movies.forEach((movie, index) => {
        const card = document.createElement('div');
        card.className = 'movie-card';
        card.style.animationDelay = `${index * 0.05}s`;

        const posterPath = movie.poster_path
            ? `${IMAGE_BASE_URL}${movie.poster_path}`
            : null;

        const rating = movie.vote_average ? movie.vote_average.toFixed(1) : 'N/A';
        const date = movie.release_date ? movie.release_date.split('-')[0] : '';

        // Handle placeholder for missing posters
        const posterHTML = posterPath
            ? `<img src="${posterPath}" alt="${movie.title}" class="poster-image">`
            : `<div class="placeholder-poster">🎬</div>`;

        card.innerHTML = `
            <div class="poster-container">
                <div class="rating-badge">⭐ ${rating}</div>
                ${posterHTML}
            </div>
            <div class="movie-info">
                <div class="movie-title" title="${movie.title}">${movie.title}</div>
                <div class="movie-date">${date}</div>
            </div>
        `;

        // Click to view DETAILS instead of just searching
        card.addEventListener('click', () => {
            showMovieDetails(movie.id);
            window.scrollTo({ top: 0, behavior: 'smooth' });
        });

        movieGrid.appendChild(card);
    });
}

function displayMoviesWithScores(movies) {
    movieGrid.innerHTML = '';

    movies.forEach((movie, index) => {
        const card = document.createElement('div');
        card.className = 'movie-card';
        card.style.animationDelay = `${index * 0.05}s`;

        const posterPath = movie.poster_path
            ? `${IMAGE_BASE_URL}${movie.poster_path}`
            : null;

        const rating = movie.vote_average ? movie.vote_average.toFixed(1) : 'N/A';
        const date = movie.release_date ? movie.release_date.split('-')[0] : '';
        const similarityScore = movie.similarityScore ? movie.similarityScore.total : 0;

        let scoreColor = '#ff4444';
        if (similarityScore >= 0.6) scoreColor = '#44ff44';
        else if (similarityScore >= 0.4) scoreColor = '#ffaa00';
        else if (similarityScore >= 0.2) scoreColor = '#ff8800';

        const posterHTML = posterPath
            ? `<img src="${posterPath}" alt="${movie.title}" class="poster-image">`
            : `<div class="placeholder-poster">🎬</div>`;

        card.innerHTML = `
            <div class="poster-container">
                <div class="rating-badge">⭐ ${rating}</div>
                <div class="similarity-badge" style="position: absolute; top: 30px; left: 8px; background: ${scoreColor}; color: #000; padding: 2px 6px; border-radius: 4px; font-size: 0.75rem; font-weight: bold;">
                    ${(similarityScore * 100).toFixed(0)}%
                </div>
                ${posterHTML}
            </div>
            <div class="movie-info">
                <div class="movie-title" title="${movie.title}">${movie.title}</div>
                <div class="movie-date">${date}</div>
            </div>
        `;

        card.addEventListener('click', () => {
            showMovieDetails(movie.id);
            window.scrollTo({ top: 0, behavior: 'smooth' });
        });

        movieGrid.appendChild(card);
    });
}

async function showMovieDetails(movieId) {
    showLoading(true);
    movieGrid.classList.add('hidden');
    sectionTitle.classList.add('hidden');
    movieDetails.classList.add('hidden'); // Hide until loaded

    try {
        // Fetch Details
        const detailsUrl = `${BASE_URL}/movie/${movieId}?api_key=${API_KEY}&language=tr-TR`;
        const detailsRes = await fetch(detailsUrl);
        const movie = await detailsRes.json();

        // Fetch Videos (Trailers)
        const videosUrl = `${BASE_URL}/movie/${movieId}/videos?api_key=${API_KEY}&language=en-US`; // Videos often better in English fallback or tr-TR
        // Note: For trailers, sometimes English is more available. Let's try to filter.
        const videosRes = await fetch(videosUrl);
        const videosData = await videosRes.json();

        // Populate UI
        detailTitle.textContent = movie.title;
        detailDate.textContent = movie.release_date ? movie.release_date.split('-')[0] : '';
        detailRating.textContent = `⭐ ${movie.vote_average ? movie.vote_average.toFixed(1) : 'N/A'}`;
        detailRuntime.textContent = movie.runtime ? `${movie.runtime} dk` : '';
        detailOverview.textContent = movie.overview || "Özet bilgisi bulunmuyor.";

        // Stremio Link
        const stremioContainer = document.getElementById('stremioContainer');
        if (stremioContainer) {
            if (movie.imdb_id) {
                const webStremioUrl = `https://web.stremio.com/#/detail/movie/${movie.imdb_id}/${movie.imdb_id}`;
                stremioContainer.innerHTML = `
                    <a href="${webStremioUrl}" class="stremio-btn" target="_blank" rel="noopener">
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <polygon points="5 3 19 12 5 21 5 3"></polygon>
                        </svg>
                        Stremio'da İzle
                    </a>
                    <span class="stremio-hint">Web tarayıcıda Stremio'da açar</span>
                `;
            } else {
                stremioContainer.innerHTML = '<p class="stremio-unavailable">Bu film için Stremio linki bulunamadı.</p>';
            }
        }

        if (movie.poster_path) {
            detailPoster.src = `${IMAGE_BASE_URL}${movie.poster_path}`;
            detailPoster.alt = movie.title;
        } else {
            // Fallback or placeholder logic could go here
            detailPoster.src = '';
            detailPoster.alt = 'Poster Yok';
        }

        // Find Trailer
        const trailer = videosData.results.find(vid => vid.site === 'YouTube' && vid.type === 'Trailer') || videosData.results[0];

        if (trailer && trailer.site === 'YouTube') {
            trailerContainer.innerHTML = `
                <iframe 
                    src="https://www.youtube.com/embed/${trailer.key}?autoplay=0&rel=0" 
                    title="YouTube video player" 
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" 
                    allowfullscreen>
                </iframe>
            `;
        } else {
            trailerContainer.innerHTML = '<p style="color: #666; text-align: center; padding: 20px;">Fragman bulunamadı.</p>';
        }

        // Fetch Similar Movies (Recommendations)
        const recommendUrl = `${BASE_URL}/movie/${movieId}/recommendations?api_key=${API_KEY}&language=tr-TR`;
        const recommendRes = await fetch(recommendUrl);
        const recommendData = await recommendRes.json();
        displaySimilarMovies(recommendData.results ? recommendData.results.slice(0, 12) : []);

        // Show Details View
        loading.classList.add('hidden');
        movieDetails.classList.remove('hidden');

    } catch (err) {
        console.error(err);
        showError('Film detayları yüklenirken bir hata oluştu.');
        closeMovieDetails(); // Fallback to grid
    } finally {
        showLoading(false);
    }
}

function closeMovieDetails() {
    movieDetails.classList.add('hidden');
    trailerContainer.innerHTML = ''; // Stop video
    const stremioContainer = document.getElementById('stremioContainer');
    if (stremioContainer) stremioContainer.innerHTML = '';
    similarGrid.innerHTML = '';
    sectionTitle.classList.remove('hidden');
    movieGrid.classList.remove('hidden');
}

function displaySimilarMovies(movies) {
    similarGrid.innerHTML = '';
    if (movies.length === 0) {
        similarGrid.innerHTML = '<p style="color: #666;">Benzer film bulunamadı.</p>';
        return;
    }
    movies.forEach(movie => {
        const card = document.createElement('div');
        card.className = 'movie-card';
        const posterPath = movie.poster_path
            ? `${IMAGE_BASE_URL}${movie.poster_path}`
            : null;
        const rating = movie.vote_average ? movie.vote_average.toFixed(1) : 'N/A';
        const date = movie.release_date ? movie.release_date.split('-')[0] : '';
        const posterHTML = posterPath
            ? `<img src="${posterPath}" alt="${movie.title}" class="poster-image">`
            : `<div class="placeholder-poster">🎬</div>`;
        card.innerHTML = `
            <div class="poster-container">
                <div class="rating-badge">⭐ ${rating}</div>
                ${posterHTML}
            </div>
            <div class="movie-info">
                <div class="movie-title" title="${movie.title}">${movie.title}</div>
                <div class="movie-date">${date}</div>
            </div>
        `;
        card.addEventListener('click', () => {
            showMovieDetails(movie.id);
            window.scrollTo({ top: 0, behavior: 'smooth' });
        });
        similarGrid.appendChild(card);
    });
}

function showLoading(isLoading) {
    if (isLoading) {
        loading.classList.remove('hidden');
        movieGrid.classList.add('hidden');
    } else {
        loading.classList.add('hidden');
        // Only show grid if we're NOT in details mode
        if (movieDetails.classList.contains('hidden')) {
            movieGrid.classList.remove('hidden');
        }
    }
}

function showError(message) {
    if (message) {
        errorDiv.textContent = message;
        errorDiv.classList.remove('hidden');
        movieGrid.classList.add('hidden');
        movieDetails.classList.add('hidden');
    } else {
        errorDiv.classList.add('hidden');
        // Only show grid if we're NOT in details mode
        if (movieDetails.classList.contains('hidden')) {
            movieGrid.classList.remove('hidden');
        }
    }
}
