# ALTIVIA – Canlı Demo ve Olası Sorular

## Sunumdan önce
- [ ] Sunucuyu aç, telefonla aynı ağda `/health` adresini dene, asistana bir kez soru sor.
- [ ] Telefonu şarj et, bildirimleri kapat, ekran parlaklığını aç.
- [ ] Yedek videoyu bilgisayara indir (internetten açılmasın).

## Canlı demo (yaklaşık 3 dakika)
**1. İhtiyaçtan öneriye:** Asistana yaz: `20.000 TL altı üniversite telefonu`
Göster: "Şunu anladım" kartı → "En mantıklı seçim" → "Neden bu ürün?". Yerel denemede ilk üç: Lima X5 (12.750 TL), Bora Max (14.990 TL), Lima X5 Lite (8.999 TL). Demo fiyatlar yenilendiyse sıra değişebilir; sunumdan önce bir kez bak.

**2. Alternatif ve tasarruf:** `Mira Ultra yerine daha ucuz ne alabilirim?` → "Bunu seç" → Ana sayfada olası tasarruf.
> Plandaki "iPhone 15 alternatifi" cümlesini **kullanma**: demo katalogda iPhone yok, bu yüzden benzerlik ve tasarruf gösterilemez.

**3. Fiyat alarmı:** Ürün detayı → hedef fiyat → Favoriler.
> Bildirimin telefona gelişini yalnızca geliştirme derlemesinde önceden denediysen göster.

## Yedek video (60–90 saniye)
Telefonun ekran kaydıyla yukarıdaki üç adımı sırayla çek. Her adımda 2–3 saniye bekle; sesi canlı anlatırsın.

## Olası sorular
**Fiyatlar gerçek mi?** Hayır, hepsi demo ve her yerde etiketli. Altı mağazayı inceledim; hemen kullanabileceğim izinli bir veri akışı yoktu. İzinsiz toplamak yerine altyapıyı hazırladım.

**Yapay zekâ uydurursa?** Puanı ve fiyatı model üretmiyor. Modelin cümlesindeki her sayı ürün verisiyle karşılaştırılıyor; uymayan cümle atılıp şablon cümle gösteriliyor.

**Hangi yapay zekâyı kullanıyorsun?** Google Gemini'nin ücretsiz katmanını. İsteği anlıyor ve gerekçeyi cümleye çeviriyor; fiyatı ve puanı üretmiyor. Gerçek anahtarla 4 cümle denedim, 4'ü doğru çıktı; geniş bir ölçüm yapmadım. İnternet ya da kullanım sınırı sorun olursa uygulama kurallı analize döner.

**O zaman bunun neresi yapay zekâ?** Doğal dil anlama ve gerekçe yazma için tasarlandı; puanlamayı bilerek formülde bıraktım, çünkü açıklanabilir olması gerekiyordu.

**Hangi veri kaynakları?** Şu an demo katalog. En yakın aday Amazon Creators API ve satış ortaklığı ağlarının ürün akışları.

**Akakçe ya da Cimri'den farkı ne?** Onlar seçtiğin ürünün en ucuz yerini bulur; ALTIVIA hangi ürünün ihtiyacına uyduğunu gerekçesiyle söyler.

**%75 / %25 oranını nasıl seçtin?** Senaryoları deneyerek. %70'te kamerası zayıf ucuz telefon, kamera isteyen kullanıcıya birinci çıkıyordu.

**Kullanıcı verisi güvende mi?** Her kullanıcı yalnızca kendi kaydını görür; bunu veritabanı zorunlu kılar ve 30 testle denendi. Ad tutulmaz, hesap silinince her şey silinir.

**Testlerde ne buldun?** Karşılaştırma tablosunda "TL" yerine 0, 1, 2 yazıyordu. Ekran görüntüsüyle fark edildi, düzeltildi ve testi eklendi.
