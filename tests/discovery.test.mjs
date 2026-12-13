import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const appSource = await readFile(new URL('../app.js', import.meta.url), 'utf8');
const indexSource = await readFile(new URL('../index.html', import.meta.url), 'utf8');
const manifestSource = await readFile(new URL('../manifest.json', import.meta.url), 'utf8');
const appwriteSource = await readFile(new URL('../appwrite-service.js', import.meta.url), 'utf8');
const serviceWorkerSource = await readFile(new URL('../sw.js', import.meta.url), 'utf8');
const styleSource = await readFile(new URL('../style.css', import.meta.url), 'utf8');
const clientSource = await readFile(new URL('../tmdb-client.js', import.meta.url), 'utf8');

test('detaylı keşif arayüzü gerekli kontrollere sahip', () => {
    for (const id of [
        'discoveryCategories',
        'discoveryThemes',
        'applyDeepDiscoveryBtn',
        'searchSelectedFiltersBtn',
        'clearDeepDiscoveryBtn'
    ]) {
        assert.match(indexSource, new RegExp(`id=["']${id}["']`));
    }
});

test('aktif filtre satırındaki arama düğmesi seçili filtrelerle keşfi çalıştırıyor', () => {
    assert.match(indexSource, /id=["']searchSelectedFiltersBtn["']/);
    assert.match(appSource, /searchSelectedFiltersBtn\.classList\.toggle\('hidden', !hasActiveFilter\)/);
    assert.match(appSource, /searchSelectedFiltersBtn\.addEventListener\('click', applyDeepDiscovery\)/);
    assert.match(appSource, /'Filtrelerle Ara', 'Search Filters'/);
});

test('izleme listesi yenileme gerektirmeden kapanıp ana sayfaya dönebiliyor', () => {
    assert.match(appSource, /if \(activeResultsView === 'watchlist'\) showHomeView\(\)/);
    assert.match(appSource, /homeLinks\.forEach[\s\S]*showHomeView\(\)/);
    assert.match(appSource, /window\.addEventListener\('popstate'/);
    assert.match(appSource, /homepageMovies\.length/);
});

test('seçilen CineCompass pusula logosu header, favicon ve PWA alanlarında kullanılıyor', () => {
    assert.match(indexSource, /assets\/cinecompass-logo-horizontal\.png/);
    assert.match(indexSource, /assets\/icons\/favicon-32\.png/);
    assert.match(indexSource, /assets\/icons\/apple-touch-icon\.png/);
    assert.match(manifestSource, /assets\/icons\/icon-192x192\.png/);
    assert.match(manifestSource, /assets\/icons\/icon-512x512\.png/);
    assert.match(manifestSource, /"purpose": "any maskable"/);
});

test('kullanıcı parolaları localStorage yerine Appwrite Auth ile yönetiliyor', () => {
    assert.match(indexSource, /appwrite@26\.2\.0/);
    assert.match(indexSource, /appwrite\.local\.js/);
    assert.match(appSource, /loginAccount/);
    assert.match(appSource, /registerAccount/);
    assert.match(appSource, /getCurrentAccount/);
    assert.match(appSource, /scrubLegacyAuthStorage/);
    assert.match(appSource, /password: _removedPassword/);
    assert.doesNotMatch(appSource, /u\.password/);
    assert.match(appwriteSource, /createEmailPasswordSession/);
    assert.match(appwriteSource, /deleteSession\(\{ sessionId: 'current' \}\)/);
});

test('üyelik özellikleri Appwrite e-posta doğrulaması tamamlanana kadar kapalı tutuluyor', () => {
    assert.match(indexSource, /id=["']verificationModal["']/);
    assert.match(indexSource, /id=["']resendVerificationBtn["']/);
    assert.match(appwriteSource, /createEmailVerification/);
    assert.match(appwriteSource, /updateEmailVerification/);
    assert.match(appSource, /accountUser\?\.emailVerification/);
    assert.match(appSource, /processEmailVerificationCallback/);
    assert.match(appSource, /if \(!accountUser\.emailVerification\)/);
});

test('kullanıcı verileri ve yorumlar Appwrite TablesDB ile saklanıyor', () => {
    assert.match(appwriteSource, /new sdk\.TablesDB/);
    assert.match(appwriteSource, /upsertRow/);
    assert.match(appwriteSource, /listRows/);
    assert.match(appwriteSource, /createRow/);
    assert.match(appwriteSource, /sdk\.Permission\.read\(sdk\.Role\.user/);
    assert.match(appwriteSource, /sdk\.Permission\.read\(sdk\.Role\.any\(\)\)/);
    assert.match(appSource, /hydrateUserState/);
    assert.match(appSource, /USER_STATE_SYNC_DELAY = 500/);
    assert.match(appSource, /currentUser\.tasteProfile/);
    assert.match(appSource, /currentUser\.customLists/);
    assert.match(indexSource, /id=["']customListsModal["']/);
    assert.match(indexSource, /id=["']addToCustomListBtn["']/);
});

test('zevk profili ve kişisel öneri kontrolleri mevcut', () => {
    for (const id of [
        'tasteProfileBtn',
        'personalizedCtaBtn',
        'tasteProfileModal',
        'tasteCategoryTabs',
        'tasteThemeGrid',
        'saveTasteProfileBtn'
    ]) {
        assert.match(indexSource, new RegExp(`id=["']${id}["']`));
    }

    assert.match(appSource, /TASTE_PROFILE_KEY/);
    assert.match(appSource, /MIN_TASTE_SELECTIONS = 3/);
    assert.match(appSource, /MAX_TASTE_SELECTIONS = 12/);
    assert.match(appSource, /recommendationReasons/);
    assert.match(appSource, /rankHybridRecommendations/);
    const visibleBannerPosition = indexSource.indexOf('class="personalized-discovery-banner"');
    const hiddenLegacyControlsPosition = indexSource.indexOf('class="legacy-filter-controls visually-hidden"');
    assert.ok(visibleBannerPosition >= 0 && visibleBannerPosition < hiddenLegacyControlsPosition);
    assert.match(indexSource, /KİŞİSEL ÖNERİLER · SAKLI CEVHERLER/);
});

test('yeni kişisel öneri arayüzü eski önbellekten etkilenmiyor', () => {
    assert.match(indexSource, /app\.js\?v=28/);
    assert.match(indexSource, /style\.css\?v=25/);
    assert.match(appSource, /recommendation-engine\.js\?v=21/);
    assert.match(serviceWorkerSource, /cinecompass-v28/);
});

test('ana sayfa akışı kaydırdıkça sınırlı ve tekrarsız yükleniyor', () => {
    assert.match(indexSource, /id="homeFeedSentinel"/);
    assert.match(indexSource, /id="homeFeedMoreBtn"/);
    assert.match(appSource, /new IntersectionObserver/);
    assert.match(appSource, /HOME_FEED_AUTO_PAGE_LIMIT = 10/);
    assert.match(appSource, /homeFeed\.seenIds\.has\(movie\.id\)/);
    assert.doesNotMatch(appSource.slice(appSource.indexOf('async function loadNextHomeFeedPage'), appSource.indexOf('homeFeedMoreBtn?.addEventListener')), /omdbapi/);
});

test('ana keşif kategorileri korunuyor', () => {
    for (const category of [
        'Korku',
        'Bilim Kurgu',
        'Gerilim',
        'Fantastik',
        'Suç',
        'Komedi',
        'Dram',
        'Macera',
        'Animasyon'
    ]) {
        assert.ok(appSource.includes(`label: '${category}'`), `${category} kategorisi bulunamadı`);
    }
});

test('açılır alt tür paneli ve gelişmiş filtreler mevcut', () => {
    for (const id of [
        'discoveryPopover',
        'themeSearchInput',
        'activeFilters',
        'ratingFilter',
        'yearStartFilter',
        'yearEndFilter',
        'runtimeFilter'
    ]) {
        assert.match(indexSource, new RegExp(`id=["']${id}["']`));
    }

    assert.ok(appSource.includes("id: 'spy', label: 'Casusluk'"));
    assert.match(appSource, /renderActiveFilters/);
    assert.match(appSource, /with_runtime\.lte/);
    assert.match(appSource, /primary_release_date\.gte/);
    assert.match(appSource, /primary_release_date\.lte/);
});

test('korku ve bilim kurgu alt temaları korunuyor', () => {
    for (const theme of [
        'psychological-horror',
        'folk-horror',
        'body-horror',
        'time-travel',
        'space-exploration',
        'cyberpunk',
        'parallel-universe'
    ]) {
        assert.ok(appSource.includes(`['${theme}'`), `${theme} teması bulunamadı`);
    }
});

test('detaylı keşif TMDb discover ve keyword uçlarını kullanıyor', () => {
    assert.match(appSource, /'\/search\/keyword'/);
    assert.match(appSource, /\/discover\/movie\?/);
    assert.match(appSource, /with_keywords=/);
    assert.match(appSource, /with_genres=/);
});

test('kişisel önerilerin altında saklı cevherler bölümü bulunuyor', () => {
    assert.match(indexSource, /id="hiddenGemsSection"/);
    assert.match(indexSource, /id="hiddenGemsGrid"/);
    assert.match(appSource, /rankHiddenGemRecommendations/);
    assert.match(appSource, /vote_average\.desc/);
});

test('film detayında seçilen filme benzer saklı cevherler bulunuyor', () => {
    assert.match(indexSource, /id="detailHiddenGemsSection"/);
    assert.match(indexSource, /id="detailHiddenGemsGrid"/);
    assert.match(indexSource, /BENZER SAKLI CEVHERLER/);
    assert.match(appSource, /fetchRelatedMovieCandidates/);
    assert.match(appSource, /\['recommendations', 'similar'\]\s*\.flatMap\(endpoint => sourceMovie\[endpoint\]\?\.results/);
    assert.match(appSource, /'vote_count\.lte': 2500/);
    assert.match(appSource, /with_keywords/);
    assert.match(appSource, /refineStrictHiddenGems/);
    assert.match(appSource, /belongs_to_collection/);
    assert.match(appSource, /knownBudget >= 15000000/);
    assert.match(appSource, /knownRevenue >= 40000000/);
    assert.match(appSource, /majorStudioProduction/);
    assert.match(appSource, /warner\|marvel\|dc entertainment/);
    assert.match(appSource, /displayDetailHiddenGems\(detailHiddenGems\)/);
});

test('farklı kategorilerdeki seçimler korunup birlikte sorgulanıyor', () => {
    assert.match(appSource, /getDiscoverySelectionKey/);
    assert.match(appSource, /getSelectedDiscoveryPreferences/);
    assert.match(appSource, /genreExpression/);
    assert.match(appSource, /keywordExpression/);
    assert.match(appSource, /join\(','\)/);
    assert.doesNotMatch(
        appSource.match(/function selectDiscoveryCategory[\s\S]*?\n\}/)?.[0] || '',
        /selectedDiscoveryThemes\.clear/
    );
});

test('film kartları ve detay ekranı dış puan kaynaklarını içeriyor', () => {
    for (const id of ['externalRatingsGrid', 'externalLinks']) {
        assert.match(indexSource, new RegExp(`id=["']${id}["']`));
    }
    assert.match(appSource, /www\.themoviedb\.org\/movie/);
    assert.match(appSource, /www\.imdb\.com\/title/);
    assert.match(appSource, /Rotten Tomatoes/);
    assert.match(appSource, /Metacritic/);
    assert.match(appSource, /OMDB_API_KEY/);
});

test('film detayında dile göre Türkiye veya ABD izleme sağlayıcıları gösteriliyor', () => {
    assert.match(indexSource, /id=["']watchProvidersContainer["']/);
    assert.match(appSource, /append_to_response: 'credits,keywords,lists,videos,watch\/providers,recommendations,similar'/);
    assert.match(appSource, /const providersData = movie\['watch\/providers'\]/);
    assert.match(appSource, /currentLanguage === 'en' \? 'US' : 'TR'/);
    assert.match(appSource, /providerData\?\.results\?\.\[regionCode\]/);
    assert.match(appSource, /www\.justwatch\.com\/\$\{currentLanguage === 'en' \? 'us' : 'tr'\}/);
    assert.match(appSource, /renderWatchProviders/);
});

test('koleksiyona bağlı filmler ayrı seri bölümünde gösteriliyor', () => {
    for (const id of ['collectionSection', 'collectionTitle', 'collectionName', 'collectionGrid']) {
        assert.match(indexSource, new RegExp(`id=["']${id}["']`));
    }
    assert.match(appSource, /belongs_to_collection\?\.id/);
    assert.match(appSource, /\/collection\/\$\{movie\.belongs_to_collection\.id\}/);
    assert.match(appSource, /movie\.id !== currentMovieId/);
    assert.match(appSource, /displayCollectionMovies/);
    assert.match(appSource, /Serinin Diğer Filmleri/);
    assert.match(appSource, /More from the Franchise/);
});

test('film detayında oyuncular, ekip, anahtar kelimeler, TMDb yorumları ve açık listeler bulunuyor', () => {
    for (const id of [
        'creditsSection', 'crewHighlights', 'castGrid', 'keywordsSection', 'keywordList',
        'tmdbReviewsSection', 'tmdbReviewsList', 'publicListsSection', 'publicListsGrid'
    ]) {
        assert.match(indexSource, new RegExp(`id=["']${id}["']`));
    }
    assert.match(appSource, /append_to_response: 'credits,keywords,lists,/);
    assert.match(appSource, /renderCredits\(movie\.credits\)/);
    assert.match(appSource, /renderKeywords\(movie\.keywords\)/);
    assert.match(appSource, /tmdbGet\(`\/movie\/\$\{movie\.id\}\/reviews`, \{\}, \{ ttl: 6 \* HOUR, language: false \}\)/);
    assert.match(appSource, /renderTmdbReviews\(reviewsData\)/);
    assert.match(appSource, /renderPublicLists\(movie\.lists\)/);
    assert.match(appSource, /themoviedb\.org\/person\/\$\{person\.id\}/);
    assert.match(appSource, /themoviedb\.org\/list\/\$\{list\.id\}/);
});

test('oyuncu kartı site içi filmografi penceresini açıyor', () => {
    for (const id of ['personModal', 'personName', 'personBiography', 'personTmdbLink', 'personMoviesGrid']) {
        assert.match(indexSource, new RegExp(`id=["']${id}["']`));
    }
    assert.match(appSource, /openPersonDetails\(person\.id\)/);
    assert.match(appSource, /tmdbGet\(`\/person\/\$\{personId\}`, \{ append_to_response: 'movie_credits' \}/);
    assert.match(appSource, /person\.movie_credits\?\.cast/);
    assert.match(appSource, /createRelatedMovieCard\(movie, selectedMovie =>/);
});

test('İngilizce dil modu arayüzü ve TMDb görsel içeriğini en-US ile yeniliyor', () => {
    assert.match(appSource, /window\.location\.reload\(\)/);
    assert.match(appSource, /currentLanguage === 'en' \? 'en-US' : 'tr-TR'/);
    assert.match(appSource, /language=\$\{tmdbLanguage\(\)\}/);
    assert.match(appSource, /'Geçmişim': 'History'/);
    assert.match(appSource, /'İZLEME LİSTEMDE', 'IN MY WATCHLIST'/);
    assert.match(appSource, /Where to Watch in the United States/);
});

test('Türkçe ve İngilizce arayüz modu TMDb içeriğinin dilini de değiştiriyor', () => {
    assert.match(indexSource, /id=["']languageToggleBtn["']/);
    assert.match(appSource, /LANGUAGE_KEY = 'filmOneri_language'/);
    assert.match(appSource, /currentLanguage === 'en' \? 'en-US' : 'tr-TR'/);
    assert.match(appSource, /language=\$\{tmdbLanguage\(\)\}/);
    assert.match(appSource, /applyStaticTranslations/);
});

test('film seçildiğinde yalnızca seçilen filmin tam sayfa görünümü açılıyor', () => {
    assert.match(appSource, /document\.body\.classList\.add\('details-mode'\)/);
    assert.match(appSource, /document\.body\.classList\.remove\('details-mode'\)/);
    assert.match(appSource, /--detail-backdrop/);
});

test('YouTube fragmanı kimlik bilgisi ve hata geri dönüşüyle sayfada oynatılıyor', () => {
    assert.match(indexSource, /name="referrer" content="strict-origin-when-cross-origin"/);
    assert.match(appSource, /youtube\.com\/embed/);
    assert.match(appSource, /referrerpolicy="strict-origin-when-cross-origin"/);
    assert.match(appSource, /playsinline=1/);
    assert.match(appSource, /widget_referrer=/);
    assert.match(appSource, /\[101, 150, 153\]/);
    assert.match(appSource, /renderTrailerEmbedFallback/);
});

test('YouTube fragmanı detay içeriğinin genişliğini aşmıyor', () => {
    assert.match(styleSource, /\.trailer-container\s*\{[^}]*max-width:\s*760px/);
});

test('arama önerisine tıklamak ve arama yapmak seçilen filmin detayını açıyor', () => {
    const suggestionsFunction = appSource.match(/function displaySuggestions[\s\S]*?\n\}/)?.[0] || '';
    const searchFunction = appSource.match(/async function searchAndRecommend[\s\S]*?\n\}/)?.[0] || '';
    assert.match(suggestionsFunction, /showMovieDetails\(movie\.id\)/);
    assert.doesNotMatch(suggestionsFunction, /getRecommendations\(movie\.id/);
    assert.match(searchFunction, /showMovieDetails\(bestMatch\.id\)/);
});

test('hibrit sıralama kullanıcı davranışı ve çeşitlilik katmanını kullanıyor', () => {
    assert.match(appSource, /buildUserSignals\(currentUser\)/);
    assert.match(appSource, /rankHybridRecommendations/);
    assert.match(appSource, /fetchBehavioralRecommendationGroups/);
    assert.match(appSource, /diversifyRecommendations/);
});

test('izleme listesi düğmesi her tıklamada güncel durumu okuyor', () => {
    assert.match(appSource, /watchlistBtn\.onclick = \(\) => \{[\s\S]*?if \(isInWatchlist\(movie\.id\)\)/);
    assert.doesNotMatch(appSource, /if \(inList\) \{\s*removeFromWatchlist/);
});

test('arama önerileri film adını kaçışlı basıyor', () => {
    assert.match(appSource, /const safeTitle = escapeHTML\(movie\.title\);\s*item\.innerHTML/);
    assert.doesNotMatch(appSource, /suggestion-title">\$\{movie\.title\}/);
});

test('film detayı başarısız TMDb yanıtında hata gösteriyor', () => {
    // The shared client throws on a failed status; the details show an error then.
    assert.match(clientSource, /if \(!response\.ok\) \{[\s\S]*?throw error;/);
    assert.match(appSource, /const movie = await tmdbGet\(`\/movie\/\$\{movieId\}`/);
    assert.match(appSource, /closeMovieDetails\(\);\s*showNotification\(ui\('Film detayları yüklenirken bir hata oluştu\.'/);
});

test('service worker yalnızca başarılı yanıtları ve yalnızca uygulama kabuğunu index.html olarak saklıyor', () => {
    assert.match(serviceWorkerSource, /function isAppShellRequest/);
    assert.match(serviceWorkerSource, /if \(response\.ok\) putInCache\(appShell \? '\.\/index\.html' : request, response\)/);
    assert.match(serviceWorkerSource, /request\.method === 'GET' && response\.ok/);
});

test('film detayı paylaşılabilir ?movie= adresiyle açılıyor ve geri dönüş sonuçları koruyor', () => {
    assert.match(appSource, /function getMovieIdFromUrl\(\)/);
    assert.match(appSource, /function pushMovieUrl\(movieId\)/);
    assert.match(appSource, /const sharedMovieId = getMovieIdFromUrl\(\);/);
    assert.match(appSource, /if \(window\.history\.state\?\.cinecompassDetail\) window\.history\.back\(\);\s*else returnToResults\(\);/);
    assert.doesNotMatch(appSource, /} else if \(!searchInput\.value\.trim\(\)\) \{\s*fetchPopularMovies\(\);/);
    assert.match(appSource, /navigator\.clipboard\.writeText\(movieUrl\)/);
});

test('eski film detayı yanıtı yeni seçimin üzerine yazılmıyor', () => {
    assert.match(appSource, /const requestId = \+\+detailsRequestId;/);
    assert.match(appSource, /if \(!isCurrentRequest\(\)\) return;/);
    assert.match(appSource, /function closeMovieDetails\(\) \{\s*detailsRequestId\+\+;/);
});

test('kullanıcı verisi senkronu daha yeni kopyayı koruyor ve kapanışta bekleyeni gönderiyor', () => {
    assert.match(appSource, /storedTime\(remote\.updatedAt\) >= storedTime\(localUser\.updatedAt\)/);
    assert.match(appSource, /if \(!localUser\.tasteProfile\.length && guestTasteProfile\.length\)/);
    assert.match(appSource, /addEventListener\('visibilitychange'[\s\S]*?flushPendingUserStateSync/);
    assert.match(appSource, /localStorage\.removeItem\(getUserDataKey\(signedOutUserId\)\)/);
    assert.match(appSource, /currentUser\.history\.unshift\(\{ \.\.\.compactMovie\(movie\)/);
});

test('canlı TMDb ve OMDb istekleri ortak istemciden geçiyor', () => {
    const liveCode = appSource.slice(0, appSource.indexOf('async function getRecommendations('))
        + appSource.slice(appSource.indexOf('function displaySuggestions('));
    const rawFetches = [...liveCode.matchAll(/await fetch\(|fetch\(`\$\{BASE_URL\}|fetch\(`https:\/\/www\.omdbapi/g)];
    // Only the legacy, hidden filter controls still call fetch directly.
    assert.ok(rawFetches.length <= 2, `raw fetch calls left: ${rawFetches.length}`);
    assert.match(appSource, /const jsonClient = createJsonClient\(/);
    assert.match(appSource, /tmdbGet\('\/search\/keyword', \{ query: keyword, page: 1 \}, \{ ttl: 30 \* DAY, persist: true/);
});

test('saklı cevher kontrolleri önbellekten okunuyor ve küçük gruplar halinde yapılıyor', () => {
    assert.match(appSource, /jsonClient\.recall\(cacheKey, \{ persist: true \}\)/);
    assert.match(appSource, /jsonClient\.remember\(cacheKey, verdict, 7 \* DAY, \{ persist: true \}\)/);
    assert.match(appSource, /accepted\.length < limit; start \+= HIDDEN_GEM_BATCH_SIZE/);
});

test('kişisel öneriler tek tema hatasında çökmüyor ve ana liste saklı cevherleri beklemiyor', () => {
    assert.match(appSource, /return \{ category, theme, movies: \[\], failed: true \};/);
    assert.match(appSource, /if \(resultGroups\.every\(group => group\.failed\)\) throw/);
    assert.match(appSource, /displayMovies\(personalizedMovies\);\s*const personalizedResultsVersion = resultsVersion;/);
});

test('ana sayfa akışı Appwrite oturum kontrolünü beklemeden başlıyor', () => {
    assert.match(appSource, /fetchPopularMovies\(\);\s*\}\s*await initUserSystem\(\);/);
});

test('kullanıcı menüsü kendi düğmesinin altında açılıyor ve hero bölümünde kırpılmıyor', () => {
    assert.match(styleSource, /\.user-menu \{ position: relative; \}/);
    assert.match(styleSource, /\.user-dropdown \{ position: absolute; z-index: \d+;/);
    assert.match(indexSource, /id="loginBtn"[^>]*aria-expanded="false"/);
    assert.match(appSource, /loginBtn\.setAttribute\('aria-expanded', String\(willOpen\)\)/);
});

test('detay sayfasında site başlığı yapışkan çubuk olarak kalıyor ve ana sayfaya dönüş yolu var', () => {
    // The header lives inside .cinema-hero, so the hero must not be hidden on details.
    assert.doesNotMatch(styleSource, /body\.details-mode \.cinema-hero,\s*body\.details-mode \.discovery-shell/);
    assert.match(styleSource, /body\.details-mode \.cinema-hero \{ position: sticky; top: 0;/);
    assert.match(styleSource, /body\.details-mode \.hero-feature \{ display: none; \}/);
    assert.match(indexSource, /<nav class="details-breadcrumb"[\s\S]*?href="#home" class="details-breadcrumb-home"/);
    assert.match(indexSource, /id="detailBreadcrumbTitle"/);
    assert.match(appSource, /detailBreadcrumbTitle\.textContent = movie\.title/);
    assert.match(appSource, /returnToResults\(\{ scrollTarget: document\.getElementById\('discovery'\) \}\)/);
});

test('dar ekranlarda menü, giriş ve Geçmişim mobil menüden erişilebiliyor', () => {
    assert.match(indexSource, /id="mobileMenuBtn"[^>]*aria-expanded="false"/);
    for (const action of ['lists', 'taste', 'history']) assert.match(indexSource, new RegExp(`data-menu-action="${action}"`));
    assert.match(indexSource, /class="mobile-menu-link"><i class="ph ph-house"/);
    assert.match(indexSource, /id="mobileLoginBtn"/);
    assert.match(indexSource, /id="mobileLogoutBtn"/);
    // The menu appears exactly where the main navigation is hidden.
    assert.match(styleSource, /\.primary-nav \{ display: none; \}\.mobile-menu \{ display: block; \}/);
    assert.match(appSource, /mobileLoginBtn\?\.classList\.toggle\('hidden', Boolean\(currentUser\)\)/);
});

test('Geçmişim kullanıcı menüsünden açılıyor ve gizli bağlantı kaldırıldı', () => {
    assert.doesNotMatch(indexSource, /id="historyLink"/);
    assert.match(indexSource, /id="historyMenuBtn"/);
    assert.match(appSource, /function showHistoryView\(\)/);
});

test('dokunmatik ekranlarda görünmez kart bağlantıları kaldırılıyor', () => {
    assert.match(styleSource, /@media \(hover: none\) \{\s*\.quick-source-links \{ display: none; \}/);
    assert.match(styleSource, /@keyframes slideIn/);
    assert.match(styleSource, /@keyframes slideOut/);
});

test('yalnızca avatar görünen dar ekranlarda hesap düğmesinin erişilebilir bir adı var', () => {
    assert.match(appSource, /loginBtn\.setAttribute\('aria-label', currentUser/);
});

test('başlıktaki açılır paneller hero bölümünde kırpılmıyor', () => {
    assert.match(styleSource, /\.cinema-hero\.header-popup-open \{ z-index: \d+; overflow: visible; \}/);
    assert.match(appSource, /const headerPopups = \[userDropdown, mobileMenuPanel, searchSuggestions\]/);
    assert.match(appSource, /cinemaHero\?\.classList\.toggle\('header-popup-open', anyOpen\)/);
});

test('zengin hesap menüsü sayaçları, Puanladıklarım ve ortak eylemleri içeriyor', () => {
    for (const id of ['accountAvatar', 'accountEmail', 'accountWatchlistCount', 'accountRatingsCount', 'accountListsCount', 'accountTasteValue', 'accountLanguageValue']) {
        assert.match(indexSource, new RegExp(`id="${id}"`));
    }
    for (const action of ['watchlist', 'ratings', 'lists', 'history', 'taste', 'language']) {
        assert.match(indexSource, new RegExp(`data-account-action="${action}"`));
    }
    assert.match(appSource, /function showRatingsView\(\)/);
    assert.match(appSource, /function runAccountAction\(action\)/);
    assert.match(appSource, /if \(item\.dataset\.menuAction\) runAccountAction\(item\.dataset\.menuAction\)/);
    assert.match(appSource, /class="user-rating-badge"/);
    assert.match(appSource, /function getUserInitials\(user\)/);
});
