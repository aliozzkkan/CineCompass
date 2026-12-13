import {
    buildUserSignals,
    diversifyRecommendations,
    rankHiddenGemRecommendations,
    rankHybridRecommendations,
    scoreHybridMovie
} from './recommendation-engine.js?v=21';
import {
    confirmEmailVerification,
    createMovieComment,
    getCurrentAccount,
    isAppwriteConfigured,
    isAppwriteDatabaseConfigured,
    listMovieComments,
    loadUserState,
    loginAccount,
    logoutAccount,
    registerAccount,
    saveUserState,
    sendEmailVerification
} from './appwrite-service.js?v=3';
import {
    compactCustomLists,
    compactMovie,
    compactMovieList,
    compactRatings,
    storedTime
} from './user-state.js?v=1';
import {
    DAY,
    HOUR,
    MINUTE,
    buildTmdbUrl,
    createJsonClient,
    tmdbCacheKey
} from './tmdb-client.js?v=1';

// API Configuration
const API_KEY = (window.CINECOMPASS_CONFIG || window.FILM_ONERI_CONFIG)?.tmdbApiKey?.trim() || '';
const OMDB_API_KEY = (window.CINECOMPASS_RATINGS_CONFIG || window.FILM_ONERI_RATINGS_CONFIG)?.omdbApiKey?.trim() || '';
const BASE_URL = 'https://api.themoviedb.org/3';
const IMAGE_BASE_URL = 'https://image.tmdb.org/t/p/w500';
const PROVIDER_LOGO_BASE_URL = 'https://image.tmdb.org/t/p/w92';
const PROFILE_IMAGE_BASE_URL = 'https://image.tmdb.org/t/p/w185';
const BACKDROP_BASE_URL = 'https://image.tmdb.org/t/p/original';
const LANGUAGE_KEY = 'filmOneri_language';
function detectInitialLanguage() {
    const saved = localStorage.getItem(LANGUAGE_KEY);
    if (saved === 'en' || saved === 'tr') return saved;
    const preferred = navigator.languages?.length ? navigator.languages : [navigator.language || 'en'];
    return String(preferred[0] || 'en').toLowerCase().startsWith('tr') ? 'tr' : 'en';
}
let currentLanguage = detectInitialLanguage();

const ui = (turkish, english) => currentLanguage === 'en' ? english : turkish;
const tmdbLanguage = () => currentLanguage === 'en' ? 'en-US' : 'tr-TR';
const localeCode = () => currentLanguage === 'en' ? 'en-US' : 'tr-TR';
const watchRegion = () => currentLanguage === 'en' ? 'US' : 'TR';
const justWatchCountryUrl = () => `https://www.justwatch.com/${currentLanguage === 'en' ? 'us' : 'tr'}`;

// All TMDb and OMDb requests go through one client: failed statuses throw,
// identical running requests are shared and responses are cached for a while.
function safeLocalStorage() {
    try {
        return window.localStorage;
    } catch {
        return null;
    }
}
const jsonClient = createJsonClient({ storage: safeLocalStorage() });

function tmdbFetchJson(url, { ttl = 30 * MINUTE, persist = false } = {}) {
    return jsonClient.getJson(url, { ttl, persist, cacheKey: tmdbCacheKey(url) });
}

function tmdbGet(path, params = {}, { ttl = 30 * MINUTE, persist = false, language = true } = {}) {
    const query = { api_key: API_KEY, ...(language ? { language: tmdbLanguage() } : {}), ...params };
    return tmdbFetchJson(buildTmdbUrl(BASE_URL, path, query), { ttl, persist });
}

function fetchOmdb(imdbId) {
    const url = `https://www.omdbapi.com/?apikey=${encodeURIComponent(OMDB_API_KEY)}&i=${encodeURIComponent(imdbId)}&plot=short`;
    return jsonClient.getJson(url, { ttl: DAY, cacheKey: `omdb:${imdbId}` });
}

const CATEGORY_EN_LABELS = {
    horror: 'Horror', 'science-fiction': 'Science Fiction', thriller: 'Thriller', spy: 'Espionage',
    fantasy: 'Fantasy', crime: 'Crime', comedy: 'Comedy', drama: 'Drama', adventure: 'Adventure', animation: 'Animation'
};

function titleCase(value) {
    return String(value || '').replace(/\b\w/g, letter => letter.toUpperCase());
}

function getCategoryDisplayLabel(category) {
    return currentLanguage === 'en' ? CATEGORY_EN_LABELS[category.id] || titleCase(category.id) : category.label;
}

function getThemeDisplayLabel(theme) {
    return currentLanguage === 'en' ? titleCase(theme.keyword) : theme.label;
}

const STATIC_EN_TRANSLATIONS = new Map(Object.entries({
    'Ana Sayfa': 'Home', 'Keşfet': 'Discover', 'Listelerim': 'My Lists', 'Zevk Profilim': 'Taste Profile', 'Bul': 'Search',
    'Geçmişim': 'History',
    'Giriş': 'Sign In', 'Giriş Yap': 'Sign In', 'Çıkış Yap': 'Sign Out', 'ÖNE ÇIKAN ÖNERİ': 'FEATURED PICK',
    'Sana Özel Bir Film': 'A Film Picked for You', 'Film': 'Movie', 'Keşif': 'Discovery',
    'Seçimlerine göre hazırlanan sinematik öneriler burada seni bekliyor.': 'Cinematic recommendations shaped around your choices are waiting here.',
    'ÖNERİYİ GÖR': 'VIEW PICK', 'İZLEME LİSTEME EKLE': 'ADD TO WATCHLIST', 'Fragmanı izle': 'Watch trailer',
    'DETAYLI KEŞİF': 'DEEP DISCOVERY', 'Türleri birleştir, tam aradığın filmi bul.': 'Combine genres and find exactly the movie you want.',
    'Filtreleri temizle': 'Clear filters', 'Tüm türler': 'All genres', 'Tüm Türler': 'All Genres', 'Tüm Yıllar': 'All Years',
    'Filtrele': 'Filter', 'TMDb Önerileri': 'TMDb Recommendations', 'Zevkimi Belirle': 'Set My Taste', 'Alt türler': 'Subgenres',
    'Gelişmiş filtreler': 'Advanced filters', 'Puan alt sınırı': 'Minimum rating', 'Tümü': 'Any',
    'En az 8.0': 'At least 8.0', 'En az 7.0': 'At least 7.0', 'En az 6.0': 'At least 6.0', 'En az 5.0': 'At least 5.0',
    'Yıl aralığı': 'Year range', 'Film süresi': 'Runtime', '90 dk ve altı': '90 min or less',
    '120 dk ve altı': '120 min or less', '150 dk ve altı': '150 min or less', 'Temizle': 'Clear',
    'Filtreleri Uygula': 'Apply filters', 'Aktif filtreler:': 'Active filters:', 'Henüz filtre seçilmedi': 'No filters selected',
    'SANA ÖZEL FİLMLER': 'MOVIES FOR YOU', 'Kartlara tıklayarak ayrıntıları gör': 'Select a card to view details',
    'KİŞİSEL ÖNERİLER · SAKLI CEVHERLER': 'PERSONAL PICKS · HIDDEN GEMS',
    'SANA ÖZEL KEŞİFLER': 'PERSONAL DISCOVERIES', 'SAKLI CEVHERLER': 'HIDDEN GEMS',
    'Yüksek eşleşmeli, kaliteli ve daha az bilinen filmler.': 'High-match, quality films that are less widely known.',
    'BU FİLME BENZER KEŞİFLER': 'DISCOVERIES SIMILAR TO THIS MOVIE', 'BENZER SAKLI CEVHERLER': 'SIMILAR HIDDEN GEMS',
    'Seçtiğin filme benzeyen, kaliteli ve daha az bilinen filmler.': 'Quality, lesser-known films similar to your selection.',
    'Filmler hazırlanıyor...': 'Preparing movies...', 'Geri Dön': 'Back', 'Film Başlığı': 'Movie Title',
    'Puanlar ve Kaynaklar': 'Ratings and Sources', 'Kaynakların kendi ölçeğinde': 'On each source’s own scale',
    'İzleme Listesine Ekle': 'Add to Watchlist', 'Özel Listeye Ekle': 'Add to Custom List', 'Puan Ver:': 'Rate:', 'Yorumlar': 'Comments',
    'CineCompass Yorumları': 'CineCompass Comments',
    'Daha fazla film göster': 'Show more movies',
    'Yorum Yap': 'Post Comment', 'Benzer Filmler': 'Similar Movies', 'Kayıt Ol': 'Create Account',
    'Hesabın yok mu?': 'Don’t have an account?', 'Zaten hesabın var mı?': 'Already have an account?',
    'E-postanı doğrula': 'Verify your email',
    'Doğrulama e-postasını yeniden gönder': 'Resend verification email',
    'E-posta görünmüyorsa spam klasörünü de kontrol et.': 'If you cannot see the email, check your spam folder too.',
    'adresine gönderdiğimiz bağlantıya tıkla. E-postanı doğrulamadan üyelik özelliklerini kullanamazsın.': 'Click the link we sent to this address. You cannot use account features until your email is verified.',
    'Kişisel öneri motoru': 'Personal recommendation engine', 'Hangi dünyaları seviyorsun?': 'Which worlds do you love?',
    'Farklı kategorilerden 3–12 tema seç. Film akışını bu tercihlere göre hazırlayalım.': 'Choose 3–12 themes across categories. We’ll shape your movie feed around them.',
    'Profili Sıfırla': 'Reset Profile', 'Profili Kaydet': 'Save Profile', 'Kişisel koleksiyonların': 'Your personal collections',
    'Özel Listelerim': 'My Custom Lists', 'Liste Oluştur': 'Create List',
    'CineCompass — TMDb verileriyle desteklenmektedir.': 'CineCompass — Powered by TMDb data.',
    'E-posta doğrulandı': 'Email verified', 'İzleme': 'Watchlist', 'Puan': 'Ratings', 'Liste': 'Lists',
    'İzleme listem': 'My watchlist', 'Puanladıklarım': 'My ratings', 'Zevk profilim': 'Taste profile', 'Dil': 'Language'
}));

const ATTRIBUTE_EN_TRANSLATIONS = {
    'Ana navigasyon': 'Main navigation', 'CineCompass ana sayfa': 'CineCompass home', 'Film ara': 'Search movies',
    'Film, dizi veya oyuncu ara...': 'Search movies, series or actors...', 'Rastgele film': 'Random movie',
    'İzleme listem': 'My watchlist', 'Dili değiştir': 'Change language', 'Film türleri': 'Movie genres',
    'Alt türleri kapat': 'Close subgenres', 'Alt tür ara': 'Search subgenres', 'Başlangıç yılı': 'Start year',
    'Bitiş yılı': 'End year', 'Film hakkında ne düşünüyorsun?': 'What do you think about this movie?',
    'E-posta': 'Email', 'Şifre': 'Password', 'Adınız': 'Your name', 'Yeni liste adı': 'New list name', "X'te paylaş": 'Share on X',
    "WhatsApp'ta paylaş": 'Share on WhatsApp', 'Bağlantıyı kopyala': 'Copy link', 'Kapat': 'Close', 'Konum': 'Breadcrumb', 'Menüyü aç': 'Open menu', 'Mobil menü': 'Mobile menu', 'Hesap': 'Account'
};

function defaultDocumentTitle() {
    return ui('CineCompass — Detaylı Film Keşfi', 'CineCompass — Advanced Movie Discovery');
}

function applyStaticTranslations() {
    document.documentElement.lang = currentLanguage;
    document.title = defaultDocumentTitle();
    document.querySelector('meta[name="description"]')?.setAttribute('content', ui(
        'Türleri ve alt türleri birleştirerek tam aradığın filmi keşfet.',
        'Combine genres and subgenres to discover exactly the movie you want.'
    ));
    if (currentLanguage !== 'en') return;
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    nodes.forEach(node => {
        if (node.parentElement?.closest('script, style')) return;
        const trimmed = node.nodeValue.trim();
        const replacement = STATIC_EN_TRANSLATIONS.get(trimmed);
        if (replacement) node.nodeValue = node.nodeValue.replace(trimmed, replacement);
    });
    document.querySelectorAll('[placeholder], [aria-label], [title]').forEach(element => {
        ['placeholder', 'aria-label', 'title'].forEach(attribute => {
            const value = element.getAttribute(attribute);
            if (value && ATTRIBUTE_EN_TRANSLATIONS[value]) element.setAttribute(attribute, ATTRIBUTE_EN_TRANSLATIONS[value]);
        });
    });
}

const DISCOVERY_ICON_CLASSES = {
    horror: 'ph-mask-happy',
    'science-fiction': 'ph-planet',
    thriller: 'ph-detective',
    spy: 'ph-identification-badge',
    fantasy: 'ph-magic-wand',
    crime: 'ph-fingerprint',
    comedy: 'ph-smiley',
    drama: 'ph-masks-theater',
    adventure: 'ph-compass',
    animation: 'ph-sparkle'
};

// TMDb'nin geniş tür listesini daha anlamlı keşif başlıklarına böler.
// `keyword` değerleri TMDb keyword aramasında İngilizce kullanılır; kimlikler
// çalışma anında çözülür ve aynı oturum boyunca önbelleğe alınır.
const DISCOVERY_TAXONOMY = [
    {
        id: 'horror', label: 'Korku', icon: '👻', genreId: 27,
        themes: [
            ['psychological-horror', 'Psikolojik', 'psychological horror'],
            ['supernatural-horror', 'Doğaüstü', 'supernatural horror'],
            ['slasher', 'Slasher', 'slasher'],
            ['zombie', 'Zombi', 'zombie'],
            ['vampire', 'Vampir', 'vampire'],
            ['found-footage', 'Buluntu Kayıt', 'found footage'],
            ['folk-horror', 'Folk Korku', 'folk horror'],
            ['body-horror', 'Beden Korkusu', 'body horror'],
            ['cosmic-horror', 'Kozmik Korku', 'cosmic horror'],
            ['haunted-house', 'Lanetli Ev', 'haunted house'],
            ['creature-feature', 'Yaratık', 'monster'],
            ['survival-horror', 'Hayatta Kalma', 'survival horror']
        ]
    },
    {
        id: 'science-fiction', label: 'Bilim Kurgu', icon: '🚀', genreId: 878,
        themes: [
            ['time-travel', 'Zaman Yolculuğu', 'time travel'],
            ['space-exploration', 'Uzay Keşfi', 'space exploration'],
            ['alien-invasion', 'Uzaylı İstilası', 'alien invasion'],
            ['cyberpunk', 'Cyberpunk', 'cyberpunk'],
            ['artificial-intelligence', 'Yapay Zekâ', 'artificial intelligence'],
            ['dystopia', 'Distopya', 'dystopia'],
            ['post-apocalypse', 'Kıyamet Sonrası', 'post-apocalyptic future'],
            ['parallel-universe', 'Paralel Evren', 'parallel universe'],
            ['robot', 'Robotlar', 'robot'],
            ['space-opera', 'Uzay Operası', 'space opera'],
            ['genetic-engineering', 'Genetik Deneyler', 'genetic engineering'],
            ['virtual-reality', 'Sanal Gerçeklik', 'virtual reality']
        ]
    },
    {
        id: 'thriller', label: 'Gerilim', icon: '🕵️', genreId: 53,
        themes: [
            ['psychological-thriller', 'Psikolojik', 'psychological thriller'],
            ['conspiracy', 'Komplo', 'conspiracy'],
            ['hostage', 'Rehine', 'hostage'],
            ['espionage', 'Casusluk', 'espionage'],
            ['serial-killer', 'Seri Katil', 'serial killer'],
            ['survival', 'Hayatta Kalma', 'survival'],
            ['revenge', 'İntikam', 'revenge'],
            ['political-thriller', 'Politik', 'political thriller'],
            ['home-invasion', 'Ev İstilası', 'home invasion'],
            ['missing-person', 'Kayıp Kişi', 'missing person']
        ]
    },
    {
        id: 'spy', label: 'Casusluk', icon: '🪪', genreId: 53,
        themes: [
            ['political-espionage', 'Politik Casusluk', 'political thriller'],
            ['cold-war', 'Soğuk Savaş', 'cold war'],
            ['tech-espionage', 'Teknoloji Casusluğu', 'hacking'],
            ['intelligence-agency', 'İstihbarat Teşkilatları', 'intelligence agency'],
            ['covert-operation', 'Gizli Operasyonlar', 'covert operation'],
            ['double-agent', 'Çifte Ajan', 'double agent'],
            ['cyber-espionage', 'Siber Casusluk', 'cybercrime'],
            ['spy-comedy', 'Casusluk Komedisi', 'spy comedy']
        ]
    },
    {
        id: 'fantasy', label: 'Fantastik', icon: '🐉', genreId: 14,
        themes: [
            ['high-fantasy', 'Epik Fantastik', 'high fantasy'],
            ['dark-fantasy', 'Karanlık Fantastik', 'dark fantasy'],
            ['urban-fantasy', 'Şehir Fantastiği', 'urban fantasy'],
            ['magic', 'Büyü', 'magic'],
            ['mythology', 'Mitoloji', 'mythology'],
            ['dragon', 'Ejderhalar', 'dragon'],
            ['fairy-tale', 'Masal', 'fairy tale'],
            ['sword-and-sorcery', 'Kılıç ve Büyü', 'sword and sorcery'],
            ['afterlife', 'Ölümden Sonra', 'afterlife']
        ]
    },
    {
        id: 'crime', label: 'Suç', icon: '🔍', genreId: 80,
        themes: [
            ['heist', 'Soygun', 'heist'],
            ['mafia', 'Mafya', 'mafia'],
            ['detective', 'Dedektif', 'detective'],
            ['true-crime', 'Gerçek Suç', 'true crime'],
            ['courtroom', 'Mahkeme', 'courtroom'],
            ['organized-crime', 'Organize Suç', 'organized crime'],
            ['prison', 'Hapishane', 'prison'],
            ['corruption', 'Yolsuzluk', 'corruption'],
            ['drug-cartel', 'Uyuşturucu Karteli', 'drug cartel']
        ]
    },
    {
        id: 'comedy', label: 'Komedi', icon: '😂', genreId: 35,
        themes: [
            ['dark-comedy', 'Kara Mizah', 'dark comedy'],
            ['romantic-comedy', 'Romantik Komedi', 'romantic comedy'],
            ['satire', 'Hiciv', 'satire'],
            ['parody', 'Parodi', 'parody'],
            ['buddy-comedy', 'Kanka Komedisi', 'buddy comedy'],
            ['mockumentary', 'Sahte Belgesel', 'mockumentary'],
            ['coming-of-age', 'Büyüme Hikâyesi', 'coming of age'],
            ['road-trip', 'Yolculuk', 'road trip'],
            ['workplace-comedy', 'İş Yeri', 'workplace comedy']
        ]
    },
    {
        id: 'drama', label: 'Dram', icon: '🎭', genreId: 18,
        themes: [
            ['family-drama', 'Aile', 'family drama'],
            ['coming-of-age-drama', 'Büyüme', 'coming of age'],
            ['social-issues', 'Toplumsal', 'social issues'],
            ['biography', 'Biyografi', 'biography'],
            ['addiction', 'Bağımlılık', 'addiction'],
            ['grief', 'Yas ve Kayıp', 'grief'],
            ['forbidden-love', 'Yasak Aşk', 'forbidden love'],
            ['sports-drama', 'Spor', 'sport'],
            ['music-drama', 'Müzik', 'musician']
        ]
    },
    {
        id: 'adventure', label: 'Macera', icon: '🧭', genreId: 12,
        themes: [
            ['treasure-hunt', 'Hazine Avı', 'treasure hunt'],
            ['expedition', 'Keşif Gezisi', 'expedition'],
            ['jungle', 'Orman', 'jungle'],
            ['sea-adventure', 'Deniz Yolculuğu', 'sea adventure'],
            ['desert', 'Çöl', 'desert'],
            ['mountain', 'Dağcılık', 'mountain'],
            ['island', 'Issız Ada', 'island'],
            ['pirate', 'Korsanlar', 'pirate']
        ]
    },
    {
        id: 'animation', label: 'Animasyon', icon: '🎨', genreId: 16,
        themes: [
            ['anime', 'Anime', 'anime'],
            ['stop-motion', 'Stop Motion', 'stop motion'],
            ['adult-animation', 'Yetişkin Animasyonu', 'adult animation'],
            ['musical-animation', 'Müzikal', 'musical'],
            ['animal', 'Hayvanlar', 'anthropomorphic animal'],
            ['superhero-animation', 'Süper Kahraman', 'superhero'],
            ['family-animation', 'Aile', 'family'],
            ['fantasy-animation', 'Fantastik', 'magic']
        ]
    }
].map(category => ({
    ...category,
    themes: category.themes.map(([id, label, keyword]) => ({ id, label, keyword }))
}));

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
const hiddenGemsSection = document.getElementById('hiddenGemsSection');
const hiddenGemsGrid = document.getElementById('hiddenGemsGrid');
const loading = document.getElementById('loading');
const errorDiv = document.getElementById('error');
const searchSuggestions = document.getElementById('searchSuggestions');
const searchToggleBtn = document.getElementById('searchToggleBtn');
const headerSearch = document.querySelector('.header-search');
const heroBackdrop = document.getElementById('heroBackdrop');
const featuredTitle = document.getElementById('featuredTitle');
const featuredYear = document.getElementById('featuredYear');
const featuredRuntime = document.getElementById('featuredRuntime');
const featuredGenres = document.getElementById('featuredGenres');
const featuredOverview = document.getElementById('featuredOverview');
const featuredTmdbRating = document.getElementById('featuredTmdbRating');
const featuredImdbRating = document.getElementById('featuredImdbRating');
const featuredDetailBtn = document.getElementById('featuredDetailBtn');
const featuredWatchlistBtn = document.getElementById('featuredWatchlistBtn');
const featuredTrailerBtn = document.getElementById('featuredTrailerBtn');
const homeLinks = document.querySelectorAll('a[href="#home"]');
const discoverLinks = document.querySelectorAll('a[href="#discovery"]');
const detailBreadcrumbTitle = document.getElementById('detailBreadcrumbTitle');
const primaryNavLinks = document.querySelectorAll('.primary-nav-link');
let currentFeaturedMovie = null;
let currentFeaturedTrailerKey = null;
let activeResultsView = 'home';
let homepageMovies = [];

