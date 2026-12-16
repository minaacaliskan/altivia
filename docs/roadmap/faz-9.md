# Faz 9 – Favoriler, Fiyat Takibi ve Tasarruf Raporu

**Amaç:** Kullanıcının ürünleri kaydetmesi, fiyat düşüşünde bildirim alması ve tasarrufunu görmesi
(Özellikler 5.6, 5.7, 5.8).
**Süre:** 1 hafta · **Durum:** ⬜ Yapılacak
**Bağlama eklenecek dosyalar:** bu dosya + `.cursor/rules/03-kullanici-deneyimi.mdc` + `04-tasarim-kalitesi.mdc`

## TODO – Favoriler
- [ ] Favoriye ekle/çıkar (Supabase `favorites`, RLS'li); çevrimdışıyken yerel önbellek
- [ ] Favoriler ekranı: güncel en düşük fiyat, son kontrol zamanı, değişim oku (↑ ↓)

## TODO – Fiyat takibi ve alarm
- [ ] Ürün için hedef fiyat belirleme (`price_alerts`)
- [ ] Fiyat geçmişi grafiği (son 30 gün) – sadece desteklenen kaynaklarda
- [ ] `expo-notifications` ile bildirim izni (kullanıcı onayıyla) ve push token kaydı
- [ ] Zamanlanmış kontrol: fiyat hedefin altına düşerse Expo Push ile bildirim
- [ ] Bildirim sıklığı sınırı (aynı ürün için günde en fazla 1)

## TODO – Tasarruf raporu
- [ ] İncelenen ürün ile seçilen alternatif arasındaki fark → "olası tasarruf"
- [ ] Varsayımlar açıkça yazılır: "ürünler benzer ihtiyacı karşılıyorsa ve fiyatlar güncelse"
- [ ] Toplam olası tasarruf özeti (profil ekranı)

## TODO – Yorum analizi (olursa iyi)
- [ ] Yalnızca kullanımına izin verilen yorumlar; olumlu/olumsuz öne çıkanların özeti
- [ ] Yorum verisi yoksa "Bu ürün için yorum analizi mevcut değil" yazılır

## Teslim çıktısı
- Favori → hedef fiyat → bildirim akışı ve tasarruf raporu çalışıyor

## 4 İlke Kontrolü
- [ ] **Güvenlik:** Push token ve alarmlar kullanıcıya özel (RLS); bildirim izni kullanıcıdan isteniyor
- [ ] **Performans:** Fiyat kontrolü sunucuda toplu; uygulama pilini tüketmiyor
- [ ] **UX:** Tasarruf hesabının varsayımları açık; bildirim dili net ("X ürünü hedef fiyatının altına düştü")
- [ ] **Tasarım:** Grafik ve rozetler marka renkleriyle (tasarruf = yeşil) tutarlı
