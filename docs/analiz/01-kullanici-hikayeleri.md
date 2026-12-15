# ALTIVIA – Kullanıcı Hikâyeleri ve Ekran Listesi (Faz 1 · Adım 1)

**Durum:** ✅ Onaylandı (15 Aralık 2026) · **İlgili TODO:** `docs/roadmap/faz-1.md` → "Kullanıcı hikâyeleri yaz (en az 10)"

## Proje önerisindeki 8 özellik (referans)
| No | Özellik |
|---|---|
| 5.1 | Yapay zekâ destekli alışveriş asistanı (doğal dil isteği) |
| 5.2 | Akıllı ürün alternatifi bulma |
| 5.3 | Fiyat karşılaştırma (aynı ürün, farklı satıcılar) |
| 5.4 | Fiyat/performans (F/P) değerlendirmesi |
| 5.5 | Ürün karşılaştırma (2–3 ürün yan yana) |
| 5.6 | Yorum analizi |
| 5.7 | Favoriler ve fiyat takibi |
| 5.8 | Tasarruf raporu |

## Kişiler (persona)
- **Elif (19, üniversite öğrencisi):** Bursla yaşıyor, bütçesi kısıtlı. Telefonu/laptopu ders ve günlük iş için alacak; teknik terimlerden anlamıyor.
- **Burak (27, yeni mezun yazılımcı):** Ne istediğini biliyor, F/P'ye ve teknik özelliğe bakıyor; "yapay zekâ uydurdu mu?" diye şüpheci.
- **Ayşe (45, veli):** Çocuğuna tablet/telefon alacak. Acelesi yok, fiyatın düşmesini bekleyebilir; uygulamayı ara sıra açıyor.

## Kullanıcı hikâyeleri

Biçim: *"Bir … olarak … istiyorum, böylece …"* + kabul kriterleri. Öncelik sütunu Adım 2'deki (gereksinimler) MVP kararının ilk önerisidir.

### H1 – Bütçeye göre telefon önerisi · 5.1, 5.4 · MVP
**Bir öğrenci olarak** "20.000 TL altı, ders ve günlük kullanım için telefon" yazıp öneri almak **istiyorum**, **böylece** yüzlerce modeli tek tek incelemek zorunda kalmam.
- Asistan isteği "Telefon · ≤ 20.000 TL · ders, günlük" olarak özetler.
- Bütçeyi aşan ürün önerilmez; en fazla 5 öneri, F/P puanına göre sıralı.
- Cevap < 6 sn içinde gelir; beklerken iskelet (skeleton) görünür.

### H2 – Pahalı ürüne benzer, daha ucuz alternatif · 5.2 · MVP
**Bir kullanıcı olarak** "iPhone 15 almak istiyorum ama daha uygun bir şey olur mu?" diye sormak **istiyorum**, **böylece** benzer deneyimi daha az paraya bulabilirim.
- Referans ürün (iPhone 15) katalogda tanınır ve kartta gösterilir.
- Her alternatifte benzerlik yüzdesi ve "X TL daha ucuz" bilgisi var.
- Hangi özellikte geri kaldığı da yazılır (ör. "Kamera bir tık zayıf").

### H3 – Asistan ne anladığını gösterir, düzeltebilirim · 5.1 · MVP
**Bir öğrenci olarak** asistanın isteğimi nasıl anladığını görmek ve yanlışsa düzeltmek **istiyorum**, **böylece** yanlış ürünlerle vakit kaybetmem.
- "Laptop · ≤ 25.000 TL · ders, yazılım · oyun yok" gibi değiştirilebilir etiketler (chip) gösterilir.
- Bütçe etiketine dokununca bütçe değiştirilebilir (proje önerisindeki "Bütçe belirleme alanı").
- Etiket değişince öneriler yeniden hesaplanır.

### H4 – Belirsiz istekte tek netleştirme sorusu · 5.1 · MVP
**Bir kullanıcı olarak** "iyi bir kulaklık" gibi belirsiz yazdığımda asistanın tahmin etmek yerine bana kısa bir soru sormasını **istiyorum**, **böylece** alakasız sonuç almam.
- Bütçe veya kullanım amacı eksikse tek bir soru sorulur, cevap seçenekleri buton olarak gelir ("Spor", "Oyun", "Günlük").
- Aynı oturumda ikinci kez aynı soru sorulmaz.

### H5 – Sohbetin hatırlanması · 5.1 · MVP
**Bir kullanıcı olarak** önerilerden sonra sadece "daha ucuz olsun" yazabilmek **istiyorum**, **böylece** her şeyi baştan yazmam gerekmez.
- Önceki mesajdaki kategori ve bütçe korunur, yalnızca fiyat beklentisi düşürülür.
- "Yeni arama" butonu bağlamı sıfırlar.

