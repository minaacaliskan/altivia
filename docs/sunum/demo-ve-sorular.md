# ALTIVIA – Canlı Demo ve Olası Sorular

## Sunumdan önce
- [ ] Sunucuyu aç, telefonla aynı ağda `/health` adresini dene, asistana bir kez soru sor.
- [ ] Telefonu şarj et, bildirimleri kapat, ekran parlaklığını aç.
- [ ] Yedek videoyu bilgisayara indir (internetten açılmasın).

## Canlı demo (yaklaşık 3 dakika)
**1. İhtiyaçtan öneriye:** Asistana yaz: `30.000 TL altı telefon, kamera benim için önemli, oyun oynamıyorum`
Göster: "Şunu anladım" kartı → "✦ Yapay zekâ ile anlaşıldı" → "En mantıklı seçim" → "Neden bu ürün?". Beklenen ilk sıra: REDMI Note 15 Pro 5G (25.696 TL).

**2. Alternatif ve tasarruf:** `iPhone 16 yerine daha ucuz ne alabilirim?` → "Bunu seç" → Ana sayfada olası tasarruf. Beklenen ilk sıra: POCO X8 Pro (44.350 TL fark).
> "%81 benzer" sayısı özelliklerden hesaplanır; iki telefonun aynı deneyimi vereceği anlamına gelmez.

**3. Fiyat alarmı:** Ürün detayı → hedef fiyat → Favoriler.
> Bildirimin telefona gelişini yalnızca geliştirme derlemesinde önceden denediysen göster.

## Yedek video (60–90 saniye)
Telefonun ekran kaydıyla yukarıdaki üç adımı sırayla çek. Her adımda 2–3 saniye bekle; sesi canlı anlatırsın.

## Olası sorular
**Fiyatlar gerçek mi?** Evet. 22 Aralık'ta MediaMarkt, Vatan ve Teknosa sayfalarından kendim baktım; her fiyatta mağaza ve kontrol zamanı yazıyor. Otomatik güncellenmiyor, çünkü izinli bir veri akışı bulamadım ve sitelerden izinsiz veri çekmek istemedim. 3 gün geçince uygulama "Eski fiyat" diyor.

**Yapay zekâ uydurursa?** Puanı ve fiyatı model üretmiyor. Modelin cümlesindeki her sayı ürün verisiyle karşılaştırılıyor; uymayan cümle atılıp şablon cümle gösteriliyor.

**Hangi yapay zekâyı kullanıyorsun?** Google Gemini'nin ücretsiz katmanını. İsteği anlıyor ve gerekçeyi cümleye çeviriyor; fiyatı ve puanı üretmiyor. Gerçek anahtarla 4 cümle denedim, 4'ü doğru çıktı; geniş bir ölçüm yapmadım. İnternet ya da kullanım sınırı sorun olursa uygulama kurallı analize döner.

**O zaman bunun neresi yapay zekâ?** Doğal dil anlama ve gerekçe yazma için tasarlandı; puanlamayı bilerek formülde bıraktım, çünkü açıklanabilir olması gerekiyordu.

**Hangi veri kaynakları?** Mağaza sayfalarından elle kontrol. Otomatik için en yakın adaylar Amazon Creators API ve satış ortaklığı ağlarının ürün akışları.

**Akakçe ya da Cimri'den farkı ne?** Onlar seçtiğin ürünün en ucuz yerini bulur; ALTIVIA hangi ürünün ihtiyacına uyduğunu gerekçesiyle söyler.

**%75 / %25 oranını nasıl seçtin?** Senaryoları deneyerek. %70'te kamerası zayıf ucuz telefon, kamera isteyen kullanıcıya birinci çıkıyordu.

**Kullanıcı verisi güvende mi?** Her kullanıcı yalnızca kendi kaydını görür; bunu veritabanı zorunlu kılar ve 30 testle denendi. Ad tutulmaz, hesap silinince her şey silinir.

**Testlerde ne buldun?** Karşılaştırma tablosunda "TL" yerine 0, 1, 2 yazıyordu. Ekran görüntüsüyle fark edildi, düzeltildi ve testi eklendi.
