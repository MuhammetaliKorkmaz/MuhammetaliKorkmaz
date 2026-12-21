# ♞ Satranç Antrenörü

Kendi oynadığın oyunlardan ve açılışlarından öğrenen, kişisel satranç çalışma uygulaması.
Senin ve kardeşinin bilgisayarında çalışır; tüm veriler o bilgisayarda kalır.

## Ne yapar?

- **Oyunları otomatik getirir.** Chess.com kullanıcı adını gir, "Chess.com oyunlarını getir"e bas. Aylık arşivler
  sırayla ve beklemeli indirilir. Bitmiş aylar bir daha indirilmez, sadece içinde bulunulan ay yeniden kontrol edilir.
  İstersen PGN de yapıştırabilirsin.
- **Stockfish ile analiz eder.** Her hamle için en iyi 3 varyant (MultiPV), değerlendirme ve sınıflandırma:
  kitap, en iyi, iyi, kusurlu (?!), hata (?), büyük hata (??). Her iki taraf için isabet yüzdesi de hesaplanır.
- **"Neden?" sorusunu cevaplar.** Her hamle için:
  - *Bunu oynarsan rakip şunu yapar:* rakibin en iyi cevabı ve devamı, sonunda ne kadar materyal kaybettiğin,
  - *Daha iyisi neydi:* motorun önerdiği hamle ve fikri,
  - *Taktik motifler:* çatal, açmaz, açarak saldırı, asılı (korumasız) taş, şah güvenliğinin zayıflaması,
  - *Deneme modu:* tahtada istediğin hamleyi oyna, motor anında rakibin cevabını ve sonucunu gösterir,
  - *İnsanlar ne oynuyor?:* senin reytingindeki oyuncuların bu pozisyonda en çok ne oynadığı (Lichess verisi),
  - *Konumsal prensipler:* gelişim, rok, merkez, erken vezir, aynı taşı tekrar oynamak, çift/izole/geçer piyon,
    açık hatta kale, kenardaki at, öndeyken/gerideyken değişim, oyun sonunda aktif şah,
  - *Oyun özeti:* isabet yorumu, hata sayıları, hataların hangi evrede yoğunlaştığı, en pahalı hamle.
  - Bütün bu açıklamalar **hazır Türkçe cümlelerle** üretilir; internet veya API anahtarı gerekmez.
    Cümleler `src/i18n/phrases.tr.ts` dosyasında toplanmıştır, istediğin gibi düzenleyebilirsin.
  - *Claude ile açıkla (isteğe bağlı ek):* aynı motor verisini daha serbest bir dille anlatır, sorularını cevaplar.
    Claude hamle **hesaplamaz**; uygulama Claude olmadan da tam çalışır.
- **Açılış çalışması.**
  - Kendi oyunlarından beyaz ve siyah için **repertuvar ağacı**: her hamlede kaç oyun, puan yüzdesi, ortalama kayıp.
  - **Kitapla karşılaştırma** (Lichess ustalar veritabanı): kitaptan ilk nerede çıkıldığı, kitapta ne oynandığı.
  - **Tekrar eden açılış hataları:** aynı pozisyonda kaç kez hata yaptığın.
- **Antrenman kartları (aralıklı tekrar).** Analiz edilen oyunlardaki hatalarından otomatik bulmaca üretilir
  (elle bulmaca hazırlamaya gerek yok): açılış hataları, oyun hataları ve rakibin hatasını cezalandırmayı kaçırdığın
  anlar. Doğru bildiklerin seyrek, yanlış yaptıkların sık karşına çıkar. Yanlış bir hamle oynarsan neden yanlış
  olduğu canlı motorla gösterilir.
- **İki oyuncu.** Her oyuncunun (sen ve kardeşin) oyunları, analizleri ve kartları ayrı tutulur. Üst menüden geçiş yapılır.

## Kurulum (bir kerelik)

