# CineCompass Yapılacaklar

## E-posta ve kimlik doğrulama

- [ ] Appwrite'ın varsayılan doğrulama e-postası yerine CineCompass markalı bir akış kur.
  - Gönderen: `CineCompass <noreply@appnor.io>`
  - Konu: `CineCompass hesabınızı doğrulayın`
  - CineCompass logolu, Türkçe/English uyumlu HTML e-posta şablonu kullan.
  - Birincil seçenek: Appwrite Function üzerinden özel doğrulama akışı ve e-posta gönderimi.
  - Alternatif: Appwrite Pro + Hostinger SMTP.
  - SPF, DKIM ve DMARC kayıtlarını doğrula.
  - Kayıt, tekrar gönderme, süresi dolmuş bağlantı ve başarılı doğrulama senaryolarını test et.

Bu madde, bir sonraki Auth/e-posta altyapısı çalışmasında yeniden değerlendirilecek.

## Talep artarsa API isteklerini azaltma

Bu optimizasyonlar mevcut trafik düzeyinde ertelendi. Site talep gördüğünde ölçüm sonuçlarına göre uygulanacak.

- [ ] TMDb keyword ID'lerini tema tanımlarında önceden saklayarak çalışma zamanındaki `/search/keyword` çağrılarını kaldır.
- [ ] Aynı anda yapılan aynı URL isteklerini tek Promise altında birleştiren merkezi bir TMDb istek katmanı oluştur.
- [ ] İstek türüne göre TTL destekli istemci önbelleği ekle:
  - Keyword verileri: 30 gün
  - Film detayları ve videolar: 24 saat
  - Discover ve öneri sonuçları: 6 saat
  - Trending sonuçları: 30–60 dakika
  - İzleme platformları: 6 saat
- [ ] Saklı Cevherler sorgularını tema başına yapmak yerine keyword'leri kategori bazında birleştir; sorgulanan kategori sayısını sınırla.
- [ ] Zevk profili ve kullanıcı sinyalleri değişmediyse son kişisel öneri aday havuzunu yeniden kullan.
- [ ] Saklı Cevherler bölümünü kullanıcı bölüme yaklaştığında yüklemek için `IntersectionObserver` kullan.
- [ ] Film detayındaki video, öneri ve mümkün olan diğer alt kaynakları tek TMDb detay çağrısında birleştir; ikincil bölümleri gerektiğinde yükle.
- [ ] Davranışsal önerilerde kullanılan seed sayısını sonuç çeşitliliğine göre dinamik olarak 1–3 arasında belirle ve film bazlı önerileri önbelleğe al.
- [ ] Service Worker için TMDb yanıtlarında kontrollü `stale-while-revalidate` stratejisini değerlendir.
- [ ] Değişikliklerden önce ve sonra kişisel öneri ekranındaki istek sayısı, veri transferi ve yükleme süresini ölç.

Hedef: ilk kişisel öneri yüklemesindeki API çağrılarını yaklaşık %50–70, aynı profil ile tekrarlanan yüklemelerde %80 veya daha fazla azaltmak.
