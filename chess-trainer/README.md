# Satranç Antrenörü

Kendi oynadığın oyunlardan ve açılışlarından öğrenen, kişisel satranç çalışma uygulaması.
Senin ve kardeşinin bilgisayarında çalışır; tüm veriler o bilgisayarda kalır.

## Ne yapar?

- **Oyunları otomatik getirir.** Chess.com kullanıcı adını gir; uygulama açılınca, açık kaldıkça 10 dakikada bir ve
  pencereye dönünce yeni maçlarını kendisi çekip analiz eder (Ayarlar → Analiz'den kapatılır; ilk seferde yalnız son 10 oyun
  analiz edilir). Aylık arşivler
  sırayla ve beklemeli indirilir. Bitmiş aylar bir daha indirilmez, sadece içinde bulunulan ay yeniden kontrol edilir.
  İstersen PGN de yapıştırabilirsin.
- **Stockfish ile analiz eder.** Her hamle için en iyi 3 varyant (MultiPV), değerlendirme ve sınıflandırma:
  parlak, harika, en iyi, mükemmel, iyi, kitap, kusurlu, hata, kaçırılan fırsat, büyük hata.
  Oynanan taşın köşesinde sekiz köşeli bir rozet olarak görünür. Her iki taraf için isabet yüzdesi de hesaplanır.
  *Parlak hamle:* en iyi (veya ona çok yakın) olup en az bir hafif taş feda eden ve pozisyonu kaybettirmeyen hamle
  (alacak taş açmazdaysa ya da taş hemen geri alınıyorsa feda değildir; piyon gambitleri ve zaten tamamen kazanılmış pozisyonlardaki fedalar sayılmaz; eşikler `classify.ts` → `BRILLIANT`).
  *Harika:* en iyi hamle tek iyi hamleyse (ikinci aday en az %20 kötü; taş alma ve şah kaçışları hariç).
  *Kaçırılan fırsat:* en iyi hamle en az 2 piyon değerinde materyal kazandırıyordu ve oynanan hamle bunu kaçırdı.
  İnceleme ekranında iki oyuncu için sınıf başına hamle sayıları tablo olarak görünür.
- **"Neden?" sorusunu cevaplar.** Her hamle için:
  - *Bunu oynarsan rakip şunu yapar:* rakibin en iyi cevabı ve devamı, sonunda ne kadar materyal kaybettiğin,
  - *Daha iyisi neydi:* motorun önerdiği hamle ve fikri,
  - *Taktik motifler:* çatal, açmaz, açarak saldırı, asılı (korumasız) taş, şah güvenliğinin zayıflaması,
  - *Deneme modu:* tahtada istediğin hamleyi oyna, motor anında rakibin cevabını ve sonucunu gösterir,
  - *İnsanlar ne oynuyor?:* senin reytingindeki oyuncuların bu pozisyonda en çok ne oynadığı (Lichess verisi),
  - *Konumsal prensipler:* gelişim, rok, merkez, erken vezir, aynı taşı tekrar oynamak, çift/izole/geçer piyon,
    açık hatta kale, kenardaki at, öndeyken/gerideyken değişim, oyun sonunda aktif şah,
  - *Oyun özeti:* isabet yorumu, hata sayıları, hataların hangi evrede yoğunlaştığı, en pahalı hamle.
  - Bütün bu açıklamalar **hazır Türkçe cümlelerle** üretilir; dış bir yapay zekâ servisine veya API anahtarına
    gerek yoktur. Cümleler `src/i18n/phrases.tr.ts` dosyasında toplanmıştır, istediğin gibi düzenleyebilirsin.
