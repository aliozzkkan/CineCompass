# ✨ FilmKeşif — Akıllı Film Öneri Platformu

![FilmKeşif Hero](assets/hero.png)

FilmKeşif, kullanıcıların zevklerine ve o anki ruh hallerine göre en uygun filmleri keşfetmelerini sağlayan modern bir web uygulamasıdır. TMDb API desteği ve özel içerik bazlı algoritması ile Türkiye'nin en kapsamlı film öneri deneyimini sunar.

## 🚀 Özellikler

-   **🤖 Hibrit Öneri Algoritması:** TMDb önerilerini; zevk profili, kullanıcı puanları, izleme listesi, yakın izleme geçmişi, içerik benzerliği ve çeşitlilik kurallarıyla birlikte sıralar.
-   **🎭 Ruh Haline Göre Keşfet:** "Eğlenceli", "Gerilim", "Romantik", "Düşündürücü" veya "Aksiyon" gibi modlara tek tıkla uygun içerikleri bulun.
-   **🧭 Alt Türüne Kadar Keşfet:** 10 ana kategori ve 94 tema arasından seçim yapın. Psikolojik korkudan folk korkuya; zaman yolculuğundan cyberpunk, politik casusluk ve uzay operasına kadar sonuçları ayrıntılı biçimde daraltın.
-   **✦ Zevk Profili:** 3–12 alt tür seçerek kişisel bir profil oluşturun; sistem yüksek puanları olumlu, düşük puanları negatif sinyal olarak kullanır ve yakın zamanda görüntülenen filmlerin tekrarını azaltır.
-   **💡 Açıklanabilir Öneriler:** Film kartlarında önerinin hangi tercihlerinizle eşleştiğini görün.
-   **🔍 Gelişmiş Filtreleme:** Tür, vizyon yılı ve minimum puan kriterlerine göre detaylı arama.
-   **👤 Kullanıcı Sistemi:** Appwrite Auth ile güvenli kayıt, giriş ve kalıcı oturum yönetimi.
-   **⭐ İzleme Listesi & Geçmiş:** Sevdiğiniz filmleri listenize ekleyin ve izlediğiniz içerikleri geçmişinizde görün.
-   **📱 PWA Desteği:** Uygulamayı telefonunuza veya bilgisayarınıza bir uygulama gibi yükleyin, çevrimdışı önbellek desteğiyle daha hızlı erişin.
-   **🎬 Geniş Detaylar:** Oyuncular ve ekip, anahtar kelimeler, TMDb yorumları ve açık listeleri, fragmanlar, serinin diğer filmleri, genel benzer film önerileri, Stremio bağlantısı ve seçili dile göre Türkiye/ABD izleme platformları.
-   **🔗 Sosyal Paylaşım:** Keşfettiğiniz filmleri Twitter veya WhatsApp üzerinden arkadaşlarınızla paylaşın.

## 🛠️ Teknolojiler

