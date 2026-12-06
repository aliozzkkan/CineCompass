<p align="center">
  <img src="docs/banner.png" alt="CineCompass" width="720">
</p>

<p align="center">
  <strong>O an tam aradığın filmi bul.</strong><br>
  Ayrıntılı alt tür filtreleri, açıklanabilir kişisel öneriler ve İngilizce/Türkçe arayüze sahip açık kaynaklı bir film keşif uygulaması.
</p>

<p align="center">
  <a href="https://cinecompass.appnor.io/"><strong>Canlı demo</strong></a> ·
  <a href="https://aliozzkkan.github.io/CineCompass/">GitHub Pages yansısı</a> ·
  <a href="#kurulum">Kurulum</a> ·
  <a href="CONTRIBUTING.md">Katkı</a> ·
  <a href="README.md">English</a>
</p>

---

## Özellikler

- **Detaylı keşif:** 10 ana kategori ve 94 tema. Psikolojik korkudan folk korkuya, zaman yolculuğundan cyberpunk, politik casusluk ve uzay operasına kadar sonuçları daraltın.
- **Zevk profili:** 3–12 alt tür seçin; yüksek puanlar olumlu, düşük puanlar olumsuz sinyal sayılır, yakın zamanda görülen filmler daha az tekrarlanır.
- **Hibrit öneri motoru:** TMDb önerilerini zevk profili, puanlar, izleme listesi, geçmiş, içerik benzerliği ve çeşitlilik kurallarıyla birlikte sıralar.
- **Açıklanabilir öneriler:** Her kart hangi tercihinizle eşleştiğini gösterir.
- **Saklı cevherler:** Yüksek eşleşmeli, kaliteli ve daha az bilinen filmler.
- **Zengin film sayfaları:** Oyuncu ve ekip, anahtar kelimeler, TMDb yorumları ve listeleri, fragmanlar, seriler, benzer filmler, IMDb / Rotten Tomatoes / Metacritic puanları (isteğe bağlı) ve bölgenize göre izleme platformları.
- **Hesap ve senkronizasyon:** Appwrite Auth ile kayıt; izleme listesi, puanlar, geçmiş, özel listeler ve zevk profili cihazlar arasında taşınır.
- **İki dilli arayüz:** İngilizce ve Türkçe. İlk ziyarette tarayıcı dili kullanılır, istediğiniz an değiştirebilirsiniz; film verileri ve izleme bölgesi (ABD / TR) de dille birlikte değişir.
- **PWA:** Ana ekrana veya masaüstüne yüklenebilir, çevrimdışı önbellek desteği vardır.
- **Derleme adımı yok:** Saf HTML, CSS ve ES modülleri.

## Kurulum

1. Depoyu klonlayın ve örnek yapılandırmayı kopyalayın:

    ```bash
    git clone https://github.com/aliozzkkan/CineCompass.git
    cd CineCompass
    cp config.local.example.js config.local.js
    ```

2. `config.local.js` dosyasına ücretsiz [TMDb API anahtarınızı](https://www.themoviedb.org/settings/api) yazın:

    ```js
    window.CINECOMPASS_CONFIG = {
        tmdbApiKey: 'TMDB_API_ANAHTARINIZ'
    };
    ```

3. Klasörü herhangi bir statik sunucuyla açın:

    ```bash
    npx serve .
    ```

`*.local.js` dosyaları Git tarafından yok sayılır.

**İsteğe bağlı:** IMDb, Rotten Tomatoes ve Metacritic puanları için `ratings.local.example.js` dosyasını `ratings.local.js` olarak kopyalayıp bir [OMDb](https://www.omdbapi.com/apikey.aspx) anahtarı ekleyin. Hesap, senkronizasyon ve yorumlar için Appwrite kurulumu [İngilizce README](README.md#optional-accounts-sync-and-comments-appwrite) içinde adım adım anlatılmıştır.

## Testler

```bash
npm test
TMDB_API_KEY="anahtarınız" npm run test:integration
npm run test:all
```

## GitHub Pages'e yayınlama

`main` dalına yapılan her gönderimde GitHub Actions testleri çalıştırır, `dist/` klasörünü üretir ve GitHub Pages'e yayınlar. Kendi kopyanız için gerekli ayarlar ve secret listesi [İngilizce README](README.md#deploying-your-own-copy-to-github-pages) içindedir.

## Lisans

CineCompass [MIT Lisansı](LICENSE) ile yayınlanmıştır.

Bu ürün TMDB API'sini kullanır ancak TMDB tarafından onaylanmış veya sertifikalandırılmış değildir.