- **Açılış çalışması.**
  - **Atlas:** 3865 adlandırılmış açılış ve varyant. Türkçe/İngilizce adla, ECO koduyla ya da hamleyle aranır, ağaç
    olarak gezilir. Her hamlenin yanında neden oynandığı ve rakibin cevabı yazar.
  - **Çalışma:** bir hattı ekle; önce gösterilerek oynanır, sonra ezberden sorulur. Kitapta olan başka bir hamle yanlış
    sayılmaz. Yanlışta taş geri döner, hamlenin neden zayıf ve doğrusunun neden iyi olduğu açıklanır.
  - **Ustalık (%0-100):** doğruluk %40, tazelik %30, derinlik %30. Zamanı gelmeden yapılan tekrar puan kazandırmaz.
    Formülün tamamı `src/domain/openings/mastery.ts` başında yazar.
  - **Pano (çini duvarı):** her hat bir karo; ustalaştıkça tamamlanır. Tekrar zamanı gelen, zayıf kalan ve en iyi
    bilinen açılışlar burada. Altında oyunlarındaki açılışlar: sonuçlar, kitaptan nerede çıktığın, "Hattı çalışmaya ekle".
  - Kendi oyunlarından **repertuvar ağacı**, **tekrar eden açılış hataları** ve açılışa göre sonuçlar.
- **Görsel tahta.**
  - Motorun adayları yandaki listede durur; tahtayı kirletmez. Bir varyantın üzerine gelince sadece o varyantın
    ilk 4 hamlesi numaralı oklarla önizlenir, tıklayınca tahtada denenir.
  - Tehdit okları: kırmızı = senin taşın tehlikede, sarı = rakibin alınabilir taşı.
  - Taş etkileşimi: her hamleden sonra yeni taşın tehdit ettiği (kırmızı), koruduğu (yeşil), kontrol ettiği (mavi)
    kareler ve açılan hatlar (ör. piyon çekilince filin çaprazı, camgöbeği; rakibe açılan hatlar turuncu) anlık parlar.
  - Taş sürüklenerek, tıkla-tıkla ya da klavyeyle (tahta odaktayken ok tuşları + Enter) oynanır.
  - İki tema (Sır: açık, Fırın: koyu), ses düzeyi ve sessize alma Ayarlar'da. Sistemdeki "hareketi azalt" ayarına uyulur.
  - Değerlendirme grafiği: tıklanan noktadaki hamleye gider, hataların renkli noktalarla işaretlidir.
  - Klavye: ← → hamle, ↑ ↓ baş/son, F tahtayı çevir, Esc ana oyuna dön.
- **Antrenman kartları (aralıklı tekrar).** Analiz edilen oyunlardaki hatalarından otomatik bulmaca üretilir
  (elle bulmaca hazırlamaya gerek yok): açılış hataları, oyun hataları ve rakibin hatasını cezalandırmayı kaçırdığın
  anlar. Doğru bildiklerin seyrek, yanlış yaptıkların sık karşına çıkar. Yanlış bir hamle oynarsan neden yanlış
  olduğu canlı motorla gösterilir.
- **İki oyuncu.** Her oyuncunun (sen ve kardeşin) oyunları, analizleri ve kartları ayrı tutulur. Sol menünün altından geçiş yapılır.

## Kurulum (bir kerelik)

