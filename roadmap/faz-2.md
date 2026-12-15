# Faz 2 – ALTIVIA Marka Kimliği ve Mobil Arayüz Tasarımı

**Amaç:** ALTIVIA'nın görsel kimliğini ve tüm mobil ekranların tasarımını kodlamadan önce bitirmek.
**Süre:** 1 hafta · **Durum:** 🟡 Devam ediyor
**Bağlama eklenecek dosyalar:** bu dosya + `.cursor/rules/03-kullanici-deneyimi.mdc` + `04-tasarim-kalitesi.mdc`

## TODO – Marka kimliği
- [x] İsim ve slogan: **ALTIVIA** – "Daha Akıllı Alışveriş, Daha Uygun Fiyat."
- [x] Logo taslağı: gradyan kare + beyaz "A" + yeşil fiyat düşüş oku (SVG)
- [x] Ana renk paleti: indigo `#6C5CE7`, camgöbeği `#22D3EE`, tasarruf yeşili `#34D399`, koyu zemin `#0B1020`
- [x] Açık tema renkleri ve kontrast kontrolü (WCAG AA)
- [x] Tipografi ölçeği (12 / 14 / 16 / 20 / 24 / 32)
- [x] Uygulama simgesi (1024×1024) ve açılış ekranı (splash)
- [x] Mini marka rehberi: logo kullanımı, renkler, yazı, ton ("sen" dili)

## TODO – Ekran tasarımları (tıklanabilir HTML prototip)
> Karar: Figma yerine tek dosyalık **tıklanabilir HTML prototip** yapıldı → `docs/prototip/index.html`
> (tarayıcıda aç; açık/koyu tema; 14 ekran). Tasarım belirteçleri `docs/marka-rehberi.md` ile aynıdır.
> Prototipteki bütün ürün, fiyat ve satıcılar uydurma örnektir ("Demo veri").
- [x] Açılış ekranı (splash)
- [x] Giriş / kayıt (şifre kuralları, KVKK notu)
- [x] Ana sayfa: arama çubuğu, kategoriler, örnek istekler
- [x] **Yapay zekâ asistanı** (sohbet ekranı, "Anladığım" özeti, örnek istek butonları)
- [x] Ürün sonuçları listesi (fiyat, satıcı, F/P rozeti, demo veri rozeti)
- [x] Ürün detayı: satıcı fiyatları + son güncellenme zamanı + yorum özeti
- [x] Karşılaştırma ekranı (3 ürün yan yana)
- [x] Favoriler + fiyat alarmı kurma
- [x] Tasarruf raporu
- [x] Profil ve hesap (tema seçimi, hesabı sil + onay penceresi)
- [x] Boş / yükleniyor / hata / çevrimdışı durumları
- [ ] Prototiple akışı test et (3 kişi): prototip linkini gönder, "Laptop önerisi al ve favoriye ekle" görevini yaptır, takıldıkları yeri not et

## Teslim çıktısı
- Tıklanabilir prototip (`docs/prototip/index.html`, 14 ekran), marka rehberi (`docs/marka-rehberi.md`), uygulama simgesi (`docs/marka/`)

## 4 İlke Kontrolü
- [x] **Güvenlik:** Giriş ekranında şifre kuralları ve "hesabı sil" seçeneği tasarımda var
- [x] **Performans:** Görseller için boyut sınırları belirlendi; ağır animasyon yok
- [x] **UX:** "Neden bu ürün?" açıklaması ve fiyat güncellik bilgisi her öneri kartında görünüyor
- [x] **Tasarım:** Tüm ekranlar aynı renk/yazı/boşluk sistemini kullanıyor; kontrast ≥ 4.5:1