-   **Frontend:** HTML5, CSS3 (Vanilla), JavaScript (ES6+)
-   **Veri Kaynağı:** [The Movie Database (TMDb) API](https://www.themoviedb.org/documentation/api)
-   **İzleme Uygunluğu:** TMDb üzerinden sağlanan [JustWatch](https://www.justwatch.com/tr) verileri
-   **Tasarım:** Modern UI/UX, Glassmorphism etkileri, Responsive (Mobil Uyumlu) tasarım
-   **Yayın:** GitHub Pages üzerinde `filmoneri.appnor.io`; kimlik ve kullanıcı verileri Appwrite Cloud'da

## 📦 Kurulum ve Çalıştırma

Bu proje herhangi bir derleme adımı gerektirmez. Doğrudan tarayıcıda çalıştırılabilir.

1. Bu depoyu klonlayın:
    ```bash
    git clone https://github.com/aliozzkkan/FilmOneri.git
    ```
2. `config.local.example.js` dosyasını `config.local.js` adıyla kopyalayın ve kendi [TMDb API](https://www.themoviedb.org/settings/api) anahtarınızı ekleyin:
    ```javascript
    window.FILM_ONERI_CONFIG = {
        tmdbApiKey: 'SİZİN_API_ANAHTARINIZ'
    };
    ```
3. `index.html` dosyasını herhangi bir modern tarayıcıda açın veya bir Live Server kullanarak çalıştırın.

### Üretim yayını

`main` dalına gönderilen her değişiklik GitHub Actions tarafından test edilir ve GitHub Pages'e yayınlanır. Alan adı `CNAME` dosyasıyla `filmoneri.appnor.io` olarak sabitlenmiştir. Workflow'un kullandığı repository secret'ları:

- `TMDB_API_KEY`
- `OMDB_API_KEY` (opsiyonel)
- `APPWRITE_ENDPOINT`
- `APPWRITE_PROJECT_ID`
- `APPWRITE_DATABASE_ID`
- `APPWRITE_USER_STATES_TABLE_ID`
- `APPWRITE_COMMENTS_TABLE_ID`

Hostinger DNS'te `filmoneri` adlı CNAME kaydı `aliozzkkan.github.io` hedefine gitmelidir. Appwrite projesine de Web platformu olarak `filmoneri.appnor.io` eklenmelidir. İstemci tarafında kullanılan TMDb/OMDb anahtarları tarayıcı tarafından görülebilir; hassas bir sunucu anahtarı bu yapıya eklenmemelidir.

### Appwrite giriş sistemi

1. [Appwrite Cloud](https://cloud.appwrite.io/) üzerinde ücretsiz bir proje oluşturun.
2. Projeye bir **Web app** platformu ekleyin. Lokal geliştirme için hostname olarak `localhost` ve `127.0.0.1` değerlerini tanımlayın.
3. `appwrite.local.example.js` dosyasını `appwrite.local.js` olarak kopyalayın.
4. Appwrite panelindeki endpoint ve Project ID değerlerini dosyaya girin:

    ```javascript
    window.FILM_ONERI_APPWRITE_CONFIG = {
        endpoint: 'https://YOUR_REGION.cloud.appwrite.io/v1',
        projectId: 'YOUR_PROJECT_ID',
        databaseId: 'filmoneri-db',
        userStatesTableId: 'user_statesuser_states',
        commentsTableId: 'comments'
    };
    ```

Bu dosya Git tarafından yok sayılır. Appwrite Project ID istemci uygulamasında kullanılabilen genel bir tanımlayıcıdır; API key veya server secret bu dosyaya kesinlikle eklenmemelidir.

5. `FilmOneri` (`filmoneri-db`) veritabanında şu tabloları oluşturun:
   - `User States` (`user_statesuser_states`): zorunlu `data` (Longtext) kolonu.
   - `Comments` (`comments`): zorunlu `movieId` (Integer), `author` (Text) ve `text` (Text) kolonları.
6. Her iki tabloda Row Security'yi açın ve doğrulanmış kullanıcılar için Create izni verin.

İzleme listesi, puanlar, geçmiş, zevk profili ve özel listeler kullanıcıya özel tek satırda; yorumlar ayrı ve herkese okunabilir satırlarda tutulur. Mevcut cihaz verileri ilk doğrulanmış girişte güvenli biçimde Database'e aktarılır. Profil fotoğrafı kullanılmadığı için Appwrite Storage kurulumu gerekmez.

IMDb, Rotten Tomatoes ve Metacritic puanlarını göstermek isterseniz `ratings.local.example.js`
dosyasını `ratings.local.js` adıyla kopyalayıp ücretsiz bir OMDb API anahtarı ekleyin. Bu dosya da Git tarafından yok sayılır.

## Testler

Kategori yapısını, keşif kontrollerini ve hibrit sıralama davranışını doğrulamak için:

```bash
npm test
```

Gerçek TMDb film araması ile zaman yolculuğu ve psikolojik korku sonuçlarını doğrulamak için:

```bash
TMDB_API_KEY="anahtarınız" npm run test:integration
```

Tüm birim ve gerçek API testlerini birlikte çalıştırmak için:

```bash
npm run test:all
```

## 📄 Lisans

Bu proje eğitim amaçlı geliştirilmiştir. TMDb verileri TMDb API kullanım şartlarına tabidir.

---
Geliştiren: [aliozzkkan](https://github.com/aliozzkkan)