1. [Node.js](https://nodejs.org) LTS sürümünü kur.
2. Bu depoyu bilgisayarına indir:
   ```bash
   git clone https://github.com/MuhammetaliKorkmaz/MuhammetaliKorkmaz.git
   cd MuhammetaliKorkmaz/chess-trainer
   ```

## Çalıştırma

- **Windows:** `chess-trainer` klasöründeki **`Baslat.bat`** dosyasına çift tıkla.
  Masaüstüne simge koymak için bir kez **`Kisayol-Olustur.bat`** dosyasını çalıştır; sonra masaüstündeki
  "Satranc Antrenoru" simgesiyle açabilirsin.
- **macOS / Linux:** `./baslat.sh`
- Ya da elle: `npm start`

Başlatıcı her açılışta kendiliğinden şunları yapar:
1. GitHub'dan **son sürümü indirir** (internet yoksa mevcut sürümle devam eder; senin yaptığın değişiklikleri ezmez),
2. Paket listesi değiştiyse paketleri kurar (ilk açılışta birkaç dakika sürer, sonra atlanır),
3. Açık kalmış eski sürümü kapatır,
4. Uygulamayı derler ve **kendi penceresinde açar** (Edge veya Chrome'un uygulama modu; adres çubuğu yoktur).

Siyah komut penceresi açık kaldığı sürece uygulama çalışır; onu kapatınca uygulama da kapanır.
Otomatik güncelleme için bilgisayarda [Git](https://git-scm.com) kurulu olmalı ve proje `git clone` ile indirilmiş olmalı.

> **Önemli:** Veriler tarayıcının yerel veritabanında, `localhost:5180` adresine bağlı olarak saklanır. Farklı bir
> tarayıcı veya port kullanırsan oyunlar görünmez. Başka bilgisayara taşımak ve yedeklemek için
> **Ayarlar → Yedekleme** bölümünü kullan.

## İlk kullanım

1. **Ayarlar → Oyuncular:** kendin ve kardeşin için birer oyuncu ekle, Chess.com kullanıcı adlarını gir.
2. **Oyunlar:** maçların kendiliğinden gelir; daha eskiler için "10 oyunu analiz et"e bas. Analiz arka planda sürer,
   sayfalar arasında gezinebilirsin.
3. Bir oyuna tıkla: hamleler arasında ◀ ▶ (veya klavye okları) ile gez. Kırmızı hamlelerine tıkla ve "neden"ini oku.
   Tahtada farklı bir hamle oynayarak "ya şunu oynasaydım?" sorusunu dene.
4. **Pano:** oyunlarındaki açılışlardan birinde "Hattı çalışmaya ekle"ye bas ya da **Açılışlar**'dan bir hat seç.
5. **Antrenman:** her gün sırası gelen kartları çöz.

İsteğe bağlı:
- **Lichess tokeni:** Kitap / "insanlar ne oynuyor" verisi hata verirse lichess.org → Tercihler → API erişim
  tokenleri bölümünden izin seçmeden bir token oluşturup Ayarlar'a gir.

## Geliştirme

```bash
npm run dev        # geliştirme sunucusu (otomatik yenilenir)
npm test           # birim + gerçek Stockfish ile uçtan uca testler
npm run typecheck  # TypeScript kontrolü
npm run build      # üretim derlemesi (dist/)
npm run openings   # açılış veritabanını lichess-org/chess-openings'ten yeniden üretir
```

### Mimari

Kod katmanlıdır; her katman sadece içteki katmanlara bağımlıdır. Bu sayede tasarım ve özellikler bağımsız
değiştirilebilir, ileride mobil veya web sürümü aynı çekirdeği kullanabilir.

```
src/
  domain/          Saf satranç ve öğrenme mantığı (React, tarayıcı, ağ YOK) — en çok test edilen kısım
    types.ts         Veri modelleri (oyun, analiz, kart, ayarlar)
    ports.ts         Dış dünyadan beklenen yetenekler: AnalysisEngine, OpeningBook, HumanMovePredictor
    chess/           PGN/UCI/SAN dönüşümleri, tahta geometrisi, taş etkileşimi (influence.ts)
    analysis/        Kazanma yüzdesi, hamle sınıflandırma, isabet
    motifs/          Taktik motif tespiti (çatal, açmaz, asılı taş, şah güvenliği...)
    concepts/        Konumsal kavram tespiti (gelişim, rok, merkez, piyon yapısı, açık hat...)
    explain/         "Neden?" katmanı: MoveInsight (yapılandırılmış veri), hazır cümlelerle açıklayıcı, oyun özeti
    openings/        Atlas (catalog), ustalık (mastery), çalışma akışı (studySession), oyun izi (trace), hamle fikirleri (ideas),
                     repertuvar ağacı, istatistik, kitaptan sapma
    training/        Kart üretimi ve aralıklı tekrar (SM-2)
  services/        Portların somut uygulamaları (değiştirilebilir adaptörler)
    engine/          UCI ayrıştırıcı + UciEngine (Web Worker'da Stockfish WASM)
    chesscom/        Chess.com PubAPI istemcisi (sıralı, beklemeli istek kuyruğu)
    lichess/         Lichess açılış gezgini (kitap + reyting bazlı insan istatistiği)
  storage/         IndexedDB (Dexie) şeması, depolar, yedekleme
  application/     Kullanım senaryoları: oyun analizi, senkron, açıklama, arka plan analiz kuyruğu, bağımlılık kabı
  features/        Ekranlar: home (pano), study, openings, games, review, training, settings
  design/          tokens.ts (TÜM renk, yazı, boşluk, köşe, gölge), theme.ts, base.css
  audio/           kit.ts (sesler, Web Audio sentezi), player.ts (ses düzeyi, sessiz), moveSound.ts
  ui/board/        Tahta: sürükleme/tıklama/klavye, taş seti, oklar, işaretler, katmanlar
  ui/components/   Ortak bileşenler (karo, grafik, hamle listesi, boş/yükleniyor/hata ekranları)
  data/            Açılış veritabanı (üretilir) ve ana hatlar
  i18n/            Türkçe etiketler ve hazır cümle bankası (phrases.tr.ts)
```

Sık yapılacak değişiklikler:
- **Yeni tema:** yalnız `src/design/tokens.ts` → `THEMES` içine bir kayıt ekle; Ayarlar'da kendiliğinden görünür.
- **Ses:** `src/audio/kit.ts`. **Açılış fikri:** `src/i18n/openingNotes.tr.ts`. **Ana hat:** `src/data/mainLines.ts`.
- **Açıklama cümleleri:** `src/i18n/phrases.tr.ts` (hazır cümle bankası; her durum için birden çok söyleyiş).
- **Yeni konumsal kavram:** `domain/concepts/concepts.ts` → `ConceptKind` + kural; cümlesi `phrases.tr.ts`, etiketi `i18n/tr.ts`.
- **Yeni taktik motif:** `domain/motifs/motifs.ts` → `MotifKind` + dedektör; metni `templateExplainer.ts` ve `i18n/tr.ts`.
- **Hata eşikleri:** `domain/analysis/classify.ts` → `CLASS_THRESHOLDS`.
- **Başka motor/kitap:** ilgili portu uygulayan yeni bir sınıf yaz, `application/container.ts`'te bağla.
  (Örn. Maia modeli `HumanMovePredictor` olarak takılabilir.)

## Yol haritası

- [ ] Maia ile "bu reytingde insanların oynayacağı hamle" tahmini (şu an Lichess istatistiği kullanılıyor)
- [ ] Oyun içi zaman kullanımı analizi (Chess.com PGN'indeki saat bilgisi)
- [ ] Gelişim grafikleri (isabet, hata sayısı, açılış başarısı zamanla)
- [ ] Masaüstü paketi (Tauri) — `Baslat.bat` gerektirmeden çift tıklanan uygulama
- [ ] Web/mobil yayın, isteğe bağlı bulut senkronu

## Tasarım

Görsel dil ve kararlar [docs/TASARIM.md](docs/TASARIM.md) içinde; önce/sonra görüntüleri `docs/ekranlar/`.

## Lisans

| Parça | Lisans |
| --- | --- |
| Uygulama, "Karo" taş seti, sesler, simgeler | GPL-3.0-or-later (bu proje için yapıldı) |
| Stockfish | GPL v3 |
| Açılış veritabanı ([lichess-org/chess-openings](https://github.com/lichess-org/chess-openings)) | CC0-1.0 |
| Kufam, Atkinson Hyperlegible Next ve Mono | SIL OFL 1.1 |

Kişisel kullanımda bir yükümlülük yoktur; uygulama yayınlanırsa kaynak kodunun da açık olması gerekir.
