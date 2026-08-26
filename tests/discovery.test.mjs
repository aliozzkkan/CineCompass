import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const appSource = await readFile(new URL('../app.js', import.meta.url), 'utf8');
const indexSource = await readFile(new URL('../index.html', import.meta.url), 'utf8');
const manifestSource = await readFile(new URL('../manifest.json', import.meta.url), 'utf8');
const appwriteSource = await readFile(new URL('../appwrite-service.js', import.meta.url), 'utf8');

test('detaylı keşif arayüzü gerekli kontrollere sahip', () => {
    for (const id of [
        'discoveryCategories',
        'discoveryThemes',
        'applyDeepDiscoveryBtn',
        'clearDeepDiscoveryBtn'
    ]) {
        assert.match(indexSource, new RegExp(`id=["']${id}["']`));
    }
});

test('seçilen FilmÖneri pusula logosu header, favicon ve PWA alanlarında kullanılıyor', () => {
    assert.match(indexSource, /assets\/filmoneri-logo-horizontal\.png/);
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
    assert.match(appSource, /\/search\/keyword\?/);
    assert.match(appSource, /\/discover\/movie\?/);
    assert.match(appSource, /with_keywords=/);
    assert.match(appSource, /with_genres=/);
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
    assert.match(appSource, /\/watch\/providers\?api_key=/);
    assert.match(appSource, /currentLanguage === 'en' \? 'US' : 'TR'/);
    assert.match(appSource, /providerData\?\.results\?\.\[regionCode\]/);
    assert.match(appSource, /www\.justwatch\.com\/\$\{currentLanguage === 'en' \? 'us' : 'tr'\}/);
    assert.match(appSource, /renderWatchProviders/);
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