1. [Node.js](https://nodejs.org) LTS sürümünü kur.
2. Bu depoyu bilgisayarına indir:
   ```bash
   git clone https://github.com/MuhammetaliKorkmaz/MuhammetaliKorkmaz.git
   cd MuhammetaliKorkmaz/chess-trainer
   ```

## Çalıştırma

- **Windows:** `chess-trainer` klasöründeki **`Baslat.bat`** dosyasına çift tıkla.
- **macOS / Linux:** `./baslat.sh`
- Ya da elle: `npm install` (ilk sefer) ve ardından `npm start`.

Tarayıcıda **http://localhost:5180** açılır. Pencere açık kaldığı sürece uygulama çalışır.

**Masaüstü uygulaması gibi kullanmak için:** Chrome veya Edge'de adres çubuğundaki "Uygulamayı yükle" simgesine tıkla.
Masaüstüne simge gelir ve uygulama kendi penceresinde açılır. (Yine de arkada `Baslat.bat` çalışıyor olmalı.)

> **Önemli:** Veriler tarayıcının yerel veritabanında, `localhost:5180` adresine bağlı olarak saklanır. Farklı bir
> tarayıcı veya port kullanırsan oyunlar görünmez. Başka bilgisayara taşımak ve yedeklemek için
> **Ayarlar → Yedekleme** bölümünü kullan.

## İlk kullanım

1. **Ayarlar → Oyuncular:** kendin ve kardeşin için birer oyuncu ekle, Chess.com kullanıcı adlarını gir.
2. **Oyunlar:** "Chess.com oyunlarını getir" → "Listedeki 10 oyunu analiz et". Analiz arka planda sürer,
   sayfalar arasında gezinebilirsin.
3. Bir oyuna tıkla: hamleler arasında ◀ ▶ (veya klavye okları) ile gez. Kırmızı hamlelerine tıkla ve "neden"ini oku.
   Tahtada farklı bir hamle oynayarak "ya şunu oynasaydım?" sorusunu dene.
4. **Açılışlar:** repertuvarını gez, "Bu pozisyonda kitapta ne oynanıyor?" ile kitapla karşılaştır.
5. **Antrenman:** her gün sırası gelen kartları çöz.

İsteğe bağlı:
- **Claude açıklamaları:** Ayarlar → Açıklamalar bölümüne [console.anthropic.com](https://console.anthropic.com)
  adresinden alınan API anahtarını gir ve "Claude ile açıkla"yı işaretle. Anahtar sadece o bilgisayarda saklanır.
  (Kullanım ücretlidir; kapalıyken kural tabanlı Türkçe açıklamalar kullanılır.)
- **Lichess tokeni:** Kitap / "insanlar ne oynuyor" verisi hata verirse lichess.org → Tercihler → API erişim
  tokenleri bölümünden izin seçmeden bir token oluşturup Ayarlar'a gir.

## Geliştirme

```bash
npm run dev        # geliştirme sunucusu (otomatik yenilenir)
npm test           # birim + gerçek Stockfish ile uçtan uca testler
npm run typecheck  # TypeScript kontrolü
npm run build      # üretim derlemesi (dist/)
```

### Mimari

Kod katmanlıdır; her katman sadece içteki katmanlara bağımlıdır. Bu sayede tasarım ve özellikler bağımsız
değiştirilebilir, ileride mobil veya web sürümü aynı çekirdeği kullanabilir.

```
src/
  domain/          Saf satranç ve öğrenme mantığı (React, tarayıcı, ağ YOK) — en çok test edilen kısım
    types.ts         Veri modelleri (oyun, analiz, kart, ayarlar)
    ports.ts         Dış dünyadan beklenen yetenekler: AnalysisEngine, OpeningBook, HumanMovePredictor, Explainer
    chess/           PGN/UCI/SAN dönüşümleri, motif tespiti için tahta geometrisi
    analysis/        Kazanma yüzdesi, hamle sınıflandırma, isabet
    motifs/          Taktik motif tespiti (çatal, açmaz, asılı taş, şah güvenliği...)
    concepts/        Konumsal kavram tespiti (gelişim, rok, merkez, piyon yapısı, açık hat...)
    explain/         "Neden?" katmanı: MoveInsight (yapılandırılmış veri), hazır cümlelerle açıklayıcı, oyun özeti
    openings/        Repertuvar ağacı, açılış istatistikleri, kitaptan sapma
    training/        Kart üretimi ve aralıklı tekrar (SM-2)
  services/        Portların somut uygulamaları (değiştirilebilir adaptörler)
    engine/          UCI ayrıştırıcı + UciEngine (Web Worker'da Stockfish WASM)
    chesscom/        Chess.com PubAPI istemcisi (sıralı, beklemeli istek kuyruğu)
    lichess/         Lichess açılış gezgini (kitap + reyting bazlı insan istatistiği)
    llm/             Claude açıklayıcısı
  storage/         IndexedDB (Dexie) şeması, depolar, yedekleme
  application/     Kullanım senaryoları: oyun analizi, senkron, açıklama, arka plan analiz kuyruğu, bağımlılık kabı
  features/        Ekranlar: games, review, openings, training, settings
  ui/              Ortak bileşenler (tahta, değerlendirme çubuğu, hamle listesi) ve tema (theme.css)
  i18n/            Türkçe etiketler ve hazır cümle bankası (phrases.tr.ts)
```

Sık yapılacak değişiklikler:
- **Tasarım:** renkler ve ölçüler `src/ui/theme.css` içindeki değişkenlerde.
- **Açıklama cümleleri:** `src/i18n/phrases.tr.ts` (hazır cümle bankası; her durum için birden çok söyleyiş).
- **Yeni konumsal kavram:** `domain/concepts/concepts.ts` → `ConceptKind` + kural; cümlesi `phrases.tr.ts`, etiketi `i18n/tr.ts`.
- **Yeni taktik motif:** `domain/motifs/motifs.ts` → `MotifKind` + dedektör; metni `templateExplainer.ts` ve `i18n/tr.ts`.
- **Hata eşikleri:** `domain/analysis/classify.ts` → `CLASS_THRESHOLDS`.
- **Başka motor/kitap/açıklayıcı:** ilgili portu uygulayan yeni bir sınıf yaz, `application/container.ts`'te bağla.
  (Örn. Maia modeli `HumanMovePredictor` olarak takılabilir.)

## Yol haritası

- [ ] Maia ile "bu reytingde insanların oynayacağı hamle" tahmini (şu an Lichess istatistiği kullanılıyor)
- [ ] Açılış repertuvarını kart olarak çalışma (kitap hamlelerini ezberleme modu)
- [ ] Oyun içi zaman kullanımı analizi (Chess.com PGN'indeki saat bilgisi)
- [ ] Gelişim grafikleri (isabet, hata sayısı, açılış başarısı zamanla)
- [ ] Masaüstü paketi (Tauri) — `Baslat.bat` gerektirmeden çift tıklanan uygulama
- [ ] Web/mobil yayın: Claude anahtarını sunucuda tutan proxy, isteğe bağlı bulut senkronu

## Lisans

Stockfish GPL v3 lisanslıdır. Bu proje de GPL-3.0-or-later olarak düşünülmüştür; kişisel kullanımda bir yükümlülük
yoktur, uygulama yayınlanırsa kaynak kodunun da açık olması gerekir.
