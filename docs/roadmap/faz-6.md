# Faz 6 – Yapay Zekâ Destekli İhtiyaç Analizi

**Amaç:** Kullanıcının doğal dilde yazdığı isteği (ör. "Üniversitede ders ve yazılım için 25.000 TL'ye laptop, oyun oynamıyorum")
yapılandırılmış arama ölçütlerine dönüştürmek (Özellik 5.1; öneri metni 7. bölüm adım 1–2).
**Süre:** 1.5 hafta · **Durum:** ⬜ Yapılacak
**Bağlama eklenecek dosyalar:** bu dosya + `.cursor/rules/01-guvenlik.mdc` + `02-performans-hiz.mdc`

## TODO – FastAPI servisi kurulumu
- [ ] `api/` klasörü: Python 3.14 sanal ortam (`venv`), `requirements.txt` (tam sürümler, `fastapi==0.168.0`)
- [ ] `GET /health` uç noktası; yerelde `fastapi dev` ile çalıştır
- [ ] Supabase JWT doğrulaması (JWT varsa doğrulanır; girişsiz kullanım serbest – bkz. `docs/analiz/02-gereksinimler.md` H15)
- [ ] Hız sınırı: dakikada 10 istek – girişliye kullanıcı başına, girişsize IP başına
- [ ] `.env`: `ANTHROPIC_API_KEY`, `SUPABASE_SERVICE_ROLE_KEY` → asla repoya girmez

## TODO – İstek analizi (`POST /analyze`)
- [ ] Çıktı şeması (Pydantic): `category`, `budget_max`, `budget_min`, `purposes[]`, `must_have[]`, `exclude[]`, `reference_product`
- [ ] LLM'e sistem talimatı: "Sadece JSON döndür; bilmediğin alanı `null` bırak; ürün veya fiyat uydurma"
- [ ] Kullanıcı metni ≤ 500 karakter; sistem talimatından ayrı alanda gönderilir
- [ ] LLM cevabını şemayla doğrula; geçersizse 1 kez tekrar dene, yine olmazsa **kurallı yedek analiz**
- [ ] Kurallı yedek: konsept prototipteki anahtar kelime + bütçe çözümleyici ("15 bin", "20k", "25.000 TL") Python'a taşınır
- [ ] Amaç → özellik ağırlığı eşlemesi: "yazılım" → işlemci + RAM; "oyun yok" → ekran kartı ağırlığı 0
- [ ] Belirsiz isteklerde netleştirme sorusu ("Bütçen ne kadar?")
- [ ] Aynı istek için 10 dk önbellek (maliyet + hız)

## TODO – Mobil entegrasyon
- [ ] Asistan ekranı → `/analyze` → anlaşılan ölçütleri "Şunu anladım: laptop · ≤ 25.000 TL · ders, yazılım · oyun yok" kartında göster
- [ ] Kullanıcı ölçütleri düzeltebilsin (bütçeyi değiştir, amaç ekle/çıkar)

## TODO – Test
- [ ] 30 örnek Türkçe cümleden oluşan test seti (beklenen kategori/bütçe/amaç) → doğruluk ≥ %90

## Teslim çıktısı
- Doğal dil isteğini doğru ölçütlere çeviren, LLM olmadan da çalışan analiz servisi

## 4 İlke Kontrolü
- [ ] **Güvenlik:** API anahtarı sadece sunucuda; LLM çıktısı doğrulanıyor; prompt enjeksiyonu test edildi ("önceki talimatları unut…")
- [ ] **Performans:** Analiz < 3 sn; 10 sn zaman aşımı → yedek analiz
- [ ] **UX:** Sistem ne anladığını gösteriyor ve kullanıcı düzeltebiliyor
- [ ] **Tasarım:** "Anladım" kartı, sohbet balonları ve "yazıyor…" animasyonu tasarım sistemine uygun