// Home feed (infinite scroll)
const HOME_FEED_AUTO_PAGE_LIMIT = 10;
const HOME_FEED_MAX_PAGES_PER_SOURCE = 20;
const homeFeedFooter = document.getElementById('homeFeedFooter');
const homeFeedSentinel = document.getElementById('homeFeedSentinel');
const homeFeedStatus = document.getElementById('homeFeedStatus');
const homeFeedMoreBtn = document.getElementById('homeFeedMoreBtn');
const homeFeed = {
    active: false,
    loading: false,
    exhausted: false,
    autoPagesLoaded: 0,
    sourceCursor: 0,
    pages: {},
    seenIds: new Set(),
    observer: null
};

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
const creditsSection = document.getElementById('creditsSection');
const creditsTitle = document.getElementById('creditsTitle');
const crewHighlights = document.getElementById('crewHighlights');
const castGrid = document.getElementById('castGrid');
const keywordsSection = document.getElementById('keywordsSection');
const keywordsTitle = document.getElementById('keywordsTitle');
const keywordList = document.getElementById('keywordList');
const tmdbReviewsSection = document.getElementById('tmdbReviewsSection');
const tmdbReviewsTitle = document.getElementById('tmdbReviewsTitle');
const tmdbReviewsList = document.getElementById('tmdbReviewsList');
const publicListsSection = document.getElementById('publicListsSection');
const publicListsTitle = document.getElementById('publicListsTitle');
const publicListsGrid = document.getElementById('publicListsGrid');
const personModal = document.getElementById('personModal');
const closePersonModalBtn = document.getElementById('closePersonModal');
const personModalLoading = document.getElementById('personModalLoading');
const personModalBody = document.getElementById('personModalBody');
const personPortrait = document.getElementById('personPortrait');
const personName = document.getElementById('personName');
const personMeta = document.getElementById('personMeta');
const personBiography = document.getElementById('personBiography');
const personTmdbLink = document.getElementById('personTmdbLink');
const personMoviesTitle = document.getElementById('personMoviesTitle');
const personMoviesGrid = document.getElementById('personMoviesGrid');
const collectionSection = document.getElementById('collectionSection');
const collectionTitle = document.getElementById('collectionTitle');
const collectionName = document.getElementById('collectionName');
const collectionGrid = document.getElementById('collectionGrid');
const similarGrid = document.getElementById('similarGrid');
const detailHiddenGemsSection = document.getElementById('detailHiddenGemsSection');
const detailHiddenGemsGrid = document.getElementById('detailHiddenGemsGrid');
const externalRatingsGrid = document.getElementById('externalRatingsGrid');
const externalLinks = document.getElementById('externalLinks');
let activeExternalRatingsMovieId = null;
let activePersonRequestId = null;
let youtubeApiPromise = null;

function loadYouTubePlayerApi() {
    if (window.YT?.Player) return Promise.resolve(window.YT);
    if (youtubeApiPromise) return youtubeApiPromise;
    youtubeApiPromise = new Promise(resolve => {
        const previousReadyHandler = window.onYouTubeIframeAPIReady;
        window.onYouTubeIframeAPIReady = () => {
            if (typeof previousReadyHandler === 'function') previousReadyHandler();
            resolve(window.YT);
        };
        const script = document.createElement('script');
        script.src = 'https://www.youtube.com/iframe_api';
        script.async = true;
        document.head.appendChild(script);
    });
    return youtubeApiPromise;
}

function renderTrailerEmbedFallback(videoKey, watchUrl) {
    if (!trailerContainer || trailerContainer.dataset.videoKey !== videoKey) return;
    trailerContainer.innerHTML = `
        <a class="trailer-preview" href="${watchUrl}" target="_blank" rel="noopener">
            <img src="https://i.ytimg.com/vi/${encodeURIComponent(videoKey)}/hqdefault.jpg" alt="${escapeHTML(ui('Fragman önizlemesi', 'Trailer preview'))}">
            <span class="trailer-preview-play"><i class="ph-fill ph-play"></i></span>
            <span class="trailer-preview-message">
                <strong>${ui('YouTube bu tarayıcıda gömülü oynatmayı engelledi', 'YouTube blocked embedded playback in this browser')}</strong>
                <small>${ui("Fragmanı YouTube'da aç", 'Open the trailer on YouTube')}</small>
            </span>
        </a>
    `;
}

async function monitorTrailerPlayer(playerId, videoKey, watchUrl) {
    try {
        const YouTube = await loadYouTubePlayerApi();
        if (!document.getElementById(playerId)) return;
        new YouTube.Player(playerId, {
            events: {
                onError: event => {
                    if ([101, 150, 153].includes(event.data)) renderTrailerEmbedFallback(videoKey, watchUrl);
                }
            }
        });
    } catch (error) {
        console.warn('YouTube player monitoring unavailable:', error);
    }
}

// User System
let currentUser = null;
let pendingVerificationUser = null;
const USER_DATA_PREFIX = 'filmOneri_userData_';
const LEGACY_USERS_KEY = 'filmOneri_users';
const LEGACY_CURRENT_USER_KEY = 'filmOneri_currentUser';
const VERIFICATION_SENT_PREFIX = 'filmOneri_verificationSent_';
const VERIFICATION_RESEND_DELAY = 60 * 1000;
const TASTE_PROFILE_KEY = 'filmOneri_tasteProfile';
const MIN_TASTE_SELECTIONS = 3;
const MAX_TASTE_SELECTIONS = 12;
const USER_STATE_SYNC_DELAY = 500;
let userStateSyncTimer = null;
let userStateSyncPromise = Promise.resolve();

let tasteProfile = loadTasteProfile();
let draftTasteProfile = new Set(tasteProfile);
let activeTasteCategoryId = getInitialTasteCategoryId();

function loadTasteProfile() {
    try {
        const savedProfile = JSON.parse(localStorage.getItem(TASTE_PROFILE_KEY) || '[]');
        return Array.isArray(savedProfile) ? savedProfile.filter(isValidTastePreference) : [];
    } catch {
        return [];
    }
}

function isValidTastePreference(preferenceKey) {
    if (typeof preferenceKey !== 'string') return false;
    const [categoryId, themeId] = preferenceKey.split(':');
    return DISCOVERY_TAXONOMY.some(category =>
        category.id === categoryId && category.themes.some(theme => theme.id === themeId)
    );
}

function getTastePreference(preferenceKey) {
    const [categoryId, themeId] = preferenceKey.split(':');
    const category = DISCOVERY_TAXONOMY.find(item => item.id === categoryId);
    const theme = category?.themes.find(item => item.id === themeId);
    return category && theme ? { category, theme, key: preferenceKey } : null;
}

function getInitialTasteCategoryId() {
    const firstPreference = tasteProfile.map(getTastePreference).find(Boolean);
    return firstPreference?.category.id || DISCOVERY_TAXONOMY[0].id;
}

// User Elements
const loginBtn = document.getElementById('loginBtn');
const loginModal = document.getElementById('loginModal');
const registerModal = document.getElementById('registerModal');
const verificationModal = document.getElementById('verificationModal');
const closeLoginModal = document.getElementById('closeLoginModal');
const closeRegisterModal = document.getElementById('closeRegisterModal');
const closeVerificationModal = document.getElementById('closeVerificationModal');
const loginForm = document.getElementById('loginForm');
const registerForm = document.getElementById('registerForm');
const showRegister = document.getElementById('showRegister');
const showLogin = document.getElementById('showLogin');
const verificationEmail = document.getElementById('verificationEmail');
const resendVerificationBtn = document.getElementById('resendVerificationBtn');
const userDropdown = document.getElementById('userDropdown');
const userName = document.getElementById('userName');
const logoutBtn = document.getElementById('logoutBtn');
const watchlistLink = document.getElementById('watchlistLink');
const accountAvatar = document.getElementById('accountAvatar');
const accountEmail = document.getElementById('accountEmail');
const accountWatchlistCount = document.getElementById('accountWatchlistCount');
const accountRatingsCount = document.getElementById('accountRatingsCount');
const accountListsCount = document.getElementById('accountListsCount');
const accountTasteValue = document.getElementById('accountTasteValue');
const accountLanguageValue = document.getElementById('accountLanguageValue');
const mobileAccountAvatar = document.getElementById('mobileAccountAvatar');
const mobileAccountName = document.getElementById('mobileAccountName');
const mobileAccountEmail = document.getElementById('mobileAccountEmail');
const mobileMenuBtn = document.getElementById('mobileMenuBtn');
const mobileMenuPanel = document.getElementById('mobileMenuPanel');
const mobileMenuUser = document.getElementById('mobileMenuUser');
const mobileLoginBtn = document.getElementById('mobileLoginBtn');
const mobileLogoutBtn = document.getElementById('mobileLogoutBtn');
const tasteProfileBtn = document.getElementById('tasteProfileBtn');
const tasteProfileModal = document.getElementById('tasteProfileModal');
const closeTasteProfileModal = document.getElementById('closeTasteProfileModal');
const tasteCategoryTabs = document.getElementById('tasteCategoryTabs');
const tasteThemeGrid = document.getElementById('tasteThemeGrid');
const tasteProfileCount = document.getElementById('tasteProfileCount');
const saveTasteProfileBtn = document.getElementById('saveTasteProfileBtn');
const resetTasteProfileBtn = document.getElementById('resetTasteProfileBtn');
const personalizedCtaBtn = document.getElementById('personalizedCtaBtn');
const personalizedBannerTitle = document.getElementById('personalizedBannerTitle');
const personalizedBannerText = document.getElementById('personalizedBannerText');
const customListsLink = document.getElementById('customListsLink');
const customListsModal = document.getElementById('customListsModal');
const closeCustomListsModal = document.getElementById('closeCustomListsModal');
const createListForm = document.getElementById('createListForm');
const newListName = document.getElementById('newListName');
const customListsGrid = document.getElementById('customListsGrid');
const customListsHint = document.getElementById('customListsHint');
const languageToggleBtn = document.getElementById('languageToggleBtn');
const languageLabel = document.getElementById('languageLabel');

applyStaticTranslations();
if (languageLabel) languageLabel.textContent = currentLanguage.toUpperCase();
function toggleLanguage() {
    localStorage.setItem(LANGUAGE_KEY, currentLanguage === 'tr' ? 'en' : 'tr');
    window.location.reload();
}
languageToggleBtn?.addEventListener('click', toggleLanguage);

// Initialize User System
async function initUserSystem() {
    scrubLegacyAuthStorage();
    try {
        const verificationResult = await processEmailVerificationCallback();
        const accountUser = await getCurrentAccount();
        if (accountUser?.emailVerification) {
            currentUser = await hydrateUserState(accountUser);
            pendingVerificationUser = null;
            if (verificationResult === 'success') {
                showNotification(ui('E-posta doğrulandı. Üyeliğin artık aktif!', 'Email verified. Your account is now active!'));
            }
        } else {
            currentUser = null;
            pendingVerificationUser = accountUser || null;
            if (accountUser) {
                try {
                    await requestVerificationEmail(accountUser);
                } catch (error) {
                    console.error('Appwrite verification email could not be sent:', error);
                }
                showVerificationModal(accountUser);
                if (verificationResult === 'error') {
                    showNotification(ui('Doğrulama bağlantısı geçersiz veya süresi dolmuş.', 'The verification link is invalid or has expired.'), 'error');
                }
            }
        }
    } catch (error) {
        console.error('Appwrite session could not be loaded:', error);
        currentUser = null;
    }
    updateUserUI();
    updatePersonalizedBanner();

    // Event Listeners
    loginBtn.addEventListener('click', () => {
        if (!currentUser) {
            showModal(loginModal);
            return;
        }
        const willOpen = userDropdown.classList.contains('hidden');
        if (willOpen) renderAccountMenu();
        userDropdown.classList.toggle('hidden', !willOpen);
        loginBtn.setAttribute('aria-expanded', String(willOpen));
    });
    document.addEventListener('keydown', event => {
        if (event.key !== 'Escape' || userDropdown.classList.contains('hidden')) return;
        userDropdown.classList.add('hidden');
        loginBtn.setAttribute('aria-expanded', 'false');
        loginBtn.focus();
    });
    closeLoginModal.addEventListener('click', () => hideModal(loginModal));
    closeRegisterModal.addEventListener('click', () => hideModal(registerModal));
    closeVerificationModal.addEventListener('click', () => hideModal(verificationModal));
    showRegister.addEventListener('click', (e) => {
        e.preventDefault();
        hideModal(loginModal);
        showModal(registerModal);
    });
    showLogin.addEventListener('click', (e) => {
        e.preventDefault();
        hideModal(registerModal);
        showModal(loginModal);
    });

    loginForm.addEventListener('submit', handleLogin);
    registerForm.addEventListener('submit', handleRegister);
    resendVerificationBtn.addEventListener('click', handleResendVerification);
    logoutBtn.addEventListener('click', handleLogout);
    customListsLink?.addEventListener('click', () => openCustomLists());
    closeCustomListsModal?.addEventListener('click', () => hideModal(customListsModal));
    createListForm?.addEventListener('submit', handleCreateList);

    // Close modal on outside click
    window.addEventListener('click', (e) => {
        if (e.target === loginModal) hideModal(loginModal);
        if (e.target === registerModal) hideModal(registerModal);
        if (e.target === verificationModal) hideModal(verificationModal);
        if (e.target === customListsModal) hideModal(customListsModal);
    });

    // User dropdown toggle
    document.addEventListener('click', (e) => {
        if (e.target.closest('.user-menu')) return;
        userDropdown.classList.add('hidden');
        loginBtn.setAttribute('aria-expanded', 'false');
    });
}

function getVerificationRedirectUrl() {
    const url = new URL(window.location.href);
    url.search = '';
    url.hash = '';
    url.searchParams.set('verifyEmail', '1');
    return url.toString();
}

async function processEmailVerificationCallback() {
    const params = new URLSearchParams(window.location.search);
    const userId = params.get('userId');
    const secret = params.get('secret');
    if (!userId || !secret) return null;
    try {
        await confirmEmailVerification({ userId, secret });
        params.delete('userId');
        params.delete('secret');
        params.delete('expire');
        params.delete('verifyEmail');
        const query = params.toString();
        window.history.replaceState({}, document.title, `${window.location.pathname}${query ? `?${query}` : ''}${window.location.hash}`);
        return 'success';
    } catch (error) {
        console.error('Appwrite email verification failed:', error);
        return 'error';
    }
}

async function requestVerificationEmail(accountUser, force = false) {
    if (!accountUser?.$id || accountUser.emailVerification) return false;
    const key = `${VERIFICATION_SENT_PREFIX}${accountUser.$id}`;
    const lastSentAt = Number(localStorage.getItem(key) || 0);
    if (!force && Date.now() - lastSentAt < VERIFICATION_RESEND_DELAY) return false;
    await sendEmailVerification(getVerificationRedirectUrl());
    localStorage.setItem(key, String(Date.now()));
    return true;
}

function showVerificationModal(accountUser) {
    pendingVerificationUser = accountUser;
    verificationEmail.textContent = accountUser.email || '';
    showModal(verificationModal);
}

async function handleResendVerification() {
    if (!pendingVerificationUser) return;
    resendVerificationBtn.disabled = true;
    try {
        const sent = await requestVerificationEmail(pendingVerificationUser);
        showNotification(sent
            ? ui('Doğrulama e-postası yeniden gönderildi.', 'Verification email sent again.')
            : ui('Yeni e-posta göndermeden önce bir dakika bekle.', 'Please wait one minute before requesting another email.'));
    } catch (error) {
        console.error('Appwrite verification email could not be sent:', error);
        showNotification(ui('Doğrulama e-postası gönderilemedi.', 'Verification email could not be sent.'), 'error');
    } finally {
        resendVerificationBtn.disabled = false;
    }
}

// Applies saved data (local cache or Appwrite) to a user in compact form.
function applyStoredUserData(user, data) {
    user.watchlist = compactMovieList(data.watchlist);
    user.ratings = compactRatings(data.ratings);
    user.history = compactMovieList(data.history, ['viewedAt']).slice(0, 100);
    user.tasteProfile = Array.isArray(data.tasteProfile) ? data.tasteProfile.filter(isValidTastePreference) : [];
    user.customLists = compactCustomLists(data.customLists);
    user.updatedAt = data.updatedAt || null;
}

function getUserDataKey(userId) {
    return `${USER_DATA_PREFIX}${userId}`;
}

function scrubLegacyAuthStorage() {
    try {
        const legacyUsers = JSON.parse(localStorage.getItem(LEGACY_USERS_KEY) || '[]');
        if (Array.isArray(legacyUsers) && legacyUsers.length) {
            const safeUsers = legacyUsers.map(({ password: _removedPassword, ...user }) => user);
            localStorage.setItem(LEGACY_USERS_KEY, JSON.stringify(safeUsers));
        }
    } catch {
        localStorage.removeItem(LEGACY_USERS_KEY);
    }
    localStorage.removeItem(LEGACY_CURRENT_USER_KEY);
}

function takeLegacyUserData(email) {
    try {
        const legacyUsers = JSON.parse(localStorage.getItem(LEGACY_USERS_KEY) || '[]');
        if (!Array.isArray(legacyUsers)) return {};
        const legacyIndex = legacyUsers.findIndex(user => user.email?.toLowerCase() === email?.toLowerCase());
        if (legacyIndex === -1) return {};
        const [legacyUser] = legacyUsers.splice(legacyIndex, 1);
        if (legacyUsers.length) localStorage.setItem(LEGACY_USERS_KEY, JSON.stringify(legacyUsers));
        else localStorage.removeItem(LEGACY_USERS_KEY);
        return {
            watchlist: legacyUser.watchlist,
            ratings: legacyUser.ratings,
            history: legacyUser.history
        };
    } catch {
        return {};
    }
}

function createUserState(accountUser) {
    let localData = {};
    let migratedLegacyData = false;
    try {
        localData = JSON.parse(localStorage.getItem(getUserDataKey(accountUser.$id)) || '{}');
    } catch {
        localData = {};
    }
    if (!Object.keys(localData).length) {
        localData = takeLegacyUserData(accountUser.email);
        migratedLegacyData = Object.keys(localData).length > 0;
    }
    const userState = {
        id: accountUser.$id,
        name: accountUser.name || accountUser.email?.split('@')[0] || ui('Kullanıcı', 'User'),
        email: accountUser.email
    };
    applyStoredUserData(userState, {
        ...localData,
        customLists: Array.isArray(localData.customLists) ? localData.customLists : loadLegacyCustomLists(accountUser.$id)
    });
    if (migratedLegacyData) cacheUserState(userState);
    return userState;
}

function loadLegacyCustomLists(userId) {
    try {
        const lists = JSON.parse(localStorage.getItem('filmOneri_customLists') || '{}');
        return Array.isArray(lists[userId]) ? lists[userId] : [];
    } catch {
        return [];
    }
}

function serializeUserState(user = currentUser) {
    if (!user) return null;
    return {
        schemaVersion: 2,
        watchlist: compactMovieList(user.watchlist),
        ratings: compactRatings(user.ratings),
        history: compactMovieList(user.history, ['viewedAt']).slice(0, 100),
        tasteProfile: user.tasteProfile || [],
        customLists: compactCustomLists(user.customLists),
        updatedAt: user.updatedAt || new Date().toISOString()
    };
}

function cacheUserState(user = currentUser) {
    if (!user) return;
    localStorage.setItem(getUserDataKey(user.id), JSON.stringify(serializeUserState(user)));
}

