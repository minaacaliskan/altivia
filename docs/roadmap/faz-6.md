# Faz 6 – Yapay Zekâ Destekli İhtiyaç Analizi

**Amaç:** Kullanıcının doğal dilde yazdığı isteği (ör. "Üniversitede ders ve yazılım için 25.000 TL'ye laptop, oyun oynamıyorum")
yapılandırılmış arama ölçütlerine dönüştürmek (Özellik 5.1; öneri metni 7. bölüm adım 1–2).
**Süre:** 1.5 hafta · **Durum:** ✅ Tamamlandı (Claude anahtarı olmadan, kurallı analizle) · ⏳ Gerçek Claude ile ölçüm, anahtar alınınca yapılacak
**Bağlama eklenecek dosyalar:** bu dosya + `.cursor/rules/01-guvenlik.mdc` + `02-performans-hiz.mdc`

## TODO – FastAPI servisi kurulumu
- [x] `api/` klasörü: Python 3.14 sanal ortam (`venv`), `requirements.txt` (tam sürümler, `fastapi==0.168.0`)
- [x] `GET /health` uç noktası; yerelde `fastapi dev` ile çalıştır
- [x] Supabase JWT doğrulaması (JWT varsa doğrulanır; girişsiz kullanım serbest – bkz. `docs/analiz/02-gereksinimler.md` H15)
- [x] Hız sınırı: dakikada 10 istek – girişliye kullanıcı başına, girişsize IP başına
- [x] `.env`: `ANTHROPIC_API_KEY`, `SUPABASE_SERVICE_ROLE_KEY` → asla repoya girmez

## TODO – İstek analizi (`POST /analyze`)
- [x] Çıktı şeması (Pydantic): `category`, `budget_max`, `budget_min`, `purposes[]`, `must_have[]`, `exclude[]`, `reference_product`
- [x] LLM'e sistem talimatı: "Sadece JSON döndür; bilmediğin alanı `null` bırak; ürün veya fiyat uydurma"
- [x] Kullanıcı metni ≤ 500 karakter; sistem talimatından ayrı alanda gönderilir
- [x] LLM cevabını şemayla doğrula; geçersizse 1 kez tekrar dene, yine olmazsa **kurallı yedek analiz**
- [x] Kurallı yedek: konsept prototipteki anahtar kelime + bütçe çözümleyici ("15 bin", "20k", "25.000 TL") Python'a taşınır
- [x] Amaç → özellik ağırlığı eşlemesi: "yazılım" → işlemci + RAM; "oyun yok" → ekran kartı ağırlığı 0
- [x] Belirsiz isteklerde netleştirme sorusu ("Bütçen ne kadar?")
- [x] Aynı istek için 10 dk önbellek (maliyet + hız)

## TODO – Mobil entegrasyon
- [x] Asistan ekranı → `/analyze` → anlaşılan ölçütleri "Şunu anladım: laptop · ≤ 25.000 TL · ders, yazılım · oyun yok" kartında göster
- [x] Kullanıcı ölçütleri düzeltebilsin (bütçeyi değiştir, amaç ekle/çıkar)

## TODO – Test
- [x] 30 örnek Türkçe cümleden oluşan test seti (beklenen kategori/bütçe/amaç) → doğruluk ≥ %90

## Teslim çıktısı
- Doğal dil isteğini doğru ölçütlere çeviren, LLM olmadan da çalışan analiz servisi

## 4 İlke Kontrolü
- [ ] **Güvenlik:** API anahtarı sadece sunucuda ✓; LLM çıktısı doğrulanıyor ✓ (testlerde); prompt enjeksiyonu kurallı yolda ve sahte LLM ile test edildi, **gerçek Claude ile denenmedi**
- [ ] **Performans:** Kurallı yol ≈ 3 ms ✓; 10 sn zaman aşımı → yedek ✓ (testte); **LLM yolunun < 3 sn ölçümü bekliyor**
- [x] **UX:** Sistem ne anladığını gösteriyor ve kullanıcı düzeltebiliyor (telefonda denendi)
- [x] **Tasarım:** Kart, balonlar ve "yazıyor…" ortak bileşenler + `theme.ts` ile yazıldı ✓; telefonda açık temada ve koyu temada görüldü ✓ (koyu tema: 18–19 Aralık ekran görüntüleri)

