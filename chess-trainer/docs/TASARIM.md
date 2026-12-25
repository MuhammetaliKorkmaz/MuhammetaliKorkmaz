# Tasarım yönü: çini atölyesi

Açılış öğrenmek bir çini karoyu bitirmeye benzer: ham bisküviden başlar, kat kat işlenir, fırından sırlı çıkar.
Uygulamanın görünümü, sesi ve ustalık göstergesi bu tek fikirden gelir.

## Renk
- **Manganez moru:** tahta ve iskelet. **Firuze:** eylem ve doğru. **Mercan:** hata ve tehdit.
  **Kehribar:** uyarı. **Kobalt:** bilgi, kontrol.
- Temalar: **Sır** (açık, porselen zemin) ve **Fırın** (koyu, patlıcan moru). Metin kontrastı en az 4.5:1; `tokens.test.ts` denetler.

## Yazı
Başlıkta Kufam (köşeli, kûfi kökenli), metinde Atkinson Hyperlegible Next, hamle ve rakamda Atkinson Hyperlegible Mono.
Hepsi OFL lisanslı ve uygulamayla gelir; internet gerekmez.

## Biçim
- Köşeler keskin (2-3 px). Bölümler yüzen kart değil, ince çizgiyle ayrılır.
- Sekiz köşeli yıldız her yerde aynı anlamı taşır: karo, hamle rozeti, tahtanın koyu karelerindeki hafif doku.
- Yasal hamle küçük bir baklava, alınabilir taş dört köşede üçgen, yanlış hamle mercan çerçeve.

## Ustalık aşamaları
Bisküvi (0), Tahrir (15), Boya (45), Sır (70), Usta (90). Unutuldukça yüzde düşer, karo geri gider.

## Ses
Hepsi Web Audio ile üretilir; ses dosyası yoktur. Taş sesi kısa ve sırlı seramik vuruşu, bildirimler aynı malzemenin çınlaması.
Yanlış sesi cezalandırıcı değil, pes ve kısadır.

## Hareket
Taş bırakıldığı yerden karenin ortasına kayar, reddedilen hamlede eve döner, rakip kısa bir gecikmeyle cevap verir.
İşletim sisteminde "hareketi azalt" açıksa geçişler kapanır.