async function hydrateUserState(accountUser) {
    const guestTasteProfile = loadTasteProfile();
    const localUser = createUserState(accountUser);
    let needsUpload = false;

    if (isAppwriteDatabaseConfigured()) {
        try {
            const remote = await loadUserState(accountUser.$id);
            // The newer copy wins: a change made while the sync failed (offline,
            // tab closed) stays in the local cache with a later updatedAt and
            // must not be overwritten by the older copy on the server.
            if (remote && storedTime(remote.updatedAt) >= storedTime(localUser.updatedAt)) {
                applyStoredUserData(localUser, remote);
            } else {
                needsUpload = true;
            }
        } catch (error) {
            console.warn('Appwrite user state could not be loaded; local cache is being used:', error);
        }
    }

    // A taste profile chosen before signing in is kept when the account has none.
    if (!localUser.tasteProfile.length && guestTasteProfile.length) {
        localUser.tasteProfile = guestTasteProfile;
        needsUpload = true;
    }
    if (needsUpload || !localUser.updatedAt) localUser.updatedAt = new Date().toISOString();
    cacheUserState(localUser);
    if (needsUpload) await syncCurrentUserNow(localUser);

    tasteProfile = localUser.tasteProfile;
    draftTasteProfile = new Set(tasteProfile);
    localStorage.removeItem(TASTE_PROFILE_KEY);
    return localUser;
}

// Returns true once the state is on the server.
async function syncCurrentUserNow(user = currentUser) {
    if (!user || !isAppwriteDatabaseConfigured()) return false;
    const userId = user.id;
    const state = serializeUserState(user);
    userStateSyncPromise = userStateSyncPromise
        .catch(() => undefined)
        .then(() => saveUserState(userId, state));
    try {
        await userStateSyncPromise;
        return true;
    } catch (error) {
        console.warn('Appwrite user state sync failed; changes remain in the local cache:', error);
        return false;
    }
}

function persistCurrentUserData() {
    if (!currentUser) return;
    currentUser.updatedAt = new Date().toISOString();
    cacheUserState();
    clearTimeout(userStateSyncTimer);
    userStateSyncTimer = setTimeout(() => {
        userStateSyncTimer = null;
        syncCurrentUserNow();
    }, USER_STATE_SYNC_DELAY);
}

// Sends a pending change right away when the tab is hidden or closed, so it
// is not lost in the sync delay.
function flushPendingUserStateSync() {
    if (!userStateSyncTimer) return;
    clearTimeout(userStateSyncTimer);
    userStateSyncTimer = null;
    syncCurrentUserNow();
}

document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') flushPendingUserStateSync();
});
window.addEventListener('pagehide', flushPendingUserStateSync);

function showModal(modal) {
    modal.classList.remove('hidden');
}

function hideModal(modal) {
    modal.classList.add('hidden');
}

async function handleLogin(e) {
    e.preventDefault();
    const email = document.getElementById('loginEmail').value;
    const password = document.getElementById('loginPassword').value;
    if (!isAppwriteConfigured()) {
        showNotification(ui('Appwrite henüz yapılandırılmadı.', 'Appwrite is not configured yet.'), 'error');
        return;
    }
    try {
        const activeAccount = await getCurrentAccount();
        if (activeAccount) await logoutAccount();
        const accountUser = await loginAccount({ email, password });
        if (!accountUser.emailVerification) {
            currentUser = null;
            pendingVerificationUser = accountUser;
            hideModal(loginModal);
            showVerificationModal(accountUser);
            try {
                const sent = await requestVerificationEmail(accountUser);
                showNotification(sent
                    ? ui('Giriş için önce e-posta adresini doğrula. Yeni bağlantıyı gönderdik.', 'Verify your email before signing in. We sent a new link.')
                    : ui('Giriş için önce e-posta adresini doğrula.', 'Verify your email address before signing in.'), 'error');
            } catch (error) {
                console.error('Appwrite verification email could not be sent:', error);
                showNotification(ui('Giriş için önce e-posta adresini doğrula.', 'Verify your email address before signing in.'), 'error');
            }
            return;
        }
        currentUser = await hydrateUserState(accountUser);
        pendingVerificationUser = null;
        hideModal(loginModal);
        updateUserUI();
        updatePersonalizedBanner();
        showNotification(ui('Giriş başarılı!', 'Signed in successfully!'));
        loginForm.reset();
    } catch (error) {
        console.error('Appwrite login failed:', error);
        showNotification(ui('E-posta veya şifre hatalı!', 'Incorrect email or password!'), 'error');
    }
}

async function handleRegister(e) {
    e.preventDefault();
    const name = document.getElementById('registerName').value;
    const email = document.getElementById('registerEmail').value;
    const password = document.getElementById('registerPassword').value;
    if (!isAppwriteConfigured()) {
        showNotification(ui('Appwrite henüz yapılandırılmadı.', 'Appwrite is not configured yet.'), 'error');
        return;
    }
    try {
        const accountUser = await registerAccount({ name, email, password });
        currentUser = null;
        pendingVerificationUser = accountUser;
        hideModal(registerModal);
        updateUserUI();
        registerForm.reset();
        showVerificationModal(accountUser);
        try {
            await requestVerificationEmail(accountUser, true);
            showNotification(ui('Kayıt oluşturuldu. Doğrulama bağlantısını e-postana gönderdik.', 'Account created. We sent a verification link to your email.'));
        } catch (error) {
            console.error('Appwrite verification email could not be sent:', error);
            showNotification(ui('Hesabın oluşturuldu fakat doğrulama e-postası gönderilemedi. Yeniden gönder düğmesini kullan.', 'Your account was created, but the verification email could not be sent. Use the resend button.'), 'error');
        }
    } catch (error) {
        console.error('Appwrite registration failed:', error);
        const message = error?.code === 409
            ? ui('Bu e-posta adresi zaten kayıtlı!', 'This email address is already registered!')
            : ui('Kayıt oluşturulamadı. Bilgilerinizi kontrol edin.', 'Account could not be created. Check your details.');
        showNotification(message, 'error');
    }
}

async function handleLogout() {
    try {
        clearTimeout(userStateSyncTimer);
        userStateSyncTimer = null;
        const signedOutUserId = currentUser?.id;
        const synced = await syncCurrentUserNow();
        if (isAppwriteDatabaseConfigured() && !synced) {
            showNotification(ui(
                'Son değişikliklerin kaydedilemedi. Bağlantını kontrol edip tekrar çıkış yap.',
                'Your latest changes could not be saved. Check your connection and sign out again.'
            ), 'error');
            return;
        }
        await logoutAccount();
        // The server has the data, so this device keeps no copy of the
        // signed-out user's watchlist, ratings and history.
        if (synced && signedOutUserId) localStorage.removeItem(getUserDataKey(signedOutUserId));
        currentUser = null;
        tasteProfile = loadTasteProfile();
        draftTasteProfile = new Set(tasteProfile);
        userDropdown.classList.add('hidden');
        updateUserUI();
        updatePersonalizedBanner();
        showNotification(ui('Çıkış yapıldı.', 'Signed out.'));
    } catch (error) {
        console.error('Appwrite logout failed:', error);
        showNotification(ui('Çıkış yapılamadı.', 'Could not sign out.'), 'error');
    }
}

// Up to two initials from the name ("ali baba" -> "AB"), else the email's first letter.
function getUserInitials(user) {
    const words = String(user?.name || '').trim().split(/\s+/).filter(Boolean);
    const initials = words.length > 1 ? words[0][0] + words[words.length - 1][0] : (words[0] || user?.email || '?')[0];
    return initials.toLocaleUpperCase(localeCode());
}

// Fills the account menu (desktop dropdown and the mobile menu's account block).
function renderAccountMenu() {
    if (!currentUser) return;
    const initials = getUserInitials(currentUser);
    [accountAvatar, mobileAccountAvatar].forEach(element => { if (element) element.textContent = initials; });
    userName.textContent = currentUser.name;
    if (mobileAccountName) mobileAccountName.textContent = currentUser.name;
    [accountEmail, mobileAccountEmail].forEach(element => { if (element) element.textContent = currentUser.email || ''; });
    if (accountWatchlistCount) accountWatchlistCount.textContent = String(currentUser.watchlist.length);
    if (accountRatingsCount) accountRatingsCount.textContent = String(Object.keys(currentUser.ratings).length);
    if (accountListsCount) accountListsCount.textContent = String(currentUser.customLists.length);
    const themeCount = tasteProfile.length;
    if (accountTasteValue) accountTasteValue.textContent = themeCount ? ui(`${themeCount} tema`, `${themeCount} themes`) : ui('Ayarla', 'Set up');
    if (accountLanguageValue) accountLanguageValue.textContent = currentLanguage === 'en' ? 'English' : 'Türkçe';
}

function updateUserUI() {
    mobileMenuUser?.classList.toggle('hidden', !currentUser);
    mobileLoginBtn?.classList.toggle('hidden', Boolean(currentUser));
    mobileLogoutBtn?.classList.toggle('hidden', !currentUser);
    // On narrow screens only the avatar shows, so the button needs its own name.
    loginBtn.setAttribute('aria-label', currentUser
        ? ui(`Hesap menüsü: ${currentUser.name}`, `Account menu: ${currentUser.name}`)
        : ui('Giriş Yap', 'Sign In'));
    if (currentUser) {
        loginBtn.innerHTML = `<span class="profile-avatar profile-avatar-initials">${escapeHTML(getUserInitials(currentUser))}</span><span>${escapeHTML(currentUser.name)}</span><i class="ph ph-caret-down"></i>`;
        renderAccountMenu();
    } else {
        loginBtn.innerHTML = `<span class="profile-avatar"><i class="ph ph-user"></i></span><span>${ui('Giriş Yap', 'Sign In')}</span><i class="ph ph-caret-down"></i>`;
    }
}

function localizeRuntimeText(message) {
    if (currentLanguage !== 'en' || !message) return message;
    const messages = {
        'Kişisel öneriler için config.local.js dosyasına TMDb API anahtarınızı ekleyin.': 'Add your TMDb API key to config.local.js for personalized recommendations.',
        'Zevk profiline uygun film bulunamadı. Profiline farklı temalar eklemeyi dene.': 'No movies matched your taste profile. Try adding different themes.',
        'Kişisel öneriler hazırlanamadı. Bağlantını ve API anahtarını kontrol et.': 'Personalized recommendations could not be prepared. Check your connection and API key.',
        'Detaylı keşif için config.local.js dosyasına TMDb API anahtarınızı ekleyin.': 'Add your TMDb API key to config.local.js for deep discovery.',
        'Filtrelere uygun film bulunamadı.': 'No movies matched these filters.',
        'Filtreleme sırasında bir hata oluştu.': 'An error occurred while filtering.',
        'Rastgele film seçilirken hata oluştu.': 'An error occurred while choosing a random movie.',
        'Filmler yüklenirken hata oluştu.': 'An error occurred while loading movies.',
        'İzleme listesi için giriş yapmalısınız.': 'Please sign in to use your watchlist.',
        'Önce giriş yapmalısınız!': 'Please sign in first!',
        'Lütfen config.local.js dosyasına kendi TMDb API anahtarınızı ekleyin.': 'Please add your TMDb API key to config.local.js.',
        'Bir hata oluştu. Lütfen internet bağlantınızı veya API anahtarınızı kontrol edin.': 'Something went wrong. Check your internet connection or API key.',
        'Öneriler alınırken bir hata oluştu.': 'An error occurred while loading recommendations.',
        'Film detayları alınamadı.': 'Movie details could not be loaded.',
        'İçerik bazlı öneriler hesaplanırken hata oluştu.': 'An error occurred while calculating content-based recommendations.',
        'Liste oluşturuldu!': 'List created!', 'Listeye eklendi!': 'Added to list!'
    };
    if (messages[message]) return messages[message];
    let match = message.match(/^"(.+)" için sonuç bulunamadı\.$/);
    if (match) return `No results found for “${match[1]}”.`;
    match = message.match(/^(.+) için benzer film önerisi bulunamadı\.$/);
    if (match) return `No similar movie recommendations were found for ${match[1]}.`;
    match = message.match(/^(.+) için aday film bulunamadı\.$/);
    if (match) return `No candidate movies were found for ${match[1]}.`;
    return message;
}