### H6 – Aynı ürünün satıcı fiyatları · 5.3 · MVP
**Bir kullanıcı olarak** seçtiğim telefonun hangi satıcıda kaça olduğunu görmek **istiyorum**, **böylece** en uygun yerden alırım.
- Satıcı, fiyat (`24.999 TL`), "3 saat önce kontrol edildi" ve kaynak her satırda görünür.
- Yalnızca aynı model (mümkünse aynı hafıza/renk) karşılaştırılır.
- 7 günden eski fiyat gri ve "güncel olmayabilir" uyarılı; "Satıcıya git" yalnızca izinli alan adlarını açar.

### H7 – Ürünleri yan yana karşılaştırma · 5.5 · MVP
**Bir öğrenci olarak** aklımda kalan 2–3 laptopu yan yana görmek **istiyorum**, **böylece** farkları tek ekranda anlarım.
- En fazla 3 ürün; farklı kategori seçilirse açıklamalı uyarı.
- Her satırda en iyi değer vurgulu (renk + simge, sadece renk değil); eksik özellik "Bilgi yok".
- Altta kısa artılar / eksiler özeti.

### H8 – F/P puanının nasıl hesaplandığını görme · 5.4 · MVP
**Şüpheci bir kullanıcı olarak** F/P puanının neye göre verildiğini görmek **istiyorum**, **böylece** yapay zekânın rastgele puan vermediğinden emin olurum.
- Puanın yanındaki "?" ikonu formülü ve ağırlıkları sade dille açıklar.
- Puan kurallı formülle hesaplanır; LLM sadece açıklama metnini yazar.

### H9 – "Neden bu ürün?" gerekçesi · 5.1, 5.2 · MVP
**Bir kullanıcı olarak** her önerinin neden yapıldığını görmek **istiyorum**, **böylece** karar verirken asistana güvenebilirim.
- Gerekçe: bütçeye uygunluk, öne çıkan 2–3 özellik, benzerlik %, tasarruf.
- Gerekçedeki her ürün adı, fiyat ve özellik veritabanı kaydıyla eşleşir; eşleşmeyen öneri gösterilmez.

### H10 – Demo veriyi ayırt etme · Veri dürüstlüğü · MVP
**Bir kullanıcı (veya sunumdaki jüri üyesi) olarak** hangi fiyatın gerçek, hangisinin demo olduğunu görmek **istiyorum**, **böylece** yanlış bilgiyle karar vermem.
- `is_demo` kayıtlar her yerde "Demo veri" rozetiyle gösterilir.
- Demo fiyat için "güncel fiyat" ifadesi kullanılmaz.

### H11 – Favoriye ekleme · 5.7 · MVP
**Kararsız bir kullanıcı olarak** beğendiğim ürünleri kaydetmek **istiyorum**, **böylece** sonra geri dönüp karşılaştırabilirim.
- Tek dokunuşla ekle/çıkar, onay penceresi yok, kısa bildirim (toast) + geri al.
- Favoriler ekranında güncel en düşük fiyat, son kontrol zamanı ve değişim oku (↑ ↓).
- Favori için giriş yapmak gerekir; giriş yapmamışsa nedeni söylenerek giriş ekranına yönlendirilir.

### H12 – Fiyat alarmı · 5.7 · Olursa iyi
**Acelesi olmayan bir veli olarak** tablet için hedef fiyat belirleyip fiyat düşünce haber almak **istiyorum**, **böylece** sürekli uygulamayı kontrol etmem.
- Hedef fiyat girilir; bildirim izni ancak bu anda ve nedeni açıklanarak istenir.
- Fiyat hedefin altına düşünce bildirim: "Galaxy Tab A9 hedef fiyatının altına düştü: 6.499 TL".
- Aynı ürün için günde en fazla 1 bildirim.

### H13 – Tasarruf raporu · 5.8 · Olursa iyi
**Bütçesini takip eden bir öğrenci olarak** ALTIVIA sayesinde ne kadar tasarruf edebileceğimi görmek **istiyorum**, **böylece** uygulamanın işe yaradığını hissederim.
- İncelenen ürün ile seçilen alternatif arasındaki fark "olası tasarruf" olarak gösterilir.
- Varsayım açıkça yazılır: "Ürünler benzer ihtiyacı karşılıyorsa ve fiyatlar güncelse".

### H14 – Yorum özeti · 5.6 · Olursa iyi
**Bir kullanıcı olarak** ürün hakkındaki yorumların kısa özetini görmek **istiyorum**, **böylece** yüzlerce yorum okumam.
- Yalnızca kullanımına izin verilen yorumlar kullanılır.
- Veri yoksa "Bu ürün için yorum analizi mevcut değil" yazılır, uydurulmaz.