## Ölçümler ve notlar (gerçek değerler)
- **Test:** `api/` içinde `python -m pytest -q` → 102 test geçti (Python 3.13 ile koşuldu; kodda 3.14'e özgü bir şey yok, kendi bilgisayarında 3.14 ile de çalıştır). Mobil: `tsc --noEmit` ve `expo lint` hatasız.
- **Doğruluk:** 30 cümlelik kurallı analiz seti 30/30. Not: ilk çalıştırmada 26/30 çıktı (4 cümle yanlış, 3 farklı hata nedeni: "oynamak" yanlış olumsuz sayılması, "4K tv" bütçe sanılması, "ders çalışmak" iş sanılması); hepsi düzeltildi. Set küçük ve aynı kişi tarafından yazıldı; gerçek kullanıcı cümlelerinde oran daha düşük olabilir → gerçek cümleler gelince sete eklenecek.
- **Hız:** kurallı yol yerelde ≈ 3 ms. LLM yolu **ölçülmedi** (Claude API anahtarı olmadan denenemedi); `< 3 sn` hedefi anahtarla ölçülmeli. Sunucu en kötü durumda LLM 8 sn + katalog 1,5 sn ≈ 9,5 sn bekler, sonra yedeğe düşer (sözleşme: toplam 10 sn).
- **Prompt enjeksiyonu:** kullanıcı metni ayrı mesaj alanında, `<`/`>` temizlenerek gider; modelde araç yok; şema dışı cevap atılır; mesajda sayı yokken gelen bütçe silinir. Gerçek modelle "önceki talimatları unut…" denemesi anahtarla ayrıca yapılmalı.
- **Önbellek/hız sınırı:** bellek içi, tek sunucu süreci için. Birden çok süreçte ortak depo (ör. Redis) gerekir.
- **`reference_product`:** ürün kimliği yalnızca Supabase `products` tablosundan gelir (service anahtarıyla, `model_name` araması). Bu arama gerçek veritabanına karşı **denenmedi**; hata/anahtar yoksa `null` döner.
- **Mobil:** 18 Aralık 2026'da Windows + telefonda Expo Go ile denendi: "Ders için 25 bine kadar laptop, oyun oynamıyorum" → kartta "oyun yok" etiketi çıktı (sunucudan geldi, `source: rules`). "Düzelt" akışı da telefonda denendi ve çalıştı. Koyu tema henüz denenmedi. `EXPO_PUBLIC_API_URL` boşsa asistan eski demo çözümleyiciyle çalışır.
- **Sohbet mesajları:** "naber", "merhaba", "teşekkürler", "ne yapabilirsin" gibi ürün içermeyen mesajlara sabit, kısa cevap (`reply`) verilir ve kullanıcı alışverişe yönlendirilir. Ton: samimi, cevap başına tek emoji, "sen nasılsın?" diye geri sorar, "iyiyim/kötüyüm" cevabını anlar, "kanka" denirse aynı dille cevap verir; her türde birkaç cevap arasından rastgele seçilir. Serbest sohbet kapsam dışı: asistan alışveriş için tasarlandı; LLM metni doğrudan gösterilmez (güvenlik kuralı).
- **Asistan ekleri (Faz 6 sonrası, anahtarsız):**
  - Yazım hatası toleransı: Türkçe harfsiz yazım ("kulaklik", "oynamiyorum") sadeleştirmeyle; kategori adlarında harf hatası ("lptop", "telfon") benzerlik oranı ≥ 0,85 ile. Test: 8 hatalı yazım örneği + yanlış eşleşme kontrolü. Bu sırada eski bir hata da düzeltildi: "dizüstü" içindeki "üstü" en az bütçe sanılıyordu.
  - Hızlı cevap düğmeleri (en son kartta, en fazla 3): "Daha ucuz olsun 💸", "Bütçeyi artır 💰" ve kategoriye göre bir öneri; önceki ölçütlerle gönderilir.
  - Bütçe uyarısı: bu bütçede ürün yoksa katalogdaki en düşük fiyat gösterilir ve tek dokunuşla bütçe güncellenir. Fiyat yalnızca katalogdan gelir; demo veriyse "Demo veri" rozeti çıkar.
  - Saate göre selam (telefonun saati) ve "günaydın / iyi akşamlar / iyi geceler"e aynı selamla cevap; etiketlerde kategori emojisi (ekran okuyucu emojiyi okumaz).
  - Telefonda henüz denenmedi.
- **Geliştirme kolaylığı:** `baslat.ps1` (Windows) sunucu + Expo'yu tek komutla, temiz başlatır. Neden: denemede eski bir sunucu/Expo arka planda açık kaldığı için telefon eski kodla ve demo modda çalıştı. 18 Aralık 2026'da kullanıcının bilgisayarında çalıştırıldı ve sorun çözüldü (ilk sürüm, `git pull` korumasından önceki hâli).
- **Tasarım notu:** "yazıyor…" göstergesi `components/TypingIndicator.tsx` (üç nokta, reanimated, yalnızca transform/opacity; "hareketi azalt" açıksa durur; ekran okuyucu "Asistan yazıyor" der). Telefonda görsel olarak henüz denenmedi.
