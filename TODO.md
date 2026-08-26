# FilmÖneri Yapılacaklar

## E-posta ve kimlik doğrulama

- [ ] Appwrite'ın varsayılan doğrulama e-postası yerine FilmÖneri markalı bir akış kur.
  - Gönderen: `FilmÖneri <noreply@appnor.io>`
  - Konu: `FilmÖneri hesabınızı doğrulayın`
  - FilmÖneri logolu, Türkçe/English uyumlu HTML e-posta şablonu kullan.
  - Birincil seçenek: Appwrite Function üzerinden özel doğrulama akışı ve e-posta gönderimi.
  - Alternatif: Appwrite Pro + Hostinger SMTP.
  - SPF, DKIM ve DMARC kayıtlarını doğrula.
  - Kayıt, tekrar gönderme, süresi dolmuş bağlantı ve başarılı doğrulama senaryolarını test et.

Bu madde, bir sonraki Auth/e-posta altyapısı çalışmasında yeniden değerlendirilecek.