### H15 – Girişsiz deneme · UX · MVP
**Uygulamayı yeni indiren biri olarak** hesap açmadan asistanı ve aramayı denemek **istiyorum**, **böylece** işe yarayıp yaramadığına üye olmadan karar veririm.
- Arama, asistan, ürün detayı ve karşılaştırma girişsiz çalışır.
- Favori, alarm ve tasarruf raporu giriş gerektirir.
- Ana sayfadan öneriye en fazla 2 adım.

### H16 – Hesabımı ve verilerimi silme · Güvenlik/KVKK · MVP
**Gizliliğine önem veren bir kullanıcı olarak** hesabımı tüm verilerimle silmek **istiyorum**, **böylece** kişisel bilgilerim uygulamada kalmaz.
- Profil → "Hesabı sil": geri alınamaz olduğu için onay penceresi ister.
- Favoriler, alarmlar, aramalar ve profil kaydı birlikte silinir.

### H17 – Bağlantı yokken ne olduğunu anlama · UX · MVP
**Metroda internetsiz kalan bir kullanıcı olarak** uygulamanın donması yerine ne olduğunu ve ne yapacağımı görmek **istiyorum**.
- "İnternet bağlantın yok. Tekrar dene." mesajı + tekrar dene butonu.
- Favoriler son bilinen hâliyle (önbellekten) görünür, "son güncelleme" zamanıyla.

## Hikâyelerden çıkan ekran listesi (Faz 2'ye girdi)

**Gezinme önerisi:** alt sekme çubuğu – **Ana sayfa · Asistan · Favoriler · Profil**. Diğer ekranlar bu sekmelerin üzerine açılır.

| # | Ekran | İçerik | Hikâyeler | Giriş gerekir mi? |
|---|---|---|---|---|
| E1 | Açılış (splash) | Logo, slogan; < 2 sn | – | Hayır |
| E2 | Giriş / Kayıt | E-posta + şifre (Supabase Auth), şifre kuralları, "Neden hesap?" açıklaması | H11, H15 | – |
| E3 | Ana sayfa | Arama çubuğu, kategoriler, 3–4 örnek istek butonu, "Asistana sor" | H1, H15 | Hayır |
| E4 | Yapay zekâ asistanı | Sohbet, "anladığım" etiketleri (bütçe dâhil, düzenlenebilir), netleştirme sorusu butonları, öneri kartları, "Yeni arama" | H1–H5, H9 | Hayır |
| E5 | Ürün sonuçları | Kart listesi: görsel, ad, en düşük fiyat, satıcı, son kontrol, F/P rozeti, demo rozeti; filtre/sıralama | H1, H10 | Hayır |
| E6 | Ürün detayı | Özellik tablosu, satıcı fiyat listesi, "Neden bu ürün?", yorum özeti, favori / alarm / karşılaştırmaya ekle | H6, H9, H10, H14 | Hayır (favori/alarm için evet) |
| E7 | Karşılaştırma | 2–3 ürün yan yana, en iyi değer vurgusu, artılar/eksiler | H7 | Hayır |
| E8 | F/P açıklaması (alt sayfa / bottom sheet) | Formül ve ağırlıklar, sade dille | H8 | Hayır |
| E9 | Favoriler | Liste, fiyat değişim oku, son kontrol, alarm durumu | H11, H12, H17 | Evet |
| E10 | Fiyat alarmı kurma (alt sayfa) | Hedef fiyat, bildirim izni açıklaması | H12 | Evet |
| E11 | Tasarruf raporu | Olası toplam tasarruf, ürün bazlı farklar, varsayımlar | H13 | Evet |
| E12 | Profil / Ayarlar | E-posta, tema (açık/koyu), bildirim ayarları, çıkış, **hesabı sil** | H16 | Evet |
| E13 | Durum ekranları (ortak bileşen) | Boş, yükleniyor (iskelet), hata, çevrimdışı – her biri sonraki adımı önerir | H17 | – |

> Faz 2 dosyasındaki ekran listesiyle farkı: **E8 F/P açıklaması**, **E10 alarm alt sayfası** ve **E12 Profil/Ayarlar** (hesap silme burada) eklendi. Proje önerisindeki "Bütçe belirleme alanı" ayrı ekran değil; E4'te düzenlenebilir bütçe etiketi ve E5'te fiyat filtresi olarak yer alıyor.

## Onaylanan kararlar
1. **Girişsiz kullanım (H15):** Arama, asistan, ürün detayı ve karşılaştırma girişsiz; favori, alarm ve tasarruf raporu girişli.
2. **Öneri sayısı (H1):** Asistan cevabında en fazla 5 ürün.
3. **Alt sekmeler:** Ana sayfa · Asistan · Favoriler · Profil.