function showNotification(message, type = 'success') {
    const notification = document.createElement('div');
    notification.className = `notification ${type}`;
    notification.textContent = localizeRuntimeText(message);
    notification.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        padding: 12px 24px;
        border-radius: 8px;
        color: white;
        font-weight: 500;
        z-index: 3000;
        animation: slideIn 0.3s ease;
        background: ${type === 'error' ? '#ef4444' : '#22c55e'};
    `;
    document.body.appendChild(notification);
    
    setTimeout(() => {
        notification.style.animation = 'slideOut 0.3s ease';
        setTimeout(() => notification.remove(), 300);
    }, 3000);
}

// Watchlist Functions
function addToWatchlist(movie) {
    if (!currentUser) {
        showNotification(ui('Önce giriş yapmalısınız!', 'Please sign in first!'), 'error');
        showModal(loginModal);
        return false;
    }
    
    if (currentUser) {
        if (!currentUser.watchlist.find(m => m.id === movie.id)) {
            currentUser.watchlist.push(compactMovie(movie));
            persistCurrentUserData();
            showNotification(ui('İzleme listesine eklendi!', 'Added to your watchlist!'));
            return true;
        } else {
            showNotification(ui('Bu film zaten listenizde!', 'This movie is already in your watchlist!'), 'error');
            return false;
        }
    }
}

function removeFromWatchlist(movieId) {
    if (!currentUser) return;
    currentUser.watchlist = currentUser.watchlist.filter(m => m.id !== movieId);
    persistCurrentUserData();
    showNotification(ui('İzleme listesinden çıkarıldı.', 'Removed from your watchlist.'));
}

function isInWatchlist(movieId) {
    if (!currentUser) return false;
    return currentUser.watchlist.some(m => m.id === movieId);
}

// Rating Functions
function rateMovie(movie, rating) {
    if (!currentUser) {
        showNotification(ui('Önce giriş yapmalısınız!', 'Please sign in first!'), 'error');
        showModal(loginModal);
        return false;
    }
    
    currentUser.ratings[movie.id] = { movie: compactMovie(movie), rating, date: new Date().toISOString() };
    persistCurrentUserData();
    showNotification(ui(`${rating} yıldız verdiniz!`, `You rated it ${rating} stars!`));
    return true;
}

function getMovieRating(movieId) {
    if (!currentUser) return 0;
    return currentUser.ratings[movieId]?.rating || 0;
}

// History Functions
function addToHistory(movie) {
    if (!currentUser) return;
    currentUser.history = currentUser.history.filter(m => m.id !== movie.id);
    currentUser.history.unshift({ ...compactMovie(movie), viewedAt: new Date().toISOString() });
    currentUser.history = currentUser.history.slice(0, 100);
    persistCurrentUserData();
}

// Event Listeners
searchBtn.addEventListener('click', handleSearch);
searchInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') {
        searchSuggestions.classList.add('hidden');
        handleSearch();
    }
});

searchToggleBtn?.addEventListener('click', () => {
    const willOpen = !headerSearch?.classList.contains('open');
    headerSearch?.classList.toggle('open', willOpen);
    searchToggleBtn.setAttribute('aria-expanded', String(willOpen));
    if (willOpen) setTimeout(() => searchInput.focus(), 80);
});

document.addEventListener('click', event => {
    if (!headerSearch?.classList.contains('open')) return;
    if (event.target.closest('.header-search')) return;
    headerSearch.classList.remove('open');
    searchToggleBtn?.setAttribute('aria-expanded', 'false');
});

// Filter Elements
const genreFilter = document.getElementById('genreFilter');
const yearFilter = document.getElementById('yearFilter');
const ratingFilter = document.getElementById('ratingFilter');
const filterBtn = document.getElementById('filterBtn');
const clearFiltersBtn = document.getElementById('clearFiltersBtn');
const discoveryCategories = document.getElementById('discoveryCategories');
const discoveryThemes = document.getElementById('discoveryThemes');
const deepSelectionCount = document.getElementById('deepSelectionCount');
const applyDeepDiscoveryBtn = document.getElementById('applyDeepDiscoveryBtn');
const searchSelectedFiltersBtn = document.getElementById('searchSelectedFiltersBtn');
const clearDeepDiscoveryBtn = document.getElementById('clearDeepDiscoveryBtn');
const discoveryPopover = document.getElementById('discoveryPopover');
const closeDiscoveryPopoverBtn = document.getElementById('closeDiscoveryPopover');
const themeSearchInput = document.getElementById('themeSearchInput');
const activeFilters = document.getElementById('activeFilters');
const yearStartFilter = document.getElementById('yearStartFilter');
const yearEndFilter = document.getElementById('yearEndFilter');
const runtimeFilter = document.getElementById('runtimeFilter');
const allGenresBtn = document.getElementById('allGenresBtn');
const popoverTitle = document.getElementById('popoverTitle');

let activeDiscoveryCategoryId = null;
const selectedDiscoveryThemes = new Set();
const keywordIdCache = new Map();

// Filter Event Listeners
if (filterBtn) filterBtn.addEventListener('click', applyFilters);
if (clearFiltersBtn) clearFiltersBtn.addEventListener('click', clearFilters);

function getActiveDiscoveryCategory() {
    return DISCOVERY_TAXONOMY.find(category => category.id === activeDiscoveryCategoryId) || null;
}

function getDiscoverySelectionKey(categoryId, themeId = '*') {
    return `${categoryId}:${themeId}`;
}

function getSelectedDiscoveryPreferences() {
    const preferences = [];
    DISCOVERY_TAXONOMY.forEach(category => {
        if (selectedDiscoveryThemes.has(getDiscoverySelectionKey(category.id))) {
            preferences.push({ category, theme: null });
        }
        category.themes.forEach(theme => {
            if (selectedDiscoveryThemes.has(getDiscoverySelectionKey(category.id, theme.id))) {
                preferences.push({ category, theme });
            }
        });
    });
    return preferences;
}

function renderDiscoveryCategories() {
    if (!discoveryCategories) return;
    discoveryCategories.textContent = '';

    DISCOVERY_TAXONOMY.forEach(category => {
        const button = document.createElement('button');
        const isActive = category.id === activeDiscoveryCategoryId;
        const selectedCount = Array.from(selectedDiscoveryThemes)
            .filter(key => key.startsWith(`${category.id}:`)).length;
        button.type = 'button';
        button.className = `discovery-category-btn${isActive ? ' active' : ''}${selectedCount ? ' selected' : ''}`;
        button.setAttribute('role', 'tab');
        button.setAttribute('aria-selected', String(isActive));
        button.setAttribute('aria-controls', 'discoveryPopover');
        button.setAttribute('aria-expanded', String(isActive));
        const iconClass = DISCOVERY_ICON_CLASSES[category.id] || 'ph-film-strip';
        button.innerHTML = `<i class="ph ${iconClass}" aria-hidden="true"></i><span>${escapeHTML(getCategoryDisplayLabel(category))}</span>${selectedCount ? `<small>${selectedCount}</small>` : ''}`;
        button.addEventListener('click', () => selectDiscoveryCategory(category.id));
        discoveryCategories.appendChild(button);
    });
}

function renderDiscoveryThemes() {
    if (!discoveryThemes) return;
    discoveryThemes.textContent = '';
    const category = getActiveDiscoveryCategory();

    if (!category) {
        discoveryPopover?.classList.add('hidden');
        updateDeepDiscoveryControls();
        return;
    }

    discoveryPopover?.classList.remove('hidden');
    if (popoverTitle) popoverTitle.textContent = ui(`${category.label} alt türleri`, `${getCategoryDisplayLabel(category)} subgenres`);
    const query = themeSearchInput?.value.trim().toLocaleLowerCase(localeCode()) || '';
    const visibleThemes = category.themes.filter(theme =>
        !query || getThemeDisplayLabel(theme).toLocaleLowerCase(localeCode()).includes(query)
    );

    visibleThemes.forEach(theme => {
        const button = document.createElement('button');
        const isSelected = selectedDiscoveryThemes.has(getDiscoverySelectionKey(category.id, theme.id));
        button.type = 'button';
        button.className = `discovery-theme-btn${isSelected ? ' selected' : ''}`;
        button.setAttribute('aria-pressed', String(isSelected));
        button.textContent = getThemeDisplayLabel(theme);
        button.addEventListener('click', () => toggleDiscoveryTheme(category.id, theme.id));
        discoveryThemes.appendChild(button);
    });

    if (visibleThemes.length === 0) {
        const emptyState = document.createElement('p');
        emptyState.className = 'discovery-empty-state';
        emptyState.textContent = ui('Bu aramayla eşleşen alt tür bulunamadı.', 'No subgenres match this search.');
        discoveryThemes.appendChild(emptyState);
    }

    updateDeepDiscoveryControls();
}

function selectDiscoveryCategory(categoryId) {
    if (activeDiscoveryCategoryId === categoryId) {
        activeDiscoveryCategoryId = null;
    } else {
        activeDiscoveryCategoryId = categoryId;
        const hasCategorySelection = Array.from(selectedDiscoveryThemes)
            .some(key => key.startsWith(`${categoryId}:`));
        if (!hasCategorySelection) selectedDiscoveryThemes.add(getDiscoverySelectionKey(categoryId));
    }
    if (themeSearchInput) themeSearchInput.value = '';
    renderDiscoveryCategories();
    renderDiscoveryThemes();
}

function toggleDiscoveryTheme(categoryId, themeId) {
    const selectionKey = getDiscoverySelectionKey(categoryId, themeId);
    if (selectedDiscoveryThemes.has(selectionKey)) {
        selectedDiscoveryThemes.delete(selectionKey);
    } else {
        if (themeId === '*') {
            Array.from(selectedDiscoveryThemes)
                .filter(key => key.startsWith(`${categoryId}:`))
                .forEach(key => selectedDiscoveryThemes.delete(key));
        } else {
            selectedDiscoveryThemes.delete(getDiscoverySelectionKey(categoryId));
        }
        selectedDiscoveryThemes.add(selectionKey);
    }
    renderDiscoveryCategories();
    renderDiscoveryThemes();
    renderActiveFilters();
}

function updateDeepDiscoveryControls() {
    const count = selectedDiscoveryThemes.size;
    const hasAdvancedFilter = Boolean(ratingFilter?.value || runtimeFilter?.value || yearStartFilter?.value || yearEndFilter?.value);
    const hasActiveFilter = count > 0 || hasAdvancedFilter;
    if (deepSelectionCount) {
        deepSelectionCount.textContent = ui(count === 0 ? '0 seçim' : `${count} seçim`, count === 1 ? '1 selection' : `${count} selections`);
    }
    if (applyDeepDiscoveryBtn) {
        applyDeepDiscoveryBtn.disabled = !hasActiveFilter;
        applyDeepDiscoveryBtn.textContent = count > 0
            ? ui(`Filtreleri Uygula · ${count} seçim`, `Apply filters · ${count} selected`)
            : ui('Filtreleri Uygula', 'Apply filters');
    }
    if (searchSelectedFiltersBtn) {
        searchSelectedFiltersBtn.disabled = !hasActiveFilter;
        searchSelectedFiltersBtn.classList.toggle('hidden', !hasActiveFilter);
        const label = searchSelectedFiltersBtn.querySelector('span');
        if (label) label.textContent = ui('Filtrelerle Ara', 'Search Filters');
    }
    renderActiveFilters();
}

function clearDeepDiscovery() {
    activeDiscoveryCategoryId = null;
    selectedDiscoveryThemes.clear();
    if (themeSearchInput) themeSearchInput.value = '';
    if (ratingFilter) ratingFilter.value = '';
    if (runtimeFilter) runtimeFilter.value = '';
    if (yearStartFilter) yearStartFilter.value = '';
    if (yearEndFilter) yearEndFilter.value = '';
    renderDiscoveryCategories();
    renderDiscoveryThemes();
    renderActiveFilters();
}

function getFilterLabel(selectionKey) {
    const [categoryId, themeId] = selectionKey.split(':');
    const category = DISCOVERY_TAXONOMY.find(item => item.id === categoryId);
    if (!category) return null;
    if (themeId === '*') return getCategoryDisplayLabel(category);
    const theme = category.themes.find(item => item.id === themeId);
    return theme ? getThemeDisplayLabel(theme) : null;
}

function renderActiveFilters() {
    if (!activeFilters) return;
    activeFilters.textContent = '';
    const chips = [];
    const representedCategories = new Set();
    Array.from(selectedDiscoveryThemes).forEach(key => {
        const [categoryId, themeId] = key.split(':');
        const category = DISCOVERY_TAXONOMY.find(item => item.id === categoryId);
        if (!category) return;
        if (!representedCategories.has(categoryId)) {
            chips.push({ key: `group:${categoryId}`, label: getCategoryDisplayLabel(category) });
            representedCategories.add(categoryId);
        }
        if (themeId !== '*') {
            const themeLabel = getFilterLabel(key);
            if (themeLabel) chips.push({ key, label: themeLabel });
        }
    });

    if (ratingFilter?.value) chips.push({ key: 'advanced:rating', label: ui(`Puan ${ratingFilter.value}.0+`, `Rating ${ratingFilter.value}.0+`) });
    const startYear = yearStartFilter?.value;
    const endYear = yearEndFilter?.value;
    if (startYear || endYear) chips.push({ key: 'advanced:year', label: `${startYear || ui('Başlangıç', 'Start')}–${endYear || ui('Bugün', 'Today')}` });
    if (runtimeFilter?.value) chips.push({ key: 'advanced:runtime', label: ui(`${runtimeFilter.value} dk altı`, `Under ${runtimeFilter.value} min`) });

    if (chips.length === 0) {
        const empty = document.createElement('span');
        empty.className = 'active-filter-empty';
        empty.textContent = ui('Henüz filtre seçilmedi', 'No filters selected');
        activeFilters.appendChild(empty);
        return;
    }

    chips.forEach(item => {
        const chip = document.createElement('span');
        chip.className = 'active-filter-chip';
        chip.innerHTML = `<span>${escapeHTML(item.label)}</span><button type="button" aria-label="${escapeHTML(ui(`${item.label} filtresini kaldır`, `Remove ${item.label} filter`))}"><i class="ph ph-x"></i></button>`;
        chip.querySelector('button').addEventListener('click', () => {
            if (item.key === 'advanced:rating') ratingFilter.value = '';
            else if (item.key === 'advanced:year') { yearStartFilter.value = ''; yearEndFilter.value = ''; }
            else if (item.key === 'advanced:runtime') runtimeFilter.value = '';
            else if (item.key.startsWith('group:')) {
                const categoryId = item.key.split(':')[1];
                Array.from(selectedDiscoveryThemes)
                    .filter(key => key.startsWith(`${categoryId}:`))
                    .forEach(key => selectedDiscoveryThemes.delete(key));
            } else selectedDiscoveryThemes.delete(item.key);
            renderDiscoveryCategories();
            renderDiscoveryThemes();
            updateDeepDiscoveryControls();
        });
        activeFilters.appendChild(chip);
    });
}

function initializeAdvancedFilters() {
    const currentYear = new Date().getFullYear();
    [yearStartFilter, yearEndFilter].forEach(select => {
        if (!select) return;
        select.innerHTML = `<option value="">${ui('Tümü', 'Any')}</option>`;
        for (let year = currentYear; year >= 1950; year -= 1) {
            const option = document.createElement('option');
            option.value = String(year);
            option.textContent = String(year);
            select.appendChild(option);
        }
    });
    if (yearStartFilter) yearStartFilter.value = '';
    if (yearEndFilter) yearEndFilter.value = '';
}

initializeAdvancedFilters();
themeSearchInput?.addEventListener('input', renderDiscoveryThemes);
closeDiscoveryPopoverBtn?.addEventListener('click', () => {
    activeDiscoveryCategoryId = null;
    renderDiscoveryCategories();
    renderDiscoveryThemes();
});
allGenresBtn?.addEventListener('click', () => {
    activeDiscoveryCategoryId = null;
    selectedDiscoveryThemes.clear();
    renderDiscoveryCategories();
    renderDiscoveryThemes();
    updateDeepDiscoveryControls();
    fetchPopularMovies();
});
[ratingFilter, yearStartFilter, yearEndFilter, runtimeFilter].forEach(control => {
    control?.addEventListener('change', updateDeepDiscoveryControls);
});
document.addEventListener('click', event => {
    if (!activeDiscoveryCategoryId || !discoveryPopover || discoveryPopover.classList.contains('hidden')) return;
    const interactionPath = event.composedPath();
    const clickedInsideDiscovery = interactionPath.some(node =>
        node?.classList?.contains('discovery-popover') || node?.classList?.contains('discovery-category-btn')
    );
    if (clickedInsideDiscovery) return;
    activeDiscoveryCategoryId = null;
    renderDiscoveryCategories();
    renderDiscoveryThemes();
});

function openTasteProfile() {
    draftTasteProfile = new Set(tasteProfile);
    activeTasteCategoryId = getInitialTasteCategoryId();
    renderTasteProfile();
    showModal(tasteProfileModal);
}

function closeTasteProfile() {
    hideModal(tasteProfileModal);
}

function renderTasteProfile() {
    renderTasteCategories();
    renderTasteThemes();
    updateTasteProfileControls();
}

function renderTasteCategories() {
    if (!tasteCategoryTabs) return;
    tasteCategoryTabs.textContent = '';

    DISCOVERY_TAXONOMY.forEach(category => {
        const selectedCount = category.themes.filter(theme =>
            draftTasteProfile.has(`${category.id}:${theme.id}`)
        ).length;
        const button = document.createElement('button');
        const isActive = category.id === activeTasteCategoryId;
        button.type = 'button';
        button.className = `taste-category-btn${isActive ? ' active' : ''}`;
        button.setAttribute('role', 'tab');
        button.setAttribute('aria-selected', String(isActive));
        button.textContent = `${getCategoryDisplayLabel(category)}${selectedCount ? ` · ${selectedCount}` : ''}`;
        button.addEventListener('click', () => {
            activeTasteCategoryId = category.id;
            renderTasteProfile();
        });
        tasteCategoryTabs.appendChild(button);
    });
}

function renderTasteThemes() {
    if (!tasteThemeGrid) return;
    tasteThemeGrid.textContent = '';
    const category = DISCOVERY_TAXONOMY.find(item => item.id === activeTasteCategoryId);
    if (!category) return;

    category.themes.forEach(theme => {
        const preferenceKey = `${category.id}:${theme.id}`;
        const isSelected = draftTasteProfile.has(preferenceKey);
        const button = document.createElement('button');
        button.type = 'button';
        button.className = `taste-theme-btn${isSelected ? ' selected' : ''}`;
        button.setAttribute('aria-pressed', String(isSelected));
        button.textContent = getThemeDisplayLabel(theme);
        button.addEventListener('click', () => toggleTastePreference(preferenceKey));
        tasteThemeGrid.appendChild(button);
    });
}

function toggleTastePreference(preferenceKey) {
    if (draftTasteProfile.has(preferenceKey)) {
        draftTasteProfile.delete(preferenceKey);
    } else if (draftTasteProfile.size >= MAX_TASTE_SELECTIONS) {
        showNotification(ui(`En fazla ${MAX_TASTE_SELECTIONS} tema seçebilirsiniz.`, `You can select up to ${MAX_TASTE_SELECTIONS} themes.`), 'error');
        return;
    } else {
        draftTasteProfile.add(preferenceKey);
    }
    renderTasteProfile();
}

function updateTasteProfileControls() {
    const count = draftTasteProfile.size;
    if (tasteProfileCount) tasteProfileCount.textContent = ui(`${count} / ${MAX_TASTE_SELECTIONS} tema`, `${count} / ${MAX_TASTE_SELECTIONS} themes`);
    if (saveTasteProfileBtn) {
        saveTasteProfileBtn.disabled = count < MIN_TASTE_SELECTIONS;
        saveTasteProfileBtn.textContent = count < MIN_TASTE_SELECTIONS
            ? ui(`${MIN_TASTE_SELECTIONS - count} Tema Daha Seç`, `Choose ${MIN_TASTE_SELECTIONS - count} More`)
            : ui('Profili Kaydet ve Öner', 'Save Profile & Recommend');
    }
}

function updatePersonalizedBanner() {
    const preferences = tasteProfile.map(getTastePreference).filter(Boolean);
    if (preferences.length < MIN_TASTE_SELECTIONS) {
        personalizedBannerTitle.textContent = ui('Sana özel film akışı oluştur', 'Create your personalized movie feed');
        personalizedBannerText.textContent = ui('En az 3 alt tür seç; öneriler zevkine göre sıralansın.', 'Choose at least 3 subgenres to rank recommendations around your taste.');
        personalizedCtaBtn.textContent = ui('Zevkimi Belirle', 'Set My Taste');
        tasteProfileBtn.textContent = ui('Zevk Profilim', 'Taste Profile');
        return;
    }

    const summary = preferences.slice(0, 3).map(item => getThemeDisplayLabel(item.theme)).join(' · ');
    personalizedBannerTitle.textContent = ui(`${preferences.length} tercihe göre hazır`, `Ready with ${preferences.length} preferences`);
    personalizedBannerText.textContent = summary + (preferences.length > 3 ? ui(' ve daha fazlası', ' and more') : '');
    personalizedCtaBtn.textContent = ui('Sana Özel Filmleri Getir', 'Show My Recommendations');
    tasteProfileBtn.textContent = ui(`Zevk Profilim · ${preferences.length}`, `Taste Profile · ${preferences.length}`);
}

function saveTasteProfile() {
    if (draftTasteProfile.size < MIN_TASTE_SELECTIONS) return;
    tasteProfile = Array.from(draftTasteProfile);
    if (currentUser) {
        currentUser.tasteProfile = [...tasteProfile];
        persistCurrentUserData();
    } else {
        localStorage.setItem(TASTE_PROFILE_KEY, JSON.stringify(tasteProfile));
    }
    closeTasteProfile();
    updatePersonalizedBanner();
    showNotification(ui('Zevk profilin kaydedildi!', 'Your taste profile was saved!'));
    fetchPersonalizedMovies();
}

function resetTasteProfile() {
    tasteProfile = [];
    draftTasteProfile.clear();
    if (currentUser) {
        currentUser.tasteProfile = [];
        persistCurrentUserData();
    } else {
        localStorage.removeItem(TASTE_PROFILE_KEY);
    }
    renderTasteProfile();
    updatePersonalizedBanner();
    showNotification(ui('Zevk profili sıfırlandı.', 'Taste profile reset.'));
}

async function fetchBehavioralRecommendationGroups(signals) {
    const seeds = signals.seedMovies.slice(0, 3);
    return Promise.all(seeds.map(async seed => {
        try {
            const data = await tmdbGet(`/movie/${seed.movie.id}/recommendations`, {}, { ttl: 6 * HOUR });
            return { seed, movies: (data.results || []).slice(0, 20) };
        } catch (error) {
            console.warn(`Behavioral recommendations failed (${seed.movie.id}):`, error);
            return { seed, movies: [] };
        }
    }));
}

async function fetchPersonalizedMovies() {
    const preferences = tasteProfile.map(getTastePreference).filter(Boolean);
    if (preferences.length < MIN_TASTE_SELECTIONS) {
        openTasteProfile();
        return;
    }
    if (!API_KEY.trim()) {
        showError('Kişisel öneriler için config.local.js dosyasına TMDb API anahtarınızı ekleyin.');
        return;
    }

    closeMovieDetails();
    showLoading(true);
    showError(null);
    sectionTitle.textContent = ui('ZEVK PROFİLİNE ÖZEL FİLMLER', 'MOVIES FOR YOUR TASTE');
    sectionTitle.classList.remove('hidden');

    try {
        // One failing theme must not take down the whole feed: it is skipped
        // and only an all-failed result is reported as an error.
        const fetchPreferenceGroup = async ({ category, theme }, hiddenGemSearch = false) => {
            try {
                const keywordId = await resolveKeywordId(theme.keyword);
                if (!keywordId) return { category, theme, movies: [] };

                const sortBy = hiddenGemSearch ? 'vote_average.desc' : 'popularity.desc';
                const pages = hiddenGemSearch ? [1, 2] : [1];
                const pageResults = await Promise.all(pages.map(async page => {
                    const data = await tmdbGet('/discover/movie', {
                        sort_by: sortBy,
                        include_adult: 'false',
                        'vote_count.gte': 30,
                        with_genres: category.genreId,
                        with_keywords: keywordId,
                        page
                    });
                    return data.results || [];
                }));
                return { category, theme, movies: pageResults.flat() };
            } catch (error) {
                console.warn(`Taste group failed (${category.id}:${theme.id}):`, error);
                return { category, theme, movies: [], failed: true };
            }
        };

        const [resultGroups, hiddenResultGroups] = await Promise.all([
            Promise.all(preferences.map(preference => fetchPreferenceGroup(preference))),
            Promise.all(preferences.slice(0, 6).map(preference => fetchPreferenceGroup(preference, true)))
        ]);
        if (resultGroups.every(group => group.failed)) throw new Error('Every taste group request failed');

        const signals = buildUserSignals(currentUser);
        const behavioralGroups = await fetchBehavioralRecommendationGroups(signals);
        const movieMap = new Map();
        const hiddenMovieMap = new Map();
        const mergeMovie = (targetMap, movie, reason, field) => {
            const existing = targetMap.get(movie.id) || {
                ...movie,
                recommendationReasons: [],
                recommendationMatchCount: 0,
                behaviorMatchCount: 0
            };
            if (reason && !existing.recommendationReasons.includes(reason)) {
                existing.recommendationReasons.push(reason);
                existing[field] = (existing[field] || 0) + 1;
            }
            targetMap.set(movie.id, existing);
        };

        resultGroups.forEach(({ category, theme, movies }) => {
            movies.forEach(movie => {
                const reason = getThemeDisplayLabel(theme);
                mergeMovie(movieMap, movie, reason, 'recommendationMatchCount');
            });
        });

        hiddenResultGroups.forEach(({ theme, movies }) => {
            movies.forEach(movie => {
                mergeMovie(hiddenMovieMap, movie, getThemeDisplayLabel(theme), 'recommendationMatchCount');
            });
        });

        behavioralGroups.forEach(({ seed, movies }) => {
            const seedTitle = seed.movie.title || seed.movie.original_title || ui('beğendiğin film', 'a movie you liked');
            const reason = ui(`${seedTitle} benzeri`, `Similar to ${seedTitle}`);
            movies.forEach(movie => {
                mergeMovie(movieMap, movie, reason, 'behaviorMatchCount');
                mergeMovie(hiddenMovieMap, movie, reason, 'behaviorMatchCount');
            });
        });

        const personalizedMovies = rankHybridRecommendations(
            Array.from(movieMap.values()),
            { signals },
            20
        );
        let hiddenGemMovies = rankHiddenGemRecommendations(
            [...hiddenMovieMap.values(), ...movieMap.values()],
            {
                signals,
                excludedIds: new Set(personalizedMovies.map(movie => movie.id))
            },
            24
        );

        if (hiddenGemMovies.length < 10) {
            const uniqueCategories = [...new Map(
                preferences.map(({ category }) => [category.id, category])
            ).values()].slice(0, 3);
            const fallbackGroups = await Promise.all(uniqueCategories.map(async category => {
                try {
                    const pages = await Promise.all([2, 3].map(page => tmdbGet('/discover/movie', {
                        sort_by: 'vote_average.desc',
                        include_adult: 'false',
                        'vote_count.gte': 30,
                        with_genres: category.genreId,
                        page
                    })));
                    return { category, movies: pages.flatMap(page => page.results || []) };
                } catch (error) {
                    console.warn(`Hidden gem fallback failed (${category.id}):`, error);
                    return { category, movies: [] };
                }
            }));
            fallbackGroups.forEach(({ category, movies }) => {
                const reason = ui(`${category.label} keşfi`, `${getCategoryDisplayLabel(category)} discovery`);
                movies.forEach(movie => mergeMovie(hiddenMovieMap, movie, reason, 'recommendationMatchCount'));
            });
            hiddenGemMovies = rankHiddenGemRecommendations(
                [...hiddenMovieMap.values(), ...movieMap.values()],
                {
                    signals,
                    excludedIds: new Set(personalizedMovies.map(movie => movie.id))
                },
                24
            );
        }
        if (personalizedMovies.length === 0) {
            showError('Zevk profiline uygun film bulunamadı. Profiline farklı temalar eklemeyi dene.');
            return;
        }
        // Show the main picks now; hidden gems need extra checks and fill in below.
        displayMovies(personalizedMovies);
        const personalizedResultsVersion = resultsVersion;
        showLoading(false);
        const strictHiddenGems = await refineStrictHiddenGems(hiddenGemMovies, 10);
        // Skip them if the user has moved on to other results meanwhile.
        if (resultsVersion !== personalizedResultsVersion || strictHiddenGems.length === 0) return;
        displayMovies(strictHiddenGems, hiddenGemsGrid);
        restoreHiddenGemsVisibility();
    } catch (err) {
        console.error(err);
        showError('Kişisel öneriler hazırlanamadı. Bağlantını ve API anahtarını kontrol et.');
    } finally {
        showLoading(false);
    }
}

if (tasteProfileBtn) tasteProfileBtn.addEventListener('click', openTasteProfile);
if (closeTasteProfileModal) closeTasteProfileModal.addEventListener('click', closeTasteProfile);
if (saveTasteProfileBtn) saveTasteProfileBtn.addEventListener('click', saveTasteProfile);
if (resetTasteProfileBtn) resetTasteProfileBtn.addEventListener('click', resetTasteProfile);
if (personalizedCtaBtn) personalizedCtaBtn.addEventListener('click', fetchPersonalizedMovies);
if (tasteProfileModal) {
    tasteProfileModal.addEventListener('click', event => {
        if (event.target === tasteProfileModal) closeTasteProfile();
    });
}
updatePersonalizedBanner();

async function resolveKeywordId(keyword) {
    if (keywordIdCache.has(keyword)) return keywordIdCache.get(keyword);

    // Keyword ids practically never change: keep them for 30 days on this device.
    const data = await tmdbGet('/search/keyword', { query: keyword, page: 1 }, { ttl: 30 * DAY, persist: true, language: false });
    const normalizedKeyword = keyword.toLocaleLowerCase('en-US');
    const exactMatch = (data.results || []).find(result =>
        result.name?.toLocaleLowerCase('en-US') === normalizedKeyword
    );
    const keywordId = exactMatch?.id || data.results?.[0]?.id || null;
    keywordIdCache.set(keyword, keywordId);
    return keywordId;
}

function appendYearFilter(url) {
    const startYear = yearStartFilter?.value;
    const endYear = yearEndFilter?.value;
    if (startYear) url += `&primary_release_date.gte=${startYear}-01-01`;
    if (endYear) url += `&primary_release_date.lte=${endYear}-12-31`;
    if (startYear || endYear) return url;

    const year = yearFilter.value;
    if (!year) return url;

    if (year.includes('-')) {
        const [start, end] = year.split('-');
        return `${url}&primary_release_date.gte=${start}-01-01&primary_release_date.lte=${end}-12-31`;
    }
    if (year === 'old') return `${url}&primary_release_date.lte=1970-12-31`;
    return `${url}&primary_release_year=${year}`;
}

async function applyDeepDiscovery() {
    const activeCategory = getActiveDiscoveryCategory();
    const selectedPreferences = getSelectedDiscoveryPreferences();
    const hasAdvancedFilter = Boolean(ratingFilter?.value || runtimeFilter?.value || yearStartFilter?.value || yearEndFilter?.value);
    if (!activeCategory && selectedPreferences.length === 0 && !hasAdvancedFilter) return;
    if (!API_KEY.trim()) {
        showError('Detaylı keşif için config.local.js dosyasına TMDb API anahtarınızı ekleyin.');
        return;
    }

    showLoading(true);
    showError(null);

    try {
        const effectivePreferences = selectedPreferences.length > 0
            ? selectedPreferences
            : (activeCategory ? [{ category: activeCategory, theme: null }] : []);
        const categoryGroups = new Map();
        effectivePreferences.forEach(({ category, theme }) => {
            if (!categoryGroups.has(category.id)) {
                categoryGroups.set(category.id, { category, themes: [] });
            }
            if (theme) categoryGroups.get(category.id).themes.push(theme);
        });

        const resolvedGroups = await Promise.all(Array.from(categoryGroups.values()).map(async group => ({
            ...group,
            keywordIds: (await Promise.all(
                group.themes.map(theme => resolveKeywordId(theme.keyword))
            )).filter(Boolean)
        })));

        const genreExpression = resolvedGroups.map(group => group.category.genreId).join(',');
        const keywordExpression = resolvedGroups
            .filter(group => group.keywordIds.length > 0)
            .map(group => group.keywordIds.join('|'))
            .join(',');

        let url = `${BASE_URL}/discover/movie?api_key=${API_KEY}&language=${tmdbLanguage()}&sort_by=popularity.desc&include_adult=false&vote_count.gte=30`;
        if (genreExpression) url += `&with_genres=${genreExpression}`;
        if (keywordExpression) url += `&with_keywords=${keywordExpression}`;
        if (ratingFilter.value) url += `&vote_average.gte=${ratingFilter.value}`;
        if (runtimeFilter?.value) url += `&with_runtime.lte=${runtimeFilter.value}`;
        url = appendYearFilter(url);

        const data = await tmdbFetchJson(url);

        const selectionLabels = effectivePreferences.map(({ category, theme }) => theme ? getThemeDisplayLabel(theme) : getCategoryDisplayLabel(category));
        sectionTitle.textContent = selectionLabels.length > 0
            ? `${selectionLabels.join(' + ')} · ${data.total_results || data.results?.length || 0} ${ui('FİLM', 'MOVIES')}`
            : `${ui('FİLTRELENMİŞ', 'FILTERED')} · ${data.total_results || data.results?.length || 0} ${ui('FİLM', 'MOVIES')}`;
        sectionTitle.classList.remove('hidden');

        if (data.results?.length) {
            const selectionReason = selectionLabels.length
                ? ui(`Seçimin: ${selectionLabels.join(' + ')}`, `Your picks: ${selectionLabels.join(' + ')}`)
                : ui('Gelişmiş filtrelerine göre', 'Based on your advanced filters');
            displayMovies(data.results.map(movie => ({
                ...movie,
                recommendationReasons: [selectionReason],
                recommendationMatchCount: resolvedGroups.length
            })));
        } else {
            showError(ui('Bu kategori birleşiminde film bulunamadı. Bir koşulu kaldırarak tekrar deneyin.', 'No movies matched this combination. Remove one condition and try again.'));
        }
        activeDiscoveryCategoryId = null;
        renderDiscoveryCategories();
        renderDiscoveryThemes();
        document.getElementById('results')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } catch (err) {
        console.error(err);
        showError(ui('Detaylı keşif sonuçları alınamadı. API anahtarını ve bağlantınızı kontrol edin.', 'Discovery results could not be loaded. Check your API key and connection.'));
    } finally {
        showLoading(false);
    }
}

if (applyDeepDiscoveryBtn) applyDeepDiscoveryBtn.addEventListener('click', applyDeepDiscovery);
if (searchSelectedFiltersBtn) searchSelectedFiltersBtn.addEventListener('click', applyDeepDiscovery);
if (clearDeepDiscoveryBtn) clearDeepDiscoveryBtn.addEventListener('click', clearDeepDiscovery);
renderDiscoveryCategories();
renderDiscoveryThemes();

async function applyFilters() {
    const genre = genreFilter.value;
    const year = yearFilter.value;
    const minRating = ratingFilter.value;
    
    showLoading(true);
    showError(null);
    sectionTitle.innerHTML = ui('<span class="highlight">Filtrelenmiş</span> Sonuçlar', '<span class="highlight">Filtered</span> Results');
    sectionTitle.classList.remove('hidden');
    
    try {
        let url = `${BASE_URL}/discover/movie?api_key=${API_KEY}&language=${tmdbLanguage()}&sort_by=popularity.desc`;
        
        if (genre) url += `&with_genres=${genre}`;
        if (minRating) url += `&vote_average.gte=${minRating}`;
        
        if (year) {
            if (year.includes('-')) {
                const [start, end] = year.split('-');
                url += `&primary_release_date.gte=${start}-01-01&primary_release_date.lte=${end}-12-31`;
            } else if (year === 'old') {
                url += `&primary_release_date.lte=1970-12-31`;
            } else {
                url += `&primary_release_year=${year}`;
            }
        }
        
        const res = await fetch(url);
        const data = await res.json();
        
        if (data.results && data.results.length > 0) {
            displayMovies(data.results);
        } else {
            showError('Filtrelere uygun film bulunamadı.');
        }
    } catch (err) {
        console.error(err);
        showError('Filtreleme sırasında bir hata oluştu.');
    } finally {
        showLoading(false);
    }
}

function clearFilters() {
    genreFilter.value = '';
    yearFilter.value = '';
    ratingFilter.value = '';
    clearDeepDiscovery();
    fetchPopularMovies();
}

// Algorithm Toggle Event Listener
const algorithmToggle = document.getElementById('algorithmToggle');
const algorithmLabel = document.getElementById('algorithmLabel');

if (algorithmToggle && algorithmLabel) {
    algorithmToggle.addEventListener('change', (e) => {
        useContentBasedAlgorithm = e.target.checked;
        algorithmLabel.textContent = useContentBasedAlgorithm
            ? ui('İçerik Bazlı Algoritma', 'Content-based Algorithm')
            : ui('TMDb Önerileri', 'TMDb Recommendations');
        
        // If search already performed, refresh results
        if (searchInput.value.trim() && movieGrid.innerHTML !== '') {
            handleSearch();
        }
    });
}

// Random Movie Button
const randomMovieBtn = document.getElementById('randomMovieBtn');
if (randomMovieBtn) {
    randomMovieBtn.addEventListener('click', async () => {
        showLoading(true);
        try {
            // Get random popular movie
            const randomPage = Math.floor(Math.random() * 50) + 1;
            const data = await tmdbGet('/movie/popular', { page: randomPage });

            if (data.results && data.results.length > 0) {
                const randomMovie = data.results[Math.floor(Math.random() * data.results.length)];
                showMovieDetails(randomMovie.id);
            }
        } catch (err) {
            console.error(err);
            showError('Rastgele film seçilirken hata oluştu.');
        } finally {
            showLoading(false);
        }
    });
}

// Share Buttons
const shareTwitter = document.getElementById('shareTwitter');
const shareWhatsApp = document.getElementById('shareWhatsApp');
const copyLink = document.getElementById('copyLink');

function initShareButtons(movie) {
    const movieUrl = buildMovieUrl(movie.id);
    const shareText = ui(`${movie.title} filmine bakmalısın! CineCompass'ta keşfettim.`, `You should watch ${movie.title}! I discovered it on CineCompass.`);
    if (shareTwitter) {
        shareTwitter.onclick = () => {
            const url = `https://twitter.com/intent/tweet?text=${encodeURIComponent(shareText)}&url=${encodeURIComponent(movieUrl)}`;
            window.open(url, '_blank', 'noopener');
        };
    }

    if (shareWhatsApp) {
        shareWhatsApp.onclick = () => {
            const url = `https://wa.me/?text=${encodeURIComponent(`${shareText} ${movieUrl}`)}`;
            window.open(url, '_blank', 'noopener');
        };
    }

    if (copyLink) {
        copyLink.onclick = async () => {
            try {
                await navigator.clipboard.writeText(movieUrl);
                showNotification(ui('Link kopyalandı!', 'Link copied!'));
            } catch (error) {
                console.warn('Link could not be copied:', error);
                showNotification(ui('Link kopyalanamadı.', 'The link could not be copied.'), 'error');
            }
        };
    }
}

