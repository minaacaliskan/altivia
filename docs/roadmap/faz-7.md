# Faz 7 – Alternatif Ürün ve Fiyat/Performans Önerileri

**Amaç:** İhtiyaca uygun ürünleri ve daha uygun fiyatlı alternatifleri açıklanabilir bir puanla bulup gerekçeleriyle sunmak
(Özellikler 5.2, 5.4; öneri metni 7. bölüm adım 3–5).
**Süre:** 1.5 hafta · **Durum:** ⬜ Yapılacak
**Bağlama eklenecek dosyalar:** bu dosya + `.cursor/rules/01-guvenlik.mdc` + `03-kullanici-deneyimi.mdc`

## TODO – Ürün eşleştirme (adım 3)
- [ ] Faz 6 ölçütlerine göre filtre: kategori + bütçe + zorunlu özellikler
- [ ] Ürün metinlerinden embedding üret (`multilingual-e5-small`, 384 boyut) → `products.embedding`
- [ ] pgvector HNSW indeksi; "iPhone 15'e benzer" gibi isteklerde vektör benzerliğiyle aday bul
- [ ] Ad benzerliği tek başına yeterli sayılmaz: kategori + özellik + fiyat birlikte değerlendirilir

## TODO – Açıklanabilir fiyat/performans puanı (adım 4)
- [ ] Her özellik için 0–100 normalize puan (işlemci, RAM, depolama, ekran, pil, kamera…)
- [ ] Kullanıcı amacına göre ağırlıklar (Faz 6 eşlemesi) → **uygunluk puanı**
- [ ] **F/P puanı** = uygunluk ve fiyat verimliliğinin ağırlıklı toplamı (formül belgede yazılı)
- [ ] Puanlama tamamen formülle; LLM puan **üretmez**
- [ ] Eksik özellik varsa puan "kısmi veri" olarak işaretlenir

## TODO – Öneri ve açıklama (adım 5)
- [ ] `POST /recommend`: en uygun 3–5 ürün + referans ürüne göre daha ucuz alternatifler
- [ ] Her öneri için yapılandırılmış gerekçe: bütçeye kalan, öne çıkan 2 özellik, benzerlik %, tasarruf
- [ ] LLM yalnızca bu yapılandırılmış gerekçeyi Türkçe, kısa bir açıklamaya çevirir; açıklamadaki her sayı veriden gelir
- [ ] "En mantıklı seçim" vurgusu + varsa önemli bir dezavantaj
- [ ] Konsept prototipteki benzerlik/F/P mantığını Python'a taşı ve aynı test cümleleriyle karşılaştır

## TODO – Mobil
- [ ] Öneri kartları: "Neden bu ürün?" açılır bölümü, tasarruf rozeti, F/P rozeti
- [ ] "Daha ucuz olsun", "Kamera önemli" gibi takip butonları (bağlam hatırlanır)

## Teslim çıktısı
- "iPhone 15 alternatifi" ve "25.000 TL ders laptopu" senaryolarında gerekçeli, doğru öneriler

## 4 İlke Kontrolü
- [ ] **Güvenlik:** Açıklamadaki ürün/fiyat bilgileri veritabanıyla eşleşiyor (uydurma kontrolü testi)
- [ ] **Performans:** Öneri < 6 sn; vektör araması indeksli
- [ ] **UX:** Her öneri gerekçeli; puanın nasıl hesaplandığı "?" ile açıklanıyor
- [ ] **Tasarım:** Öneri kartları ve rozetler tutarlı; en iyi seçim görsel olarak belirgin
