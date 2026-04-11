# ✨ FilmKeşif — Akıllı Film Öneri Platformu

![FilmKeşif Hero](assets/hero.png)

FilmKeşif, kullanıcıların zevklerine ve o anki ruh hallerine göre en uygun filmleri keşfetmelerini sağlayan modern bir web uygulamasıdır. TMDb API desteği ve özel içerik bazlı algoritması ile Türkiye'nin en kapsamlı film öneri deneyimini sunar.

## 🚀 Özellikler

-   **🤖 Akıllı Öneri Algoritması:** TMDb'nin kendi önerilerinin yanı sıra, tür, oyuncu kadrosu, yönetmen ve yayın yılı gibi kriterleri ağırlıklandırarak hesaplama yapan özel bir "İçerik Bazlı" algoritma seçeneği.
-   **🎭 Ruh Haline Göre Keşfet:** "Eğlenceli", "Gerilim", "Romantik", "Düşündürücü" veya "Aksiyon" gibi modlara tek tıkla uygun içerikleri bulun.
-   **🔍 Gelişmiş Filtreleme:** Tür, vizyon yılı ve minimum puan kriterlerine göre detaylı arama.
-   **👤 Kullanıcı Sistemi:** Kayıt olma ve giriş yapma imkanı (LocalStorage tabanlı).
-   **⭐ İzleme Listesi & Geçmiş:** Sevdiğiniz filmleri listenize ekleyin ve izlediğiniz içerikleri geçmişinizde görün.
-   **📱 PWA Desteği:** Uygulamayı telefonunuza veya bilgisayarınıza bir uygulama gibi yükleyin, çevrimdışı önbellek desteğiyle daha hızlı erişin.
-   **🎬 Geniş Detaylar:** Fragmanlar, benzer film önerileri ve Stremio entegrasyonu.
-   **🔗 Sosyal Paylaşım:** Keşfettiğiniz filmleri Twitter veya WhatsApp üzerinden arkadaşlarınızla paylaşın.

## 🛠️ Teknolojiler

-   **Frontend:** HTML5, CSS3 (Vanilla), JavaScript (ES6+)
-   **Veri Kaynağı:** [The Movie Database (TMDb) API](https://www.themoviedb.org/documentation/api)
-   **Tasarım:** Modern UI/UX, Glassmorphism etkileri, Responsive (Mobil Uyumlu) tasarım
-   **Yükleme:** Netlify uyumlu yapılandırma

## 📦 Kurulum ve Çalıştırma

Bu proje herhangi bir derleme adımı gerektirmez. Doğrudan tarayıcıda çalıştırılabilir.

1. Bu depoyu klonlayın:
    ```bash
    git clone https://github.com/aliozzkkan/FilmOneri.git
    ```
2. `app.js` dosyasını açın ve `API_KEY` değişkenine kendi [TMDb API](https://www.themoviedb.org/settings/api) anahtarınızı ekleyin:
    ```javascript
    const API_KEY = 'SİZİN_API_ANAHTARINIZ';
    ```
3. `index.html` dosyasını herhangi bir modern tarayıcıda açın veya bir Live Server kullanarak çalıştırın.

## 📄 Lisans

Bu proje eğitim amaçlı geliştirilmiştir. TMDb verileri TMDb API kullanım şartlarına tabidir.

---
Geliştiren: [aliozzkkan](https://github.com/aliozzkkan)