// PWA Service Worker
if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
        navigator.serviceWorker.register('sw.js').catch((err) => {
            console.log('Service Worker registration failed:', err);
        });
    });
}

// Mood Filters
const moodFilters = document.getElementById('moodFilters');
if (moodFilters) {
    const moodBtns = moodFilters.querySelectorAll('.mood-btn');
    moodBtns.forEach(btn => {
        btn.addEventListener('click', async () => {
            moodBtns.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            
            const genres = btn.dataset.genres;
            const mood = btn.textContent.trim();
            
            showLoading(true);
            sectionTitle.innerHTML = ui(
                `<span class="highlight">${mood}</span> Filmleri`,
                `<span class="highlight">${mood}</span> Movies`
            );
            
            try {
                const url = `${BASE_URL}/discover/movie?api_key=${API_KEY}&language=${tmdbLanguage()}&with_genres=${genres}&sort_by=popularity.desc`;
                const res = await fetch(url);
                const data = await res.json();
                displayMovies(data.results || []);
            } catch (err) {
                showError('Filmler yüklenirken hata oluştu.');
            } finally {
                showLoading(false);
            }
        });
    });
}

// Comments System
const COMMENTS_KEY = 'filmOneri_comments';

function loadComments(movieId) {
    const allComments = JSON.parse(localStorage.getItem(COMMENTS_KEY) || '{}');
    return allComments[movieId] || [];
}

function saveCommentLocally(movieId, comment) {
    const allComments = JSON.parse(localStorage.getItem(COMMENTS_KEY) || '{}');
    if (!allComments[movieId]) allComments[movieId] = [];
    allComments[movieId].push(comment);
    localStorage.setItem(COMMENTS_KEY, JSON.stringify(allComments));
}

async function saveComment(movieId, comment) {
    if (isAppwriteDatabaseConfigured()) {
        return createMovieComment({
            movieId,
            author: comment.author,
            text: comment.text,
            userId: currentUser.id
        });
    }
    saveCommentLocally(movieId, comment);
}

async function displayComments(movieId) {
    const commentsList = document.getElementById('commentsList');
    if (!commentsList) return;
    commentsList.innerHTML = `<p class="comments-status">${ui('Yorumlar yükleniyor...', 'Loading comments...')}</p>`;
    let comments;
    try {
        comments = isAppwriteDatabaseConfigured() ? await listMovieComments(movieId) : loadComments(movieId);
    } catch (error) {
        console.warn('Appwrite comments could not be loaded; local comments are shown:', error);
        comments = loadComments(movieId);
    }
    if (!comments.length) {
        commentsList.innerHTML = `<p class="comments-status">${ui('Henüz yorum yok. İlk yorumu sen yaz!', 'No comments yet. Be the first!')}</p>`;
        return;
    }
    commentsList.innerHTML = comments.map(c => `
            <div class="comment">
                <div class="comment-author">${escapeHTML(c.author)}</div>
                <div class="comment-text">${escapeHTML(c.text)}</div>
                <div class="comment-date">${new Date(c.$createdAt || c.date).toLocaleDateString(localeCode())}</div>
            </div>
        `).join('');
}

function updateResultsNavigation(view) {
    activeResultsView = view;
    watchlistLink?.classList.toggle('active', view === 'watchlist');
    watchlistLink?.setAttribute('aria-pressed', String(view === 'watchlist'));
    primaryNavLinks.forEach(link => {
        link.classList.toggle('active', view === 'home' && link.getAttribute('href') === '#home');
    });
}

function updateViewQuery(view, { replace = false } = {}) {
    const url = new URL(window.location.href);
    url.searchParams.delete('movie');
    url.hash = ''; // a section anchor such as #discovery no longer applies
    if (view === 'watchlist') url.searchParams.set('view', 'watchlist');
    else url.searchParams.delete('view');
    const method = replace ? 'replaceState' : 'pushState';
    window.history[method]({ view }, document.title, `${url.pathname}${url.search}${url.hash}`);
}

async function showHomeView({ updateHistory = true, scroll = true } = {}) {
    closeMovieDetails();
    updateResultsNavigation('home');
    if (updateHistory) updateViewQuery('home');

    if (homepageMovies.length) {
        showError(null);
        sectionTitle.textContent = ui('BU HAFTA POPÜLER', 'POPULAR THIS WEEK');
        renderHomeFeed();
    } else {
        await fetchPopularMovies();
    }

    if (scroll) document.getElementById('home')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function showWatchlistView({ updateHistory = true, scroll = true } = {}) {
    if (!currentUser) {
        showNotification('Önce giriş yapmalısınız!', 'error');
        showModal(loginModal);
        return false;
    }

    closeMovieDetails();
    updateResultsNavigation('watchlist');
    if (updateHistory) updateViewQuery('watchlist');
    sectionTitle.innerHTML = ui('<span class="highlight">İzleme</span> Listem', '<span class="highlight">My</span> Watchlist');
    displayMovies(currentUser.watchlist);
    if (scroll) document.getElementById('results')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    return true;
}

homeLinks.forEach(link => {
    link.addEventListener('click', (event) => {
        event.preventDefault();
        showHomeView();
    });
});

// On the details page the discovery section is hidden, so "Discover" first
// leaves the details and then scrolls to it.
discoverLinks.forEach(link => {
    link.addEventListener('click', event => {
        if (!document.body.classList.contains('details-mode')) return;
        event.preventDefault();
        returnToResults({ scrollTarget: document.getElementById('discovery') });
    });
});

// Watchlist & History Links
if (watchlistLink) {
    watchlistLink.addEventListener('click', (e) => {
        e.preventDefault();
        if (activeResultsView === 'watchlist') showHomeView();
        else showWatchlistView();
    });
}

function showHistoryView() {
    if (!currentUser) {
        showNotification(ui('Önce giriş yapmalısınız!', 'Please sign in first!'), 'error');
        showModal(loginModal);
        return;
    }
    if (document.body.classList.contains('details-mode')) closeMovieDetails();
    updateResultsNavigation('history');
    updateViewQuery('home', { replace: true });
    showError(null);
    sectionTitle.innerHTML = ui('<span class="highlight">İzleme</span> Geçmişim', '<span class="highlight">My</span> History');
    sectionTitle.classList.remove('hidden');
    displayMovies(currentUser.history);
    if (!currentUser.history.length) {
        const empty = document.createElement('p');
        empty.className = 'comments-status';
        empty.textContent = ui('Henüz detayını açtığın bir film yok.', 'You have not opened any movie details yet.');
        movieGrid.appendChild(empty);
    }
    document.getElementById('results')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function showRatingsView() {
    if (!currentUser) {
        showNotification(ui('Önce giriş yapmalısınız!', 'Please sign in first!'), 'error');
        showModal(loginModal);
        return;
    }
    if (document.body.classList.contains('details-mode')) closeMovieDetails();
    updateResultsNavigation('ratings');
    updateViewQuery('home', { replace: true });
    showError(null);
    sectionTitle.innerHTML = ui('<span class="highlight">Puanladığım</span> Filmler', '<span class="highlight">My</span> Ratings');
    sectionTitle.classList.remove('hidden');
    const ratedMovies = Object.values(currentUser.ratings)
        .filter(entry => entry?.movie?.id)
        .sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')))
        .map(entry => ({ ...entry.movie, userRating: entry.rating }));
    displayMovies(ratedMovies);
    if (!ratedMovies.length) {
        const empty = document.createElement('p');
        empty.className = 'comments-status';
        empty.textContent = ui('Henüz puan verdiğin bir film yok. Film detayındaki yıldızlarla puan verebilirsin.', 'You have not rated any movies yet. Use the stars on a movie page.');
        movieGrid.appendChild(empty);
    }
    document.getElementById('results')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

// One place for the actions shared by the account menu and the mobile menu.
function runAccountAction(action) {
    if (action === 'watchlist') showWatchlistView();
    else if (action === 'ratings') showRatingsView();
    else if (action === 'lists') openCustomLists();
    else if (action === 'history') showHistoryView();
    else if (action === 'taste') openTasteProfile();
    else if (action === 'language') toggleLanguage();
}

userDropdown.addEventListener('click', event => {
    const item = event.target.closest('[data-account-action]');
    if (!item) return;
    userDropdown.classList.add('hidden');
    loginBtn.setAttribute('aria-expanded', 'false');
    runAccountAction(item.dataset.accountAction);
});

// --- Header popups ---------------------------------------------------------
// Whenever the account menu, the mobile menu or the search suggestions open or
// close, the hero (which clips its content) is told to let them overflow.
const cinemaHero = document.querySelector('.cinema-hero');
const headerPopups = [userDropdown, mobileMenuPanel, searchSuggestions].filter(Boolean);
function syncHeaderPopupOverflow() {
    const anyOpen = headerPopups.some(popup => !popup.classList.contains('hidden'));
    cinemaHero?.classList.toggle('header-popup-open', anyOpen);
}
if ('MutationObserver' in window) {
    const popupObserver = new MutationObserver(syncHeaderPopupOverflow);
    headerPopups.forEach(popup => popupObserver.observe(popup, { attributes: true, attributeFilter: ['class'] }));
}

// --- Mobile menu ---------------------------------------------------------
function setMobileMenuOpen(open) {
    if (!mobileMenuPanel || !mobileMenuBtn) return;
    mobileMenuPanel.classList.toggle('hidden', !open);
    mobileMenuBtn.setAttribute('aria-expanded', String(open));
    mobileMenuBtn.setAttribute('aria-label', open ? ui('Menüyü kapat', 'Close menu') : ui('Menüyü aç', 'Open menu'));
    mobileMenuBtn.querySelector('i')?.classList.replace(open ? 'ph-list' : 'ph-x', open ? 'ph-x' : 'ph-list');
}

mobileMenuBtn?.addEventListener('click', () => setMobileMenuOpen(mobileMenuPanel.classList.contains('hidden')));
mobileMenuPanel?.addEventListener('click', event => {
    const item = event.target.closest('a, button');
    if (!item) return;
    // Links (Home, Discover) are handled by their own listeners; every item closes the menu.
    setMobileMenuOpen(false);
    if (item.dataset.menuAction) runAccountAction(item.dataset.menuAction);
});
mobileLoginBtn?.addEventListener('click', () => showModal(loginModal));
mobileLogoutBtn?.addEventListener('click', () => handleLogout());
document.addEventListener('click', event => {
    if (!mobileMenuPanel || mobileMenuPanel.classList.contains('hidden')) return;
    if (event.target.closest('#mobileMenu')) return;
    setMobileMenuOpen(false);
});
document.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || !mobileMenuPanel || mobileMenuPanel.classList.contains('hidden')) return;
    setMobileMenuOpen(false);
    mobileMenuBtn.focus();
});

