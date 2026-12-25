/**
 * Bilinen açılışların kilit hamleleri için elle yazılmış fikir notları.
 * Anahtar: başlangıçtan o hamleye kadar SAN dizisi (şah/mat işareti yazılmaz).
 * why: hamlenin fikri · then: rakip ne yaparsa ne olur (yazılmazsa tahtadan otomatik kurulur)
 */
export interface OpeningNote {
  why: string;
  then?: string;
}

const NOTES: Record<string, OpeningNote> = {
  'e4': { why: 'Merkeze yerleşir, d5 ve f5 karelerini tutar; f1 fili ile vezirin yolunu aynı anda açar.', then: 'Rakip 1...e5 ile merkezi paylaşabilir ya da 1...c5 ile kenardan savaşabilir. İkisinde de sıradaki işin hızlı gelişim.' },
  'd4': { why: 'Merkeze yerleşir ve e5 ile c5 karelerini tutar. e4 piyonundan farkı, vezirin onu baştan korumasıdır.', then: 'Rakip 1...d5 ile seni durdurursa c4 ile o piyona vurursun; 1...Nf6 oynarsa e4 karesi için mücadele başlar.' },
  'c4': { why: 'd5 karesini kenardan tutar. Merkez piyonlarını ilk hamlede bağlamadan rakibin planını bekler.', then: 'Rakip 1...e5 oynarsa renkler ters bir Sicilya doğar ve sen bir tempo öndesin.' },
  'Nf3': { why: 'Taş geliştirir ve d4 ile e5 karelerini gözler. Hangi piyonu süreceğini gizli tutar.' },
  'e4 e5': { why: 'Merkezde eşit yer alır, d4 karesini tutar ve f8 filine yol açar.', then: 'Beyaz 2.Nf3 ile e5 piyonuna saldırır; en doğal koruma 2...Nc6 ile taş geliştirmektir.' },
  'e4 e5 Nf3': { why: 'Gelişirken e5 piyonuna saldırır; rakibi bu piyonu düşünmeye zorlar.', then: 'Rakip 2...Nc6 ile korur. 2...Nf6 oynarsa Petrov doğar: o da senin e4 piyonuna saldırır.' },
  'e4 e5 Nf3 Nc6': { why: 'e5 piyonunu taş geliştirerek korur ve d4 karesine bakar.', then: 'Beyaz filini Bc4 (İtalyan) veya Bb5 (İspanyol) ile çıkarır ya da d4 ile merkezi hemen açar.' },
  'e4 e5 Nf3 Nf6': { why: 'Korumak yerine karşı saldırır: e5 düşerse e4 de düşer.', then: '3.Nxe5 üzerine hemen 3...Nxe4 alma; önce 3...d6 ile atı kov. Aksi hâlde 4.Qe2 başını ağrıtır.' },
  'e4 e5 Nf3 d6': { why: 'e5 piyonunu sağlamca korur ama f8 filini içeride bırakır.' },
  'e4 e5 Nf3 Nc6 Bc4': { why: 'Fil f7 karesine bakar: oyunun başında orayı yalnız şah korur. Kısa rok da hazırdır.', then: 'Rakip 3...Bc5 oynarsa c3 ve d4 ile merkez kurmayı düşün; 3...Nf6 oynarsa e4 piyonunu koru ya da Ng5 ile f7\'yi sıkıştır.' },
  'e4 e5 Nf3 Nc6 Bc4 Bc5': { why: 'Simetrik cevap: fil f2 karesine ve d4\'e bakar, rok hazırlanır.', then: 'Beyaz 4.c3 ile d4\'ü hazırlar; 4...Nf6 ile e4\'e saldırıp tempo kazan.' },
  'e4 e5 Nf3 Nc6 Bc4 Bc5 c3': { why: 'd4 sürüşünü hazırlar: rakip d4\'te alırsa c piyonuyla geri alıp merkeze iki piyon koyarsın.', then: 'Rakip 4...Nf6 ile e4\'e saldırır; d3 sakin, d4 ise keskin oyundur.' },
  'e4 e5 Nf3 Nc6 Bc4 Bc5 b4': { why: 'Evans Gambiti: bir piyon verip fili oyalarsın; c3 ve d4 tempoyla gelir.', then: 'Rakip 4...Bxb4 alırsa 5.c3 fili kovar, hemen ardından d4 merkezi açar.' },
  'e4 e5 Nf3 Nc6 Bc4 Nf6': { why: 'Taş geliştirir ve e4 piyonuna saldırır.', then: 'Beyaz 4.Ng5 ile f7\'yi iki kez tehdit ederse en iyi çare 4...d5 ile filin hattını kapatmaktır.' },
  'e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5': { why: 'Aynı taşı ikinci kez oynar ama karşılığı var: at ve fil birlikte f7 karesine saldırır.', then: 'Rakip 4...d5 oynar; 5.exd5 sonrası 5...Nxd5 alırsa 6.Nxf7 fedası şahı ortaya çeker. Doğru cevap 5...Na5.' },
  'e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 d5 exd5 Na5': { why: 'Doğru savunma: fili kovar ve d5\'te almanın getireceği Nxf7 fedasından kaçınır.', then: '6.Bb5+ c6 sonrası siyah bir piyon eksiktir ama taşları daha hızlı çıkar.' },
  'e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 d5 exd5 Nxd5': { why: 'Piyonu geri alır ama tehlikelidir: d5 atı c4 filinin çaprazında kalır.', then: 'Beyaz 6.Nxf7 ile at feda eder; 6...Kxf7 7.Qf3+ sonrası şah atı korumak için merkeze çıkmak zorunda kalır.' },
  'e4 e5 Nf3 Nc6 Bb5': { why: 'e5 piyonunu koruyan ata baskı yapar. Hemen kazanç değil, uzun vadeli merkez baskısı arar.', then: 'Rakip 3...a6 ile sorarsa 4.Ba4 ile baskıyı koru; 4.Bxc6 ise piyon yapısını bozan Değişim Varyantı\'dır.' },
  'e4 e5 Nf3 Nc6 Bb5 a6': { why: 'File niyetini sorar: atı al ya da geri çekil. Gerekince b5 ile fili kovabilmeyi hazırlar.', then: 'Beyaz 4.Bxc6 dxc6 5.Nxe5 ile piyon kazanamaz; 5...Qd4 hem ata hem e4\'e saldırır ve piyonu geri alır.' },
  'e4 e5 Nf3 Nc6 Bb5 Nf6': { why: 'Berlin: korumak yerine e4 piyonuna saldırır ve rok hazırlar.', then: 'Beyaz 4.O-O oynarsa 4...Nxe4 alınabilir; beyaz merkezi açıp piyonu geri kazanır.' },
  'e4 e5 Nf3 Nc6 d4': { why: 'Merkezi hemen açar. Hızlı gelişen taraf açık merkezden kazançlı çıkar.', then: 'Rakip 3...exd4 alır; 4.Nxd4 ile at merkeze oturur.' },
  'e4 e5 Nf3 Nc6 d4 exd4 Nxd4': { why: 'Piyonu geri alırken atı merkezin ortasına yerleştirir.', then: 'Rakip 4...Nf6 ile e4\'e ya da 4...Bc5 ile d4 atına saldırır.' },
  'e4 e5 Nc3': { why: 'e4 piyonunu korur ve d5\'i tutar. f piyonunun yolu açık kalır: sırada f4 olabilir.' },
  'e4 e5 f4': { why: 'Şah Gambiti: e5 piyonunu merkezden çekmek ve f hattını kale için açmak ister.', then: 'Rakip 2...exf4 alırsa 3.Nf3 oyna; bu, h4\'ten gelecek vezir şahını önler.' },
  'e4 c5': { why: 'd4 karesini c piyonuyla tutar. Beyaz d4 oynarsa kenar piyonunu merkez piyonuyla değişmiş olursun.', then: 'Beyaz 2.Nf3 ve 3.d4 ile merkezi açar; sen de yarı açık c hattında oynarsın.' },
  'e4 c5 Nf3': { why: 'Gelişir ve d4 sürüşünü hazırlar.', then: 'Rakibin ikinci hamlesi türü belirler: 2...d6, 2...Nc6 ya da 2...e6.' },
  'e4 c5 Nf3 d6': { why: 'e5 karesini tutar ve beyazın e5 sürüşünü önler; c8 filine yol açar.', then: 'Beyaz 3.d4 oynar; 3...cxd4 4.Nxd4 Nf6 ile e4 piyonuna saldırırsın.' },
  'e4 c5 Nf3 Nc6': { why: 'Gelişir ve d4 karesine baskıyı artırır.', then: 'Beyaz 3.d4 ile merkezi açar ya da 3.Bb5 ile bu atı hemen sıkıştırır.' },
  'e4 c5 Nf3 e6': { why: 'd5 sürüşünü hazırlar ve f8 filine yol açar; taş yerleşimini esnek bırakır.' },
  'e4 c5 Nf3 d6 d4': { why: 'Merkezi açar ve taşları hızla oyuna sokmak ister.', then: 'Rakip 3...cxd4 alır: beyaz gelişimde önde, siyah merkezde bir piyon fazla.' },
  'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6': { why: 'e4 piyonuna saldırıp beyazı onu korumaya zorlar.', then: 'Beyaz 5.Nc3 ile korur; böylece c piyonu arkada kalır ve c4 ile merkezi kilitleyemez.' },
  'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6': { why: 'Najdorf: b5 karesini beyazın at ve filine kapatır, kendi b5 genişlemesini hazırlar.', then: 'Beyaz 6.Bg5, 6.Be3 ya da 6.Be2 seçer; siyah çoğu zaman ...e5 ile d4 atını kovar.' },
  'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 g6': { why: 'Ejderha: fil g7\'den uzun çapraza, d4 ve c3 karelerine bakar.', then: 'Beyaz Be3, f3, Qd2 ve uzun rok kurarsa iki taraf birbirinin şahına koşar. Tempo her şeydir.' },
  'e4 c5 c3': { why: 'd4 sürüşünü destekler; alınırsa c piyonuyla geri alıp merkeze iki piyon koyar.', then: 'c3 dolu olduğu için at oraya çıkamaz: rakip 2...d5 ile veziri rahatça merkeze getirebilir.' },
  'e4 c5 Nc3': { why: 'd5 karesini sıkıca tutar; genellikle g3 ve Bg2 ile kapalı bir oyun ya da f4 ile şah kanadı saldırısı hazırlar.' },
  'e4 e6': { why: 'Bir sonraki hamlede d5 ile e4\'e vurmayı hazırlar. Yapı sağlamdır; bedeli c8 filinin içeride kalmasıdır.', then: 'Beyaz 2.d4 oynar, sen 2...d5 ile merkeze hemen meydan okursun.' },
  'e4 e6 d4 d5': { why: 'e4 piyonuna saldırır; beyaz karar vermek zorunda: ilerle, değiş ya da koru.', then: '3.e5 oynanırsa merkezi c5 ile alttan yık; 3.Nc3 gelirse ...Nf6 ya da ...Bb4 ile baskı kur.' },
  'e4 e6 d4 d5 e5': { why: 'Alan kazanır ve f6 karesini siyah ata kapatır.', then: 'Rakip 3...c5 ile d4 piyonuna vurur; c3 ile destekle. Zincirin tabanı d4\'tür.' },
  'e4 e6 d4 d5 e5 c5': { why: 'Zincirin tabanına vurur: d4 sarsılırsa e5 de sallanır.', then: 'Beyaz 4.c3 ile destekler; ...Nc6 ve ...Qb6 ile d4\'e baskıyı artır.' },
  'e4 e6 d4 d5 Nc3 Bb4': { why: 'Winawer: e4\'ü koruyan atı şaha bağlar ve merkezdeki baskıyı artırır.', then: 'Beyaz 4.e5 c5 5.a3 oynarsa 5...Bxc3+ ile piyon yapısını bozarsın ama siyah karelerin filini verirsin.' },
  'e4 c6': { why: 'd5 sürüşünü c piyonuyla destekler. Fransız\'dan farkı, c8 filinin dışarı çıkabilmesidir.', then: 'Beyaz 2.d4 d5 sonrası ilerler, değişir ya da korur.' },
  'e4 c6 d4 d5': { why: 'Merkeze meydan okur; e4 alınırsa d5\'i c piyonuyla geri alıp merkezde piyon tutarsın.', then: '3.e5 oynanırsa fili ...Bf5 ile zincirin dışına çıkar, sonra ...e6 oyna.' },
  'e4 c6 d4 d5 e5 Bf5': { why: 'Fili ...e6 ile kapanmadan önce dışarı çıkarır: Caro-Kann\'ın Fransız\'a üstünlüğü budur.' },
  'e4 d5': { why: 'e4 piyonuna hemen saldırır ve merkezi daha ilk hamlede açar.', then: '2.exd5 Qxd5 3.Nc3 beyaza tempo kazandırır; vezir a5\'e ya da d6\'ya çekilir. 2...Nf6 ise piyonu atla geri almayı amaçlar.' },
  'e4 d6': { why: 'Pirc fikri: beyazın merkez kurmasına izin verir, sonra onu taşlarla ve ...e5 ya da ...c5 ile vurur.' },
  'e4 g6': { why: 'Fil g7\'den merkeze bakar. Beyaza alan verir ama o merkezi hedef yapar.' },
  'e4 Nf6': { why: 'Alekhine: beyazın piyonlarını ileri çeker, sonra o uzamış merkeze saldırır.', then: '2.e5 Nd5 sonrası siyah ...d6 ile zinciri kemirir.' },
  'd4 d5': { why: 'e4 sürüşünü durdurur ve merkezde eşit yer alır.', then: 'Beyaz 2.c4 ile d5\'e kenardan vurur.' },
  'd4 d5 c4': { why: 'd5 piyonuna kenardan vurur. Gerçek bir gambit değildir: alınan piyon kolayca geri kazanılır.', then: 'Rakip 2...dxc4 alıp ...b5 ile tutmaya çalışırsa a4 ile o zinciri hemen kır.' },
  'd4 d5 c4 e6': { why: 'd5\'i piyonla destekler ve f8 filine yol açar. Bedeli c8 filinin bir süre içeride kalmasıdır.', then: 'Beyaz Nc3 ve Bg5 ile d5\'in savunucularına baskı yapar.' },
  'd4 d5 c4 c6': { why: 'd5\'i c piyonuyla destekler; c8 filinin yolu açık kalır.', then: 'd5\'te değişim olursa c piyonuyla geri alırsın; merkez piyonun yerinde kalır.' },
  'd4 d5 c4 dxc4': { why: 'Piyonu alır; amaç onu saklamak değil, beyaz geri alırken hızla gelişmek ve ...c5 ile merkeze vurmaktır.', then: 'Beyaz 3.e4 ya da 3.Nf3 ile merkez kurar.' },
  'd4 d5 c4 e6 Nc3 Nf6 Bg5': { why: 'd5\'i koruyan atı vezire bağlar; d5 üzerindeki baskı dolaylı olarak artar.', then: 'Rakip ...Be7 ile açmazı çözer. Hemen Bxf6 aceleye gerek yok; baskı daha değerlidir.' },
  'd4 d5 Bf4': { why: 'Londra: fili e3 ile kapanmadan önce dışarı çıkarır. Ardından e3, c3, Nd2 ile sağlam bir üçgen kurulur.', then: 'Rakip ...c5 ve ...Qb6 ile b2\'ye saldırırsa Qb3 ile karşıla.' },
  'd4 Nf6': { why: 'e4 karesini tutar ve beyazın iki piyonla merkez kurmasını geciktirir; planını gizler.' },
  'd4 Nf6 c4': { why: 'd5 karesini tutar ve ata c3\'te yer bırakır; merkez genişler.', then: '2...e6 Nimzo/Vezir Hint, 2...g6 Şah Hint/Grünfeld kapısını açar.' },
  'd4 Nf6 c4 g6': { why: 'Fili g7\'ye hazırlar. Beyaza merkezi bırakır, sonra ona vurur.', then: '3.Nc3 sonrası 3...d5 Grünfeld, 3...Bg7 Şah Hint olur.' },
  'd4 Nf6 c4 g6 Nc3 Bg7 e4 d6': { why: 'Şah Hint: e5 karesini tutar ve ...e5 vuruşunu hazırlar.', then: 'Merkez kapanırsa yönler ayrılır: beyaz vezir kanadında c5, siyah şah kanadında ...f5 oynar.' },
  'd4 Nf6 c4 g6 Nc3 d5': { why: 'Grünfeld: merkezi beyaza verir, sonra ...c5 ve g7 filiyle ona saldırır.', then: '4.cxd5 Nxd5 5.e4 Nxc3 6.bxc3 sonrası hedefin d4 piyonudur.' },
  'd4 Nf6 c4 e6 Nc3 Bb4': { why: 'Nimzo-Hint: c3 atını bağlar; böylece beyaz e4 sürüşünü kolayca oynayamaz.', then: 'Beyaz 4.Qc2 ile çift piyonu önler ya da 4.e3 ile gelişir.' },
  'd4 Nf6 c4 e6 Nf3 b6': { why: 'Vezir Hint: fil b7\'den ya da a6\'dan e4 ve c4 karelerine bakar.' },
  'd4 Nf6 c4 e6 g3': { why: 'Katalan: g2 fili uzun çaprazda d5 ve b7 üzerinde uzun süreli baskı kurar.', then: 'Rakip ...d5 ve ...dxc4 ile piyonu alırsa çapraz açılır; piyonu geri almak için acele etmen gerekmez.' },
  'd4 Nf6 c4 c5': { why: 'd4\'e hemen vurur; beyaz d5 ile ilerlerse asimetrik, keskin Benoni yapıları doğar.' },
  'd4 f5': { why: 'e4 karesini tutar ve şah kanadında alan kazanır. Bedeli şahın önünün biraz açılmasıdır.' },
  'c4 e5': { why: 'Merkeze yerleşir; roller değişmiş bir Sicilya oynarsın.', then: 'Beyaz Nc3, g3 ve Bg2 ile d5 karesini ele geçirmeye çalışır.' },
};

const clean = (sans: string[]) => sans.map((s) => s.replace(/[+#]/g, '')).join(' ');

export function noteFor(sans: string[]): OpeningNote | undefined {
  return NOTES[clean(sans)];
}

/** Testler için: tüm not anahtarları */
export const NOTE_KEYS = Object.keys(NOTES);