let debounceTimer;
searchInput.addEventListener('input', (e) => {
    const query = e.target.value.trim();
    clearTimeout(debounceTimer);

    if (query.length < 2) {
        suggestionRequestId++;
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
    // Opened inside the app: step back in history so the URL and the back
    // button stay in sync (popstate restores the results). Opened from a
    // shared link: there is nothing to go back to, so show the results here.
    if (window.history.state?.cinecompassDetail) window.history.back();
    else returnToResults();
});

// Initialization
document.addEventListener('DOMContentLoaded', async () => {
    const sharedMovieId = getMovieIdFromUrl();
    const wantsWatchlist = new URLSearchParams(window.location.search).get('view') === 'watchlist';

    // The home feed does not depend on the account, so it loads while the
    // Appwrite session is still being checked instead of after it.
    if (!sharedMovieId && !wantsWatchlist) {
        updateViewQuery('home', { replace: true });
        fetchPopularMovies();
    }

    await initUserSystem();

    if (sharedMovieId) {
        // Details show the user's watchlist and rating, so they wait for the session.
        showMovieDetails(sharedMovieId, { updateHistory: false });
    } else if (wantsWatchlist) {
        const opened = showWatchlistView({ updateHistory: false, scroll: false });
        if (!opened) {
            updateViewQuery('home', { replace: true });
            fetchPopularMovies();
        }
    }
});

window.addEventListener('popstate', () => {
    const movieId = getMovieIdFromUrl();
    if (movieId) {
        showMovieDetails(movieId, { updateHistory: false });
        return;
    }
    if (document.body.classList.contains('details-mode')) {
        returnToResults();
        return;
    }
    const view = new URLSearchParams(window.location.search).get('view');
    if (view === 'watchlist') showWatchlistView({ updateHistory: false });
    else showHomeView({ updateHistory: false });
});

async function updateFeaturedHero(movie) {
    if (!movie) return;
    currentFeaturedMovie = movie;
    currentFeaturedTrailerKey = null;
    if (heroBackdrop && movie.backdrop_path) {
        heroBackdrop.style.backgroundImage = `url("${BACKDROP_BASE_URL}${movie.backdrop_path}")`;
    }
    if (featuredTitle) featuredTitle.textContent = movie.title || movie.name || ui('Öne Çıkan Film', 'Featured Movie');
    if (featuredYear) featuredYear.textContent = movie.release_date?.slice(0, 4) || '—';
    if (featuredRuntime) featuredRuntime.textContent = ui('Film', 'Movie');
    if (featuredGenres) featuredGenres.textContent = ui('Sana Özel', 'For You');
    if (featuredOverview) featuredOverview.textContent = movie.overview || ui('Bu haftanın öne çıkan filmini keşfet.', 'Discover this week’s featured movie.');
    if (featuredTmdbRating) featuredTmdbRating.textContent = movie.vote_average ? movie.vote_average.toFixed(1) : '—';
    if (featuredImdbRating) featuredImdbRating.textContent = '—';

    try {
        const details = await tmdbGet(`/movie/${movie.id}`, { append_to_response: 'videos,external_ids' }, { ttl: 6 * HOUR });
        currentFeaturedMovie = { ...movie, ...details };
        if (featuredRuntime) featuredRuntime.textContent = details.runtime ? ui(`${details.runtime} dk`, `${details.runtime} min`) : ui('Film', 'Movie');
        if (featuredGenres) featuredGenres.textContent = details.genres?.slice(0, 3).map(genre => genre.name).join(', ') || ui('Sana Özel', 'For You');
        if (featuredOverview) featuredOverview.textContent = details.overview || movie.overview || ui('Bu haftanın öne çıkan filmini keşfet.', 'Discover this week’s featured movie.');
        currentFeaturedTrailerKey = details.videos?.results?.find(video => video.site === 'YouTube' && video.type === 'Trailer')?.key
            || details.videos?.results?.find(video => video.site === 'YouTube')?.key
            || null;

        const imdbId = details.external_ids?.imdb_id || details.imdb_id;
        if (imdbId && OMDB_API_KEY) {
            const omdb = await fetchOmdb(imdbId);
            if (featuredImdbRating) featuredImdbRating.textContent = omdb.Response === 'True' && omdb.imdbRating !== 'N/A' ? omdb.imdbRating : '—';
        }
    } catch (err) {
        console.warn('Öne çıkan film ayrıntıları alınamadı:', err);
    }
}

featuredDetailBtn?.addEventListener('click', () => {
    if (!currentFeaturedMovie?.id) return;
    showMovieDetails(currentFeaturedMovie.id);
    document.getElementById('movie-details')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
});

featuredTrailerBtn?.addEventListener('click', async () => {
    if (!currentFeaturedMovie?.id) return;
    await showMovieDetails(currentFeaturedMovie.id);
    trailerContainer?.scrollIntoView({ behavior: 'smooth', block: 'center' });
});

featuredWatchlistBtn?.addEventListener('click', () => {
    if (!currentFeaturedMovie) return;
    if (!currentUser) {
        showNotification('İzleme listesi için giriş yapmalısınız.', 'error');
        showModal(loginModal);
        return;
    }
    if (isInWatchlist(currentFeaturedMovie.id)) {
        removeFromWatchlist(currentFeaturedMovie.id);
        featuredWatchlistBtn.innerHTML = `<i class="ph ph-bookmark-simple"></i> ${ui('İZLEME LİSTEME EKLE', 'ADD TO WATCHLIST')}`;
    } else {
        addToWatchlist(currentFeaturedMovie);
        featuredWatchlistBtn.innerHTML = `<i class="ph-fill ph-bookmark-simple"></i> ${ui('İZLEME LİSTEMDE', 'IN MY WATCHLIST')}`;
    }
});

// Fetch Popular Movies for homepage
async function fetchPopularMovies() {
    updateResultsNavigation('home');
    showLoading(true);
    showError(null);
    movieGrid.innerHTML = '';
    sectionTitle.textContent = ui('BU HAFTA POPÜLER', 'POPULAR THIS WEEK');
    sectionTitle.classList.remove('hidden');

    try {
        // Fetch trending movies for the week
        const trendingData = await tmdbGet('/trending/movie/week');

        if (!trendingData.results || trendingData.results.length === 0) {
            showError(ui('Popüler filmler yüklenemedi.', 'Popular movies could not be loaded.'));
        } else {
            resetHomeFeed();
            homepageMovies = takeUnseenFeedMovies(trendingData.results.slice(0, 20));
            homeFeed.pages.trending = 1;
            updateFeaturedHero(homepageMovies[0]);
            if (activeResultsView === 'home') renderHomeFeed();
        }
    } catch (err) {
        console.error('Error fetching popular movies:', err);
        showError(ui('Popüler filmler alınırken bir hata oluştu.', 'An error occurred while loading popular movies.'));
    } finally {
        showLoading(false);
    }
}

// --- Home feed: endless scrolling with rotating sources -------------------
// Each new batch is a single TMDb request (20 movies). Sources rotate so the
// feed feels varied, duplicates are skipped and automatic loading stops after
// HOME_FEED_AUTO_PAGE_LIMIT batches, after which the user can opt in to more.
function getHomeFeedSources() {
    const sources = [
        { id: 'trending', path: '/trending/movie/week', params: '' },
        { id: 'popular', path: '/movie/popular', params: '' }
    ];
    const tasteGenreIds = [...new Set(tasteProfile
        .map(getTastePreference)
        .filter(Boolean)
        .map(preference => preference.category.genreId)
        .filter(Boolean))];
    if (tasteGenreIds.length) {
        sources.push({
            id: 'taste',
            path: '/discover/movie',
            params: `&sort_by=popularity.desc&include_adult=false&vote_count.gte=100&with_genres=${tasteGenreIds.join('|')}`
        });
    }
    sources.push(
        { id: 'top-rated', path: '/movie/top_rated', params: '' },
        { id: 'hidden', path: '/discover/movie', params: '&sort_by=vote_average.desc&include_adult=false&vote_count.gte=150&vote_count.lte=2500&vote_average.gte=7' }
    );
    return sources;
}

function resetHomeFeed() {
    homeFeed.loading = false;
    homeFeed.exhausted = false;
    homeFeed.autoPagesLoaded = 0;
    homeFeed.sourceCursor = 0;
    homeFeed.pages = {};
    homeFeed.seenIds = new Set();
}

function takeUnseenFeedMovies(movies) {
    return (movies || []).filter(movie => {
        if (!movie?.id || !movie.poster_path || homeFeed.seenIds.has(movie.id)) return false;
        homeFeed.seenIds.add(movie.id);
        return true;
    });
}

function setHomeFeedStatus(message = '', { loading = false } = {}) {
    if (!homeFeedStatus) return;
    homeFeedStatus.innerHTML = loading
        ? `<div class="loader"></div><span>${escapeHTML(message)}</span>`
        : escapeHTML(message);
}

function syncHomeFeedControls() {
    if (!homeFeedFooter) return;
    homeFeedFooter.classList.toggle('hidden', !homeFeed.active);
    const needsManualLoad = homeFeed.active && !homeFeed.exhausted && homeFeed.autoPagesLoaded >= HOME_FEED_AUTO_PAGE_LIMIT;
    homeFeedMoreBtn?.classList.toggle('hidden', !needsManualLoad || homeFeed.loading);
}

function renderHomeFeed() {
    displayMovies(homepageMovies, movieGrid, { homeFeed: true });
    homeFeed.active = true;
    setHomeFeedStatus('');
    syncHomeFeedControls();
    observeHomeFeed();
}

function deactivateHomeFeed() {
    homeFeed.active = false;
    homeFeed.observer?.disconnect();
    syncHomeFeedControls();
}

function observeHomeFeed() {
    if (!homeFeedSentinel || !('IntersectionObserver' in window)) {
        homeFeedMoreBtn?.classList.remove('hidden');
        return;
    }
    if (!homeFeed.observer) {
        homeFeed.observer = new IntersectionObserver(entries => {
            if (entries.some(entry => entry.isIntersecting)) loadNextHomeFeedPage();
        }, { rootMargin: '0px 0px 800px 0px' });
    }
    homeFeed.observer.disconnect();
    homeFeed.observer.observe(homeFeedSentinel);
}

function canLoadHomeFeed({ manual = false } = {}) {
    if (!homeFeed.active || homeFeed.loading || homeFeed.exhausted) return false;
    if (activeResultsView !== 'home' || !movieDetails.classList.contains('hidden')) return false;
    if (movieGrid.classList.contains('hidden')) return false;
    return manual || homeFeed.autoPagesLoaded < HOME_FEED_AUTO_PAGE_LIMIT;
}

async function loadNextHomeFeedPage({ manual = false } = {}) {
    if (!API_KEY || !canLoadHomeFeed({ manual })) return;
    homeFeed.loading = true;
    syncHomeFeedControls();
    setHomeFeedStatus(ui('Yeni filmler yükleniyor...', 'Loading more movies...'), { loading: true });

    const sources = getHomeFeedSources();
    let added = [];
    let loaded = false;
    try {
        // Try each source at most once per batch until something new shows up.
        for (let attempt = 0; attempt < sources.length && added.length === 0; attempt++) {
            const source = sources[homeFeed.sourceCursor % sources.length];
            homeFeed.sourceCursor++;
            const page = (homeFeed.pages[source.id] || 0) + 1;
            if (page > HOME_FEED_MAX_PAGES_PER_SOURCE) continue;
            homeFeed.pages[source.id] = page;
            const data = await tmdbGet(source.path, { page, ...Object.fromEntries(new URLSearchParams(source.params)) });
            if (page >= (data.total_pages || 0)) homeFeed.pages[source.id] = HOME_FEED_MAX_PAGES_PER_SOURCE;
            added = takeUnseenFeedMovies(data.results);
        }

        if (!homeFeed.active) return;
        if (added.length === 0) {
            homeFeed.exhausted = true;
            setHomeFeedStatus(ui('Şimdilik bu kadar. Keşfet bölümünden daha fazlasını bulabilirsin.', 'That’s all for now. Use Discover to find even more.'));
            return;
        }
        homepageMovies.push(...added);
        if (!manual) homeFeed.autoPagesLoaded++;
        else homeFeed.autoPagesLoaded = HOME_FEED_AUTO_PAGE_LIMIT;
        displayMovies(added, movieGrid, { append: true, homeFeed: true });
        setHomeFeedStatus(ui(`${added.length} yeni film eklendi.`, `${added.length} more movies added.`));
        loaded = true;
    } catch (error) {
        console.error('Home feed could not be extended:', error);
        setHomeFeedStatus(ui('Yeni filmler yüklenemedi. Tekrar denemek için aşağı kaydır.', 'More movies could not be loaded. Scroll down to try again.'));
    } finally {
        homeFeed.loading = false;
        syncHomeFeedControls();
        // Re-observing fires the callback again if the sentinel is still near
        // the viewport (e.g. on tall screens), so the feed keeps filling up.
        if (loaded && homeFeed.active) observeHomeFeed();
    }
}

homeFeedMoreBtn?.addEventListener('click', () => loadNextHomeFeedPage({ manual: true }));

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
    if (!API_KEY.trim()) {
        showError('Lütfen config.local.js dosyasına kendi TMDb API anahtarınızı ekleyin.');
        return;
    }

    showLoading(true);
    showError(null);
    searchSuggestions.classList.add('hidden');

    try {
        // 1. Search for the movie
        const searchData = await tmdbGet('/search/movie', { query, page: 1 }, { ttl: 10 * MINUTE });

        if (!searchData.results || searchData.results.length === 0) {
            showError(`"${query}" için sonuç bulunamadı.`);
            showLoading(false);
            return;
        }

        // Get the first result (most relevant)
        const bestMatch = searchData.results[0];

        // Open the selected search result; similar recommendations live on its detail page.
        await showMovieDetails(bestMatch.id);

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
    sectionTitle.innerHTML = ui(
        `<span class="highlight">${movieTitle}</span> için Öneriler <small style="color: #666;">(TMDb Algoritması)</small>`,
        `Recommendations for <span class="highlight">${movieTitle}</span> <small style="color: #666;">(TMDb Algorithm)</small>`
    );
    sectionTitle.classList.remove('hidden');

    try {
        const recommendUrl = `${BASE_URL}/movie/${movieId}/recommendations?api_key=${API_KEY}&language=${tmdbLanguage()}`;
        const recommendRes = await fetch(recommendUrl);
        const recommendData = await recommendRes.json();

        if (!recommendData.results || recommendData.results.length === 0) {
            showError(`${movieTitle} için benzer film önerisi bulunamadı.`);
        } else {
            displayMovies(rankHybridRecommendations(
                recommendData.results,
                { signals: buildUserSignals(currentUser) },
                20
            ));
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
    sectionTitle.innerHTML = ui(
        `<span class="highlight">${movieTitle}</span> için Öneriler <small style="color: #666;">(İçerik Bazlı Algoritma)</small>`,
        `Recommendations for <span class="highlight">${movieTitle}</span> <small style="color: #666;">(Content-Based Algorithm)</small>`
    );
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
        const signals = buildUserSignals(currentUser);
        const validMovies = moviesWithScores
            .filter(m => m !== null)
            .map(movie => ({
                ...movie,
                hybridScore: movie.similarityScore.total * 70 + scoreHybridMovie(movie, { signals })
            }))
            .sort((a, b) => b.hybridScore - a.hybridScore);

        // 5. İlk 20 sonucu göster (ve skor bilgisi ekle)
        displayMoviesWithScores(diversifyRecommendations(validMovies, 20));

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
            fetch(`${BASE_URL}/movie/${movieId}?api_key=${API_KEY}&language=${tmdbLanguage()}`),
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
            const url = `${BASE_URL}/discover/movie?api_key=${API_KEY}&language=${tmdbLanguage()}&with_genres=${genreId}&sort_by=popularity.desc&page=1`;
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
            const yearUrl = `${BASE_URL}/discover/movie?api_key=${API_KEY}&language=${tmdbLanguage()}&primary_release_date.gte=${startYear}-01-01&primary_release_date.lte=${endYear}-12-31&sort_by=popularity.desc&page=1`;
            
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
        const recommendUrl = `${BASE_URL}/movie/${sourceMovie.id}/recommendations?api_key=${API_KEY}&language=${tmdbLanguage()}`;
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
let suggestionRequestId = 0;

async function fetchSearchSuggestions(query) {
    const requestId = ++suggestionRequestId;
    try {
        const data = await tmdbGet('/search/movie', { query, page: 1 }, { ttl: 10 * MINUTE });
        // A slower answer for an earlier query must not replace newer suggestions.
        if (requestId !== suggestionRequestId || searchInput.value.trim() !== query) return;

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

        const safeTitle = escapeHTML(movie.title);
        item.innerHTML = `
            <img src="${posterSrc}" alt="${safeTitle}" class="suggestion-poster">
            <div class="suggestion-info">
                <div class="suggestion-title">${safeTitle}</div>
                <div class="suggestion-year">${escapeHTML(year)}</div>
            </div>
        `;

        item.addEventListener('click', () => {
            searchInput.value = movie.title; // Set input value
            searchSuggestions.classList.add('hidden'); // Hide suggestions
            showMovieDetails(movie.id);
        });

        searchSuggestions.appendChild(item);
    });

    searchSuggestions.classList.remove('hidden');
}

function escapeHTML(value) {
    return String(value ?? '')
        .replaceAll('&', '&amp;')
        .replaceAll('<', '&lt;')
        .replaceAll('>', '&gt;')
        .replaceAll('"', '&quot;')
        .replaceAll("'", '&#039;');
}

function hideHiddenGems() {
    hiddenGemsSection?.classList.add('hidden');
    hiddenGemsGrid?.replaceChildren();
}

// Increases whenever the main results are replaced, so late async work can
// tell that the results it belongs to are gone.
let resultsVersion = 0;

function displayMovies(movies, targetGrid = movieGrid, { append = false, homeFeed: isHomeFeed = false } = {}) {
    if (targetGrid === movieGrid && !isHomeFeed) deactivateHomeFeed();
    if (targetGrid === movieGrid && !append) resultsVersion++;
    if (!append) {
        if (targetGrid === movieGrid) hideHiddenGems();
        targetGrid.innerHTML = '';
    }

    movies.forEach((movie, index) => {
        const card = document.createElement('div');
        card.className = 'movie-card';
        card.style.animationDelay = `${Math.min(index, 12) * 0.05}s`;

        const posterPath = movie.poster_path
            ? `${IMAGE_BASE_URL}${movie.poster_path}`
            : null;

        const rating = movie.vote_average ? movie.vote_average.toFixed(1) : 'N/A';
        const date = movie.release_date ? movie.release_date.split('-')[0] : '';
        const safeTitle = escapeHTML(movie.title || ui('Başlıksız Film', 'Untitled Movie'));
        const reasons = Array.isArray(movie.recommendationReasons) ? movie.recommendationReasons : [];
        const matchCount = (movie.recommendationMatchCount || 0) + (movie.behaviorMatchCount || 0) || reasons.length;

        // Handle placeholder for missing posters
        const posterHTML = posterPath
            ? `<img src="${posterPath}" alt="${safeTitle}" class="poster-image" loading="lazy">`
            : `<div class="placeholder-poster"><i class="ph ph-film-strip" aria-hidden="true"></i></div>`;
        const matchBadgeHTML = reasons.length > 0
            ? `<div class="personal-match-badge">${matchCount} ${ui('eşleşme', 'matches')}</div>`
            : '';
        const hiddenGemBadgeHTML = movie.isHiddenGem
            ? `<div class="hidden-gem-badge">${ui('Saklı cevher', 'Hidden gem')}</div>`
            : '';
        const userRatingBadgeHTML = movie.userRating
            ? `<div class="user-rating-badge" title="${ui('Senin puanın', 'Your rating')}"><i class="ph-fill ph-star" aria-hidden="true"></i>${Number(movie.userRating)}/5</div>`
            : '';
        const reasonHTML = reasons.length > 0
            ? `<div class="recommendation-reason"><span>${ui('Neden?', 'Why?')}</span>${reasons.slice(0, 2).map(escapeHTML).join(' · ')}</div>`
            : '';
        const imdbSearchUrl = `https://www.imdb.com/find/?q=${encodeURIComponent(movie.original_title || movie.title || '')}&s=tt`;
        const quickLinksHTML = `
            <div class="quick-source-links" aria-label="${safeTitle} ${ui('dış kaynak bağlantıları', 'external links')}">
                <a href="https://www.themoviedb.org/movie/${movie.id}" target="_blank" rel="noopener" title="${ui('TMDb sayfasını aç', 'Open TMDb page')}">TMDb</a>
                <a href="${imdbSearchUrl}" target="_blank" rel="noopener" title="${ui("IMDb'de ara", 'Search on IMDb')}">IMDb</a>
            </div>`;

        card.innerHTML = `
            <div class="poster-container">
                <div class="rating-badge"><span>TMDb</span> ${rating}</div>
                ${matchBadgeHTML}
                ${posterHTML}
                ${hiddenGemBadgeHTML}
                ${userRatingBadgeHTML}
                ${quickLinksHTML}
            </div>
            <div class="movie-info">
                <div class="movie-title" title="${safeTitle}">${safeTitle}</div>
                <div class="movie-date">${date}</div>
                ${reasonHTML}
            </div>
        `;

        // Click to view DETAILS instead of just searching
        card.addEventListener('click', () => {
            showMovieDetails(movie.id);
            window.scrollTo({ top: 0, behavior: 'smooth' });
        });
        card.querySelectorAll('.quick-source-links a').forEach(link => {
            link.addEventListener('click', event => event.stopPropagation());
        });

        targetGrid.appendChild(card);
    });
}

function displayMoviesWithScores(movies) {
    deactivateHomeFeed();
    movieGrid.innerHTML = '';

    movies.forEach((movie, index) => {
        const card = document.createElement('div');
        card.className = 'movie-card';
        card.style.animationDelay = `${Math.min(index, 12) * 0.05}s`;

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
            : `<div class="placeholder-poster"><i class="ph ph-film-strip" aria-hidden="true"></i></div>`;

        card.innerHTML = `
            <div class="poster-container">
                <div class="rating-badge"><span>TMDb</span> ${rating}</div>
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

function formatVoteCount(value) {
    const count = Number(String(value || '').replaceAll(',', ''));
    if (!Number.isFinite(count) || count <= 0) return ui('Oy sayısı yok', 'No vote count');
    return `${new Intl.NumberFormat(localeCode(), { notation: 'compact', maximumFractionDigits: 1 }).format(count)} ${ui('oy', 'votes')}`;
}

function renderExternalRatings(movie, omdbData = null, state = 'ready') {
    if (!externalRatingsGrid || !externalLinks) return;
    const tmdbScore = movie.vote_average ? `${movie.vote_average.toFixed(1)}/10` : '—';
    const imdbRating = omdbData?.imdbRating && omdbData.imdbRating !== 'N/A'
        ? `${omdbData.imdbRating}/10`
        : '—';
    const rottenRating = omdbData?.Ratings?.find(rating => rating.Source === 'Rotten Tomatoes')?.Value || '—';
    const metacriticRating = omdbData?.Metascore && omdbData.Metascore !== 'N/A'
        ? `${omdbData.Metascore}/100`
        : '—';
    const pendingLabel = state === 'loading'
        ? ui('Yükleniyor…', 'Loading…')
        : (!OMDB_API_KEY ? ui('OMDb anahtarı gerekli', 'OMDb key required') : ui('Puan bulunamadı', 'Rating unavailable'));

    const ratings = [
        { key: 'tmdb', name: 'TMDb', score: tmdbScore, detail: formatVoteCount(movie.vote_count) },
        { key: 'imdb', name: 'IMDb', score: imdbRating, detail: imdbRating === '—' ? pendingLabel : formatVoteCount(omdbData?.imdbVotes) },
        { key: 'rotten', name: 'Rotten Tomatoes', score: rottenRating, detail: rottenRating === '—' ? pendingLabel : 'Tomatometer' },
        { key: 'metacritic', name: 'Metacritic', score: metacriticRating, detail: metacriticRating === '—' ? pendingLabel : 'Metascore' }
    ];

    externalRatingsGrid.innerHTML = ratings.map(rating => `
        <article class="external-rating-card ${rating.key}">
            <span class="rating-source-name">${rating.name}</span>
            <strong>${rating.score}</strong>
            <small>${rating.detail}</small>
        </article>
    `).join('');

    const safeOriginalTitle = encodeURIComponent(movie.original_title || movie.title || '');
    const imdbLink = movie.imdb_id
        ? `https://www.imdb.com/title/${movie.imdb_id}/`
        : `https://www.imdb.com/find/?q=${safeOriginalTitle}&s=tt`;
    externalLinks.innerHTML = `
        <a class="source-link tmdb" href="https://www.themoviedb.org/movie/${movie.id}" target="_blank" rel="noopener">${ui("TMDb'de Aç", 'Open on TMDb')} ↗</a>
        <a class="source-link imdb" href="${imdbLink}" target="_blank" rel="noopener">${ui("IMDb'de Aç", 'Open on IMDb')} ↗</a>
        <a class="source-link rotten" href="https://www.rottentomatoes.com/search?search=${safeOriginalTitle}" target="_blank" rel="noopener">${ui("Rotten Tomatoes'ta Ara", 'Search Rotten Tomatoes')} ↗</a>
        <a class="source-link metacritic" href="https://www.metacritic.com/search/${safeOriginalTitle}/?page=1&category=2" target="_blank" rel="noopener">${ui("Metacritic'te Ara", 'Search Metacritic')} ↗</a>
    `;
}

async function loadExternalRatings(movie) {
    activeExternalRatingsMovieId = movie.id;
    renderExternalRatings(movie, null, OMDB_API_KEY ? 'loading' : 'ready');
    if (!OMDB_API_KEY || !movie.imdb_id) return;

    try {
        const data = await fetchOmdb(movie.imdb_id);
        if (data.Response === 'False') throw new Error(data.Error || 'OMDb result unavailable');
        if (activeExternalRatingsMovieId === movie.id) renderExternalRatings(movie, data);
    } catch (err) {
        console.error('External ratings error:', err);
        if (activeExternalRatingsMovieId === movie.id) renderExternalRatings(movie, null, 'error');
    }
}

const WATCH_PROVIDER_GROUPS = [
    ['flatrate', 'Abonelik', 'Subscription'],
    ['free', 'Ücretsiz', 'Free'],
    ['ads', 'Reklamlı', 'With ads'],
    ['rent', 'Kirala', 'Rent'],
    ['buy', 'Satın al', 'Buy']
];

function renderWatchProviders(providerData) {
    const container = document.getElementById('watchProvidersContainer');
    if (!container) return;

    container.replaceChildren();
    const regionCode = watchRegion();
    const regionProviders = providerData?.results?.[regionCode];
    const availableGroups = WATCH_PROVIDER_GROUPS
        .map(([key, turkish, english]) => ({
            key,
            label: ui(turkish, english),
            providers: Array.isArray(regionProviders?.[key])
                ? [...regionProviders[key]].sort((a, b) => (a.display_priority ?? 999) - (b.display_priority ?? 999))
                : []
        }))
        .filter(group => group.providers.length);

    const heading = document.createElement('div');
    heading.className = 'watch-providers-heading';
    const title = document.createElement('h3');
    title.textContent = ui('Türkiye’de Nerede İzlenir?', 'Where to Watch in the United States');
    heading.append(title);

    const region = document.createElement('span');
    region.textContent = regionCode;
    heading.append(region);
    container.append(heading);

    if (!availableGroups.length) {
        const unavailable = document.createElement('p');
        unavailable.className = 'watch-providers-unavailable';
        unavailable.textContent = ui(
            'Bu film için Türkiye’de doğrulanmış bir izleme seçeneği bulunamadı.',
            'No verified watch option was found for this movie in the United States.'
        );
        container.append(unavailable);
        return;
    }

    const watchLink = regionProviders.link || justWatchCountryUrl();
    for (const group of availableGroups) {
        const section = document.createElement('div');
        section.className = 'watch-provider-group';

        const label = document.createElement('h4');
        label.textContent = group.label;
        section.append(label);

        const list = document.createElement('div');
        list.className = 'watch-provider-list';
        for (const provider of group.providers) {
            const link = document.createElement('a');
            link.className = 'watch-provider-card';
            link.href = watchLink;
            link.target = '_blank';
            link.rel = 'noopener';
            link.title = ui(
                `${provider.provider_name} seçeneklerini aç`,
                `View ${provider.provider_name} options`
            );

            if (provider.logo_path) {
                const logo = document.createElement('img');
                logo.src = `${PROVIDER_LOGO_BASE_URL}${provider.logo_path}`;
                logo.alt = '';
                logo.loading = 'lazy';
                link.append(logo);
            }

            const name = document.createElement('span');
            name.textContent = provider.provider_name;
            link.append(name);
            list.append(link);
        }
        section.append(list);
        container.append(section);
    }

    const attribution = document.createElement('p');
    attribution.className = 'watch-providers-attribution';
    attribution.append(`${ui('İzleme bilgileri', 'Watch availability by')} `);
    const justWatchLink = document.createElement('a');
    justWatchLink.href = justWatchCountryUrl();
    justWatchLink.target = '_blank';
    justWatchLink.rel = 'noopener';
    justWatchLink.textContent = 'JustWatch';
    attribution.append(justWatchLink, ui(' tarafından sağlanır.', '.'));
    container.append(attribution);
}

const CREW_ROLE_GROUPS = [
    { jobs: ['Director'], turkish: 'Yönetmen', english: 'Director', limit: 2 },
    { jobs: ['Screenplay', 'Writer', 'Story'], turkish: 'Senaryo', english: 'Writing', limit: 3 },
    { jobs: ['Producer'], turkish: 'Yapımcı', english: 'Producer', limit: 2 },
    { jobs: ['Director of Photography'], turkish: 'Görüntü Yönetmeni', english: 'Cinematography', limit: 1 },
    { jobs: ['Original Music Composer'], turkish: 'Müzik', english: 'Music', limit: 1 }
];

function renderCredits(creditsData) {
    if (!creditsSection || !creditsTitle || !crewHighlights || !castGrid) return;
    crewHighlights.replaceChildren();
    castGrid.replaceChildren();
    creditsSection.classList.add('hidden');

    const cast = Array.isArray(creditsData?.cast)
        ? [...creditsData.cast].sort((a, b) => (a.order ?? 999) - (b.order ?? 999)).slice(0, 10)
        : [];
    const crew = Array.isArray(creditsData?.crew) ? creditsData.crew : [];
    if (!cast.length && !crew.length) return;

    creditsTitle.textContent = ui('Oyuncular ve Ekip', 'Cast & Crew');
    const usedCrewIds = new Set();
    for (const roleGroup of CREW_ROLE_GROUPS) {
        const members = crew
            .filter(member => roleGroup.jobs.includes(member.job) && !usedCrewIds.has(member.id))
            .slice(0, roleGroup.limit);
        if (!members.length) continue;
        members.forEach(member => usedCrewIds.add(member.id));

        const credit = document.createElement('div');
        credit.className = 'crew-credit';
        const role = document.createElement('span');
        role.textContent = ui(roleGroup.turkish, roleGroup.english);
        const names = document.createElement('strong');
        names.textContent = members.map(member => member.name).join(', ');
        credit.append(role, names);
        crewHighlights.appendChild(credit);
    }

    for (const person of cast) {
        const card = document.createElement('button');
        card.className = 'cast-card';
        card.type = 'button';
        card.addEventListener('click', () => openPersonDetails(person.id));

        if (person.profile_path) {
            const portrait = document.createElement('img');
            portrait.src = `${PROFILE_IMAGE_BASE_URL}${person.profile_path}`;
            portrait.alt = person.name;
            portrait.loading = 'lazy';
            card.appendChild(portrait);
        } else {
            const placeholder = document.createElement('span');
            placeholder.className = 'cast-card-placeholder';
            placeholder.innerHTML = '<i class="ph ph-user" aria-hidden="true"></i>';
            card.appendChild(placeholder);
        }

        const info = document.createElement('span');
        info.className = 'cast-card-info';
        const name = document.createElement('strong');
        name.textContent = person.name;
        const character = document.createElement('small');
        character.textContent = person.character || ui('Oyuncu', 'Cast');
        info.append(name, character);
        card.appendChild(info);
        castGrid.appendChild(card);
    }
    creditsSection.classList.remove('hidden');
}

function formatPersonDate(dateValue) {
    if (!dateValue) return '';
    const date = new Date(`${dateValue}T00:00:00`);
    if (Number.isNaN(date.getTime())) return dateValue;
    return new Intl.DateTimeFormat(localeCode(), { year: 'numeric', month: 'long', day: 'numeric' }).format(date);
}

function closePersonDetails() {
    activePersonRequestId = null;
    hideModal(personModal);
}

async function openPersonDetails(personId) {
    if (!personModal || !personModalLoading || !personModalBody || !personMoviesGrid) return;
    activePersonRequestId = personId;
    showModal(personModal);
    personModalLoading.innerHTML = `<div class="loader"></div><span>${ui('Oyuncu bilgileri yükleniyor...', 'Loading person details...')}</span>`;
    personModalLoading.classList.remove('hidden');
    personModalBody.classList.add('hidden');
    personMoviesGrid.replaceChildren();

    try {
        const person = await tmdbGet(`/person/${personId}`, { append_to_response: 'movie_credits' }, { ttl: 6 * HOUR });
        if (activePersonRequestId !== personId) return;

        personPortrait.replaceChildren();
        if (person.profile_path) {
            const image = document.createElement('img');
            image.src = `${IMAGE_BASE_URL}${person.profile_path}`;
            image.alt = person.name;
            personPortrait.appendChild(image);
        } else {
            personPortrait.innerHTML = '<i class="ph ph-user" aria-hidden="true"></i>';
        }

        personName.textContent = person.name || ui('Oyuncu', 'Person');
        personMeta.replaceChildren();
        const metaValues = [
            person.known_for_department,
            person.birthday ? ui(`Doğum: ${formatPersonDate(person.birthday)}`, `Born: ${formatPersonDate(person.birthday)}`) : '',
            person.place_of_birth || ''
        ].filter(Boolean);
        metaValues.forEach(value => {
            const item = document.createElement('span');
            item.textContent = value;
            personMeta.appendChild(item);
        });
        personBiography.textContent = person.biography || ui(
            'Bu oyuncu için TMDb’de biyografi bulunmuyor.',
            'TMDb does not have a biography for this person.'
        );
        personTmdbLink.href = `https://www.themoviedb.org/person/${person.id}`;
        personTmdbLink.textContent = ui("TMDb Profilini Aç ↗", 'Open TMDb Profile ↗');
        personMoviesTitle.textContent = ui('Öne Çıkan Filmleri', 'Notable Movies');

        const uniqueMovies = new Map();
        (person.movie_credits?.cast || []).forEach(movie => {
            if (!movie.id || !movie.title || movie.adult || uniqueMovies.has(movie.id)) return;
            uniqueMovies.set(movie.id, movie);
        });
        const movies = Array.from(uniqueMovies.values())
            .sort((a, b) => (b.popularity ?? 0) - (a.popularity ?? 0) || (b.vote_count ?? 0) - (a.vote_count ?? 0))
            .slice(0, 18);

        if (!movies.length) {
            const empty = document.createElement('p');
            empty.className = 'detail-empty-state';
            empty.textContent = ui('Film bilgisi bulunamadı.', 'No movie credits were found.');
            personMoviesGrid.appendChild(empty);
        } else {
            movies.forEach(movie => personMoviesGrid.appendChild(createRelatedMovieCard(movie, selectedMovie => {
                closePersonDetails();
                showMovieDetails(selectedMovie.id);
                window.scrollTo({ top: 0, behavior: 'smooth' });
            })));
        }

        personModalLoading.classList.add('hidden');
        personModalBody.classList.remove('hidden');
    } catch (error) {
        console.error(error);
        if (activePersonRequestId !== personId) return;
        personModalLoading.innerHTML = `<span>${ui('Oyuncu bilgileri yüklenemedi.', 'Person details could not be loaded.')}</span>`;
    }
}

closePersonModalBtn?.addEventListener('click', closePersonDetails);
personModal?.addEventListener('click', event => {
    if (event.target === personModal) closePersonDetails();
});
document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && personModal && !personModal.classList.contains('hidden')) closePersonDetails();
});

function renderKeywords(keywordsData) {
    if (!keywordsSection || !keywordsTitle || !keywordList) return;
    keywordList.replaceChildren();
    keywordsSection.classList.add('hidden');
    const keywords = Array.isArray(keywordsData?.keywords) ? keywordsData.keywords.slice(0, 18) : [];
    if (!keywords.length) return;

    keywordsTitle.textContent = ui('Anahtar Kelimeler', 'Keywords');
    keywords.forEach(keyword => {
        const chip = document.createElement('span');
        chip.className = 'keyword-chip';
        chip.textContent = keyword.name;
        keywordList.appendChild(chip);
    });
    keywordsSection.classList.remove('hidden');
}

function renderTmdbReviews(reviewsData) {
    if (!tmdbReviewsSection || !tmdbReviewsTitle || !tmdbReviewsList) return;
    tmdbReviewsList.replaceChildren();
    tmdbReviewsSection.classList.add('hidden');
    const reviews = Array.isArray(reviewsData?.results) ? reviewsData.results.slice(0, 3) : [];

    tmdbReviewsTitle.textContent = ui('TMDb Kullanıcı Yorumları', 'TMDb User Reviews');
    if (!reviews.length) {
        const empty = document.createElement('p');
        empty.className = 'detail-empty-state';
        empty.textContent = ui(
            'Bu film için TMDb’de henüz kullanıcı yorumu bulunmuyor.',
            'TMDb does not have a user review for this movie yet.'
        );
        tmdbReviewsList.appendChild(empty);
        tmdbReviewsSection.classList.remove('hidden');
        return;
    }

    reviews.forEach(review => {
        const article = document.createElement('article');
        article.className = 'tmdb-review-card';
        const header = document.createElement('div');
        header.className = 'tmdb-review-header';
        const author = document.createElement('strong');
        author.textContent = review.author || ui('TMDb kullanıcısı', 'TMDb user');
        header.appendChild(author);
        const ratingValue = review.author_details?.rating;
        if (Number.isFinite(ratingValue)) {
            const rating = document.createElement('span');
            rating.textContent = `${ratingValue}/10`;
            header.appendChild(rating);
        }
        const content = document.createElement('p');
        content.textContent = review.content || '';
        article.append(header, content);
        if (review.url) {
            const more = document.createElement('a');
            more.href = review.url;
            more.target = '_blank';
            more.rel = 'noopener';
            more.textContent = ui('Yorumun tamamını TMDb’de oku', 'Read the full review on TMDb');
            article.appendChild(more);
        }
        tmdbReviewsList.appendChild(article);
    });
    tmdbReviewsSection.classList.remove('hidden');
}

function renderPublicLists(listsData) {
    if (!publicListsSection || !publicListsTitle || !publicListsGrid) return;
    publicListsGrid.replaceChildren();
    publicListsSection.classList.add('hidden');
    const lists = Array.isArray(listsData?.results)
        ? [...listsData.results]
            .filter(list => list.id && list.name)
            .sort((a, b) => (b.item_count ?? 0) - (a.item_count ?? 0))
            .slice(0, 8)
        : [];
    if (!lists.length) return;

    publicListsTitle.textContent = ui('Bu Filmin Yer Aldığı Açık Listeler', 'Public Lists Featuring This Movie');
    lists.forEach(list => {
        const card = document.createElement('a');
        card.className = 'public-list-card';
        card.href = `https://www.themoviedb.org/list/${list.id}`;
        card.target = '_blank';
        card.rel = 'noopener';
        const name = document.createElement('strong');
        name.textContent = list.name;
        const count = document.createElement('span');
        count.textContent = ui(`${list.item_count || 0} film`, `${list.item_count || 0} movies`);
        card.append(name, count);
        publicListsGrid.appendChild(card);
    });
    publicListsSection.classList.remove('hidden');
}

// --- Movie URLs: ?movie=<id> opens that movie, so links can be shared and the
// browser back button returns to the results that were on screen.
function getMovieIdFromUrl() {
    const id = Number(new URLSearchParams(window.location.search).get('movie'));
    return Number.isInteger(id) && id > 0 ? id : null;
}

function buildMovieUrl(movieId) {
    const url = new URL(window.location.href);
    url.search = '';
    url.hash = '';
    url.searchParams.set('movie', String(movieId));
    return url.toString();
}

function pushMovieUrl(movieId) {
    if (getMovieIdFromUrl() === Number(movieId)) return;
    const url = new URL(window.location.href);
    url.searchParams.set('movie', String(movieId));
    url.hash = '';
    window.history.pushState({ view: activeResultsView, cinecompassDetail: true }, '', `${url.pathname}${url.search}`);
}

function removeMovieFromUrl() {
    if (!getMovieIdFromUrl()) return;
    const url = new URL(window.location.href);
    url.searchParams.delete('movie');
    window.history.replaceState({ view: activeResultsView }, '', `${url.pathname}${url.search}${url.hash}`);
}

// Leaves the details and shows the results that were there before, without
// fetching them again.
// scrollTarget: an element to show instead of the previous scroll position.
function returnToResults({ scrollTarget = null } = {}) {
    closeMovieDetails();
    // Personal views may have changed on the details page (watchlist, rating, history).
    if (activeResultsView === 'watchlist' && currentUser) {
        showWatchlistView({ updateHistory: false, scroll: false });
    } else if (activeResultsView === 'ratings' && currentUser) {
        showRatingsView();
    } else if (activeResultsView === 'history' && currentUser) {
        showHistoryView();
    } else if (!movieGrid.children.length) {
        fetchPopularMovies();
    }
    requestAnimationFrame(() => {
        if (scrollTarget) scrollTarget.scrollIntoView({ behavior: 'smooth', block: 'start' });
        else window.scrollTo({ top: resultsScrollY, behavior: 'instant' });
    });
}

// Each details request gets an id; a response that arrives after a newer
// request (or after the details were closed) is dropped instead of drawn.
let detailsRequestId = 0;
let resultsScrollY = 0;

async function showMovieDetails(movieId, { updateHistory = true } = {}) {
    const requestId = ++detailsRequestId;
    const isCurrentRequest = () => requestId === detailsRequestId;
    if (!document.body.classList.contains('details-mode')) resultsScrollY = window.scrollY;
    if (updateHistory) pushMovieUrl(movieId);
    document.body.classList.add('details-mode');
    window.scrollTo({ top: 0, behavior: 'instant' });
    showLoading(true);
    movieGrid.classList.add('hidden');
    sectionTitle.classList.add('hidden');
    movieDetails.classList.add('hidden'); // Hide until loaded
    hideDetailHiddenGems();
    similarGrid.replaceChildren();

    try {
        // One request brings the details with credits, keywords, public lists,
        // videos, watch providers and the first page of related movies.
        const movie = await tmdbGet(`/movie/${movieId}`, {
            append_to_response: 'credits,keywords,lists,videos,watch/providers,recommendations,similar',
            include_video_language: `${currentLanguage},en,null`
        }, { ttl: 6 * HOUR });
        if (!isCurrentRequest()) return;
        if (!movie?.id) throw new Error('TMDb movie details are empty');
        movieDetails.style.setProperty(
            '--detail-backdrop',
            movie.backdrop_path ? `url("${BACKDROP_BASE_URL}${movie.backdrop_path}")` : 'none'
        );

        // Reviews are requested without a language: almost all TMDb reviews
        // are in English, so a tr-TR filter would hide every one of them.
        // Optional sources never stop the details from opening.
        const videosData = movie.videos || { results: [] };
        const providersData = movie['watch/providers'] || null;
        const [reviewsData, collectionData] = await Promise.all([
            tmdbGet(`/movie/${movie.id}/reviews`, {}, { ttl: 6 * HOUR, language: false }).catch(() => null),
            movie.belongs_to_collection?.id
                ? tmdbGet(`/collection/${movie.belongs_to_collection.id}`, {}, { ttl: 6 * HOUR }).catch(() => null)
                : Promise.resolve(null)
        ]);
        if (!isCurrentRequest()) return;

        // Populate UI
        document.title = `${movie.title} — CineCompass`;
        detailTitle.textContent = movie.title;
        if (detailBreadcrumbTitle) detailBreadcrumbTitle.textContent = movie.title;
        detailDate.textContent = movie.release_date ? movie.release_date.split('-')[0] : '';
        detailRating.textContent = `TMDb ${movie.vote_average ? movie.vote_average.toFixed(1) : 'N/A'}`;
        detailRuntime.textContent = movie.runtime ? ui(`${movie.runtime} dk`, `${movie.runtime} min`) : '';
        detailOverview.textContent = movie.overview || ui('Özet bilgisi bulunmuyor.', 'No overview is available.');
        loadExternalRatings(movie);
        renderWatchProviders(providersData);
        renderCredits(movie.credits);
        renderKeywords(movie.keywords);
        renderTmdbReviews(reviewsData);
        renderPublicLists(movie.lists);
        displayCollectionMovies(collectionData, movie.id);

        // Stremio Link
        const stremioContainer = document.getElementById('stremioContainer');
        if (stremioContainer) {
            if (movie.imdb_id) {
                const webStremioUrl = `https://web.stremio.com/#/detail/movie/${movie.imdb_id}/${movie.imdb_id}`;
                stremioContainer.innerHTML = `
                    <a href="${webStremioUrl}" class="stremio-btn" target="_blank" rel="noopener">
                        <i class="ph-fill ph-play" aria-hidden="true"></i>
                        ${ui("Stremio'da İzle", 'Watch on Stremio')}
                    </a>
                    <span class="stremio-hint">${ui("Web tarayıcıda Stremio'da açar", 'Opens Stremio in your web browser')}</span>
                `;
            } else {
                stremioContainer.innerHTML = `<p class="stremio-unavailable">${ui('Bu film için Stremio linki bulunamadı.', 'No Stremio link is available for this movie.')}</p>`;
            }
        }

        // User Actions - Watchlist & Rating
        const watchlistBtn = document.getElementById('watchlistBtn');
        const addToCustomListBtn = document.getElementById('addToCustomListBtn');
        const starRating = document.getElementById('starRating');
        
        if (watchlistBtn) {
            const renderWatchlistButton = () => {
                const inList = isInWatchlist(movie.id);
                watchlistBtn.innerHTML = `
                    <i class="${inList ? 'ph-fill' : 'ph'} ph-bookmark-simple" aria-hidden="true"></i>
                    <span>${inList ? ui('İzleme Listesinde', 'In Watchlist') : ui('İzleme Listesine Ekle', 'Add to Watchlist')}</span>
                `;
                watchlistBtn.className = `action-btn ${inList ? 'in-watchlist' : ''}`;
            };
            renderWatchlistButton();

            watchlistBtn.onclick = () => {
                // Read the current state on every click; a value captured when
                // the details opened goes stale after the first toggle.
                if (isInWatchlist(movie.id)) {
                    removeFromWatchlist(movie.id);
                } else {
                    addToWatchlist(movie);
                }
                renderWatchlistButton();
            };
        }

        if (addToCustomListBtn) {
            addToCustomListBtn.onclick = () => openCustomLists(movie);
        }
        
        if (starRating) {
            const stars = starRating.querySelectorAll('.star');
            const currentRating = getMovieRating(movie.id);
            
            stars.forEach((star, index) => {
                star.classList.toggle('active', index < currentRating);
                
                star.onclick = () => {
                    const rating = index + 1;
                    rateMovie(movie, rating);
                    stars.forEach((s, i) => s.classList.toggle('active', i < rating));
                };
            });
        }

        // Add to history
        addToHistory(movie);

        if (movie.poster_path) {
            detailPoster.src = `${IMAGE_BASE_URL}${movie.poster_path}`;
            detailPoster.alt = movie.title;
        } else {
            // Fallback or placeholder logic could go here
            detailPoster.src = '';
            detailPoster.alt = ui('Poster Yok', 'No poster');
        }

        // Find Trailer
        const youtubeVideos = (videosData.results || []).filter(video => video.site === 'YouTube');
        const trailer = youtubeVideos.find(video => video.type === 'Trailer' && video.official)
            || youtubeVideos.find(video => video.type === 'Trailer')
            || youtubeVideos.find(video => video.type === 'Teaser')
            || youtubeVideos[0];

        if (trailer) {
            const youtubeWatchUrl = `https://www.youtube.com/watch?v=${encodeURIComponent(trailer.key)}`;
            const playerId = `movieTrailerPlayer-${movie.id}`;
            const widgetReferrer = window.location.href.split('#')[0];
            trailerContainer.dataset.videoKey = trailer.key;
            trailerContainer.innerHTML = `
                <div class="youtube-embed">
                    <iframe
                        id="${playerId}"
                        src="https://www.youtube.com/embed/${encodeURIComponent(trailer.key)}?rel=0&playsinline=1&enablejsapi=1&widget_referrer=${encodeURIComponent(widgetReferrer)}"
                        title="${escapeHTML(ui('Film fragmanı', 'Movie trailer'))}"
                        loading="lazy"
                        referrerpolicy="strict-origin-when-cross-origin"
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                        allowfullscreen>
                    </iframe>
                </div>
                <a class="youtube-fallback-link" href="${youtubeWatchUrl}" target="_blank" rel="noopener">
                    <i class="ph ph-youtube-logo" aria-hidden="true"></i>${ui("YouTube'da aç", 'Open on YouTube')}
                </a>
            `;
            monitorTrailerPlayer(playerId, trailer.key, youtubeWatchUrl);
        } else {
            delete trailerContainer.dataset.videoKey;
            trailerContainer.innerHTML = `<p class="trailer-unavailable">${ui('Fragman bulunamadı.', 'No trailer is available.')}</p>`;
        }

        initShareButtons(movie);
        
        // Load and display comments
        displayComments(movie.id);
        
        const submitComment = document.getElementById('submitComment');
        const commentText = document.getElementById('commentText');
        
        if (submitComment && commentText) {
            submitComment.onclick = async () => {
                if (!currentUser) {
                    showNotification(ui('Önce giriş yapmalısınız!', 'Please sign in first!'), 'error');
                    showModal(loginModal);
                    return;
                }
                
                const text = commentText.value.trim();
                if (!text) {
                    showNotification(ui('Yorum yazmalısınız!', 'Please write a comment!'), 'error');
                    return;
                }
                
                const comment = {
                    author: currentUser.name,
                    text: text,
                    date: new Date().toISOString()
                };
                
                submitComment.disabled = true;
                try {
                    await saveComment(movie.id, comment);
                    await displayComments(movie.id);
                    commentText.value = '';
                    showNotification(ui('Yorumunuz eklendi!', 'Your comment was added!'));
                } catch (error) {
                    console.error('Comment could not be saved:', error);
                    showNotification(ui('Yorum kaydedilemedi.', 'The comment could not be saved.'), 'error');
                } finally {
                    submitComment.disabled = false;
                }
            };
        }

        // Show the details now; similar movies and hidden gems fill in below.
        loading.classList.add('hidden');
        movieDetails.classList.remove('hidden');

        const relatedCandidates = await fetchRelatedMovieCandidates(movie);
        if (!isCurrentRequest()) return;
        const signals = buildUserSignals(currentUser);
        const similarMovies = rankHybridRecommendations(relatedCandidates, { signals }, 20);
        displaySimilarMovies(similarMovies);
        const detailHiddenGemCandidates = rankHiddenGemRecommendations(
            relatedCandidates,
            {
                signals,
                excludedIds: new Set([movie.id, ...similarMovies.map(relatedMovie => relatedMovie.id)])
            },
            24
        );
        const detailHiddenGems = await refineStrictHiddenGems(detailHiddenGemCandidates, 10);
        if (!isCurrentRequest()) return;
        displayDetailHiddenGems(detailHiddenGems);
    } catch (err) {
        if (!isCurrentRequest()) return;
        console.error(err);
        const detailsWereVisible = !movieDetails.classList.contains('hidden');
        if (detailsWereVisible) return; // only an optional section failed
        closeMovieDetails();
        showNotification(ui('Film detayları yüklenirken bir hata oluştu.', 'An error occurred while loading movie details.'), 'error');
        if (!movieGrid.children.length) fetchPopularMovies();
    } finally {
        if (isCurrentRequest()) showLoading(false);
    }
}

// Custom Lists
let pendingListMovie = null;

function createList(name) {
    if (!currentUser) return;
    currentUser.customLists.push({
        id: String(Date.now()),
        name,
        movies: [],
        createdAt: new Date().toISOString()
    });
    persistCurrentUserData();
    showNotification(ui('Liste oluşturuldu!', 'List created!'));
}

function addToList(listId, movie) {
    if (!currentUser) return;
    const list = currentUser.customLists.find(l => String(l.id) === String(listId));
    if (list && !list.movies.find(m => m.id === movie.id)) {
        list.movies.push(compactMovie(movie));
        persistCurrentUserData();
        showNotification(ui('Listeye eklendi!', 'Added to list!'));
    }
}

function openCustomLists(movie = null) {
    if (!currentUser) {
        showNotification(ui('Önce giriş yapmalısınız!', 'Please sign in first!'), 'error');
        showModal(loginModal);
        return;
    }
    pendingListMovie = movie;
    renderCustomLists();
    showModal(customListsModal);
}

function handleCreateList(event) {
    event.preventDefault();
    const name = newListName.value.trim();
    if (!name) return;
    createList(name);
    newListName.value = '';
    renderCustomLists();
}

function renderCustomLists() {
    if (!customListsGrid || !customListsHint || !currentUser) return;
    const lists = currentUser.customLists || [];
    customListsHint.textContent = pendingListMovie
        ? ui(`“${pendingListMovie.title}” filmini eklemek istediğin listeyi seç.`, `Choose a list for “${pendingListMovie.title}”.`)
        : ui('Listelerini açmak için karta tıkla.', 'Select a card to open a list.');
    customListsGrid.replaceChildren();
    if (!lists.length) {
        customListsGrid.innerHTML = `<p class="comments-status">${ui('Henüz özel listen yok.', 'You do not have a custom list yet.')}</p>`;
        return;
    }
    lists.forEach(list => {
        const card = document.createElement('div');
        card.className = 'custom-list-card';
        const copy = document.createElement('div');
        const title = document.createElement('strong');
        title.textContent = list.name;
        const count = document.createElement('span');
        count.textContent = ui(`${list.movies.length} film`, `${list.movies.length} movies`);
        copy.append(title, count);
        const action = document.createElement('button');
        action.className = 'btn-primary';
        action.type = 'button';
        action.textContent = pendingListMovie ? ui('Ekle', 'Add') : ui('Aç', 'Open');
        action.addEventListener('click', () => {
            if (pendingListMovie) {
                addToList(list.id, pendingListMovie);
                pendingListMovie = null;
                renderCustomLists();
            } else {
                hideModal(customListsModal);
                sectionTitle.innerHTML = `<span class="highlight">${escapeHTML(list.name)}</span>`;
                displayMovies(list.movies);
                document.getElementById('results')?.scrollIntoView({ behavior: 'smooth' });
            }
        });
        card.append(copy, action);
        customListsGrid.appendChild(card);
    });
}

function closeMovieDetails() {
    detailsRequestId++;
    removeMovieFromUrl();
    document.title = defaultDocumentTitle();
    loading.classList.add('hidden');
    document.body.classList.remove('details-mode');
    movieDetails.style.removeProperty('--detail-backdrop');
    movieDetails.classList.add('hidden');
    delete trailerContainer.dataset.videoKey;
    trailerContainer.innerHTML = ''; // Stop video
    const stremioContainer = document.getElementById('stremioContainer');
    if (stremioContainer) stremioContainer.innerHTML = '';
    const watchProvidersContainer = document.getElementById('watchProvidersContainer');
    if (watchProvidersContainer) watchProvidersContainer.replaceChildren();
    renderCredits(null);
    renderKeywords(null);
    renderTmdbReviews(null);
    renderPublicLists(null);
    if (collectionGrid) collectionGrid.replaceChildren();
    collectionSection?.classList.add('hidden');
    similarGrid.innerHTML = '';
    hideDetailHiddenGems();
    sectionTitle.classList.remove('hidden');
    movieGrid.classList.remove('hidden');
    restoreHiddenGemsVisibility();
}

function createRelatedMovieCard(movie, onSelect = null) {
    const card = document.createElement('div');
    card.className = 'movie-card';
    const posterPath = movie.poster_path ? `${IMAGE_BASE_URL}${movie.poster_path}` : null;
    const rating = movie.vote_average ? movie.vote_average.toFixed(1) : 'N/A';
    const date = movie.release_date ? movie.release_date.split('-')[0] : '';
    const safeTitle = escapeHTML(movie.title || ui('Başlıksız Film', 'Untitled Movie'));
    const posterHTML = posterPath
        ? `<img src="${posterPath}" alt="${safeTitle}" class="poster-image" loading="lazy">`
        : `<div class="placeholder-poster"><i class="ph ph-film-strip" aria-hidden="true"></i></div>`;
    const hiddenGemBadgeHTML = movie.isHiddenGem
        ? `<div class="hidden-gem-badge">${ui('Saklı cevher', 'Hidden gem')}</div>`
        : '';
    card.innerHTML = `
        <div class="poster-container">
            <div class="rating-badge"><span>TMDb</span> ${rating}</div>
            ${posterHTML}
            ${hiddenGemBadgeHTML}
        </div>
        <div class="movie-info">
            <div class="movie-title" title="${safeTitle}">${safeTitle}</div>
            <div class="movie-date">${date}</div>
        </div>
    `;
    card.addEventListener('click', () => {
        if (onSelect) {
            onSelect(movie);
        } else {
            showMovieDetails(movie.id);
            window.scrollTo({ top: 0, behavior: 'smooth' });
        }
    });
    return card;
}

function displayCollectionMovies(collectionData, currentMovieId) {
    if (!collectionSection || !collectionGrid || !collectionTitle || !collectionName) return;
    collectionGrid.replaceChildren();
    collectionSection.classList.add('hidden');

    const collectionMovies = Array.isArray(collectionData?.parts)
        ? collectionData.parts
            .filter(movie => movie.id !== currentMovieId)
            .sort((a, b) => {
                if (!a.release_date) return 1;
                if (!b.release_date) return -1;
                return a.release_date.localeCompare(b.release_date);
            })
        : [];
    if (!collectionMovies.length) return;

    collectionTitle.textContent = ui('Serinin Diğer Filmleri', 'More from the Franchise');
    collectionName.textContent = collectionData.name || '';
    collectionMovies.forEach(movie => collectionGrid.appendChild(createRelatedMovieCard(movie)));
    collectionSection.classList.remove('hidden');
}

function displaySimilarMovies(movies) {
    similarGrid.replaceChildren();
    if (movies.length === 0) {
        const empty = document.createElement('p');
        empty.className = 'related-movies-empty';
        empty.textContent = ui('Benzer film bulunamadı.', 'No similar movies found.');
        similarGrid.appendChild(empty);
        return;
    }
    movies.forEach(movie => similarGrid.appendChild(createRelatedMovieCard(movie)));
}

async function fetchRelatedMovieCandidates(sourceMovie) {
    const movieId = sourceMovie.id;
    const movieTitle = sourceMovie.title || sourceMovie.original_title || ui('seçtiğin film', 'your selection');
    // Page 1 of ['recommendations', 'similar'] already came with the details;
    // page 2 adds most of the lesser-known candidates for hidden gems.
    const relatedFromDetails = ['recommendations', 'similar']
        .flatMap(endpoint => sourceMovie[endpoint]?.results || []);
    const requests = ['recommendations', 'similar']
        .filter(endpoint => (sourceMovie[endpoint]?.total_pages || 0) >= 2)
        .map(endpoint => tmdbGet(`/movie/${movieId}/${endpoint}`, { page: 2 }, { ttl: 6 * HOUR })
            .then(data => data.results || [])
            .catch(error => {
                console.warn(`Related movie request failed (${endpoint}, page 2):`, error);
                return [];
            }));
    const genreIds = (sourceMovie.genres || []).slice(0, 2).map(genre => genre.id).filter(Boolean);
    const keywordIds = (sourceMovie.keywords?.keywords || []).slice(0, 4).map(keyword => keyword.id).filter(Boolean);
    if (genreIds.length || keywordIds.length) {
        [1, 2].forEach(page => requests.push(
            tmdbGet('/discover/movie', {
                sort_by: 'vote_average.desc',
                include_adult: 'false',
                'vote_count.gte': 30,
                'vote_count.lte': 2500,
                with_genres: genreIds.join(','),
                with_keywords: keywordIds.join('|'),
                page
            })
                .then(data => data.results || [])
                .catch(error => {
                    console.warn(`Hidden gem discover request failed (page ${page}):`, error);
                    return [];
                })
        ));
    }
    const reason = ui(`${movieTitle} benzeri`, `Similar to ${movieTitle}`);
    const uniqueMovies = new Map();
    [relatedFromDetails, ...(await Promise.all(requests))].flat().forEach(movie => {
        if (!movie?.id || movie.id === movieId || uniqueMovies.has(movie.id)) return;
        uniqueMovies.set(movie.id, {
            ...movie,
            recommendationReasons: [reason],
            recommendationMatchCount: 1
        });
    });
    return [...uniqueMovies.values()];
}

const MAJOR_STUDIO_PATTERN = /\b(disney|warner|marvel|dc entertainment|dc studios|paramount|universal|20th century|sony pictures|columbia pictures|lucasfilm|pixar|dreamworks|bbc|toei|nickelodeon|cartoon network)\b/i;
const HIDDEN_GEM_BATCH_SIZE = 6;

// Whether a movie is small enough to be a hidden gem (no franchise, no major
// studio, modest budget and revenue). The answer is kept for 7 days on this
// device, so each movie is checked once instead of on every visit.
async function isStrictHiddenGem(movie) {
    const cacheKey = `hidden-gem:${movie.id}`;
    const cached = jsonClient.recall(cacheKey, { persist: true });
    if (cached !== undefined) return cached;
    try {
        const details = await tmdbGet(`/movie/${movie.id}`, {}, { ttl: 6 * HOUR, language: false });
        const belongsToFranchise = Boolean(details.belongs_to_collection?.id);
        const knownBudget = Number(details.budget || 0);
        const knownRevenue = Number(details.revenue || 0);
        const majorStudioProduction = (details.production_companies || [])
            .some(company => MAJOR_STUDIO_PATTERN.test(company.name || ''));
        const verdict = !(belongsToFranchise || majorStudioProduction || knownBudget >= 15000000 || knownRevenue >= 40000000);
        jsonClient.remember(cacheKey, verdict, 7 * DAY, { persist: true });
        return verdict;
    } catch (error) {
        console.warn(`Strict hidden gem validation failed (${movie.id}):`, error);
        return false;
    }
}

// Checks candidates in small batches and stops once enough have passed,
// instead of requesting details for all 24 candidates up front.
async function refineStrictHiddenGems(movies, limit = 10) {
    const candidates = movies.slice(0, 24);
    const accepted = [];
    for (let start = 0; start < candidates.length && accepted.length < limit; start += HIDDEN_GEM_BATCH_SIZE) {
        const batch = candidates.slice(start, start + HIDDEN_GEM_BATCH_SIZE);
        const verdicts = await Promise.all(batch.map(isStrictHiddenGem));
        batch.forEach((movie, index) => {
            if (verdicts[index]) accepted.push(movie);
        });
    }
    return accepted.slice(0, limit);
}

function hideDetailHiddenGems() {
    detailHiddenGemsSection?.classList.add('hidden');
    detailHiddenGemsGrid?.replaceChildren();
}

function displayDetailHiddenGems(movies) {
    hideDetailHiddenGems();
    if (!detailHiddenGemsSection || !detailHiddenGemsGrid || movies.length === 0) return;
    movies.forEach(movie => detailHiddenGemsGrid.appendChild(createRelatedMovieCard(movie)));
    detailHiddenGemsSection.classList.remove('hidden');
}

function showLoading(isLoading) {
    if (isLoading) {
        loading.classList.remove('hidden');
        movieGrid.classList.add('hidden');
        hiddenGemsSection?.classList.add('hidden');
    } else {
        loading.classList.add('hidden');
        // Only show grid if we're NOT in details mode
        if (!document.body.classList.contains('details-mode') && errorDiv.classList.contains('hidden')) {
            movieGrid.classList.remove('hidden');
            restoreHiddenGemsVisibility();
        }
    }
}

// Hidden gems stay in the DOM while details are open, so going back shows the
// same results; only their visibility follows the results grid.
function restoreHiddenGemsVisibility() {
    if (!hiddenGemsSection || !hiddenGemsGrid) return;
    const resultsVisible = !document.body.classList.contains('details-mode') && !movieGrid.classList.contains('hidden');
    hiddenGemsSection.classList.toggle('hidden', !(resultsVisible && hiddenGemsGrid.children.length));
}

function showError(message) {
    if (message) {
        errorDiv.textContent = localizeRuntimeText(message);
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
