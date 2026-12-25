/**
 * HAZIR CÜMLE BANKASI (Türkçe)
 * ---------------------------------------------------------------
 * Açıklamaların tamamı buradaki cümlelerden üretilir; dış bir yapay zekâ servisine gerek yoktur.
 * - Her durum için birden çok söyleyiş vardır; pozisyona göre biri seçilir (aynı pozisyonda hep aynısı).
 * - {suslu_parantez} içindeki adlar yer tutuculardır; cümleyi değiştirirken adlarını koruyun.
 * - Cümle eklemek/değiştirmek için sadece bu dosyayı düzenlemek yeterli.
 *
 * Yer tutucular:
 *   {move}   oynanan hamle (ör. "12...Nf6")   {best}  daha iyi hamle (SAN)
 *   {loss}   kazanma şansı kaybı (%)          {evalBefore} / {evalAfter}  değerlendirme
 *   {reply}  rakibin cevabı (SAN)             {line}  varyant metni
 *   {material} materyal ifadesi ("bir at değerinde materyal")
 */
import type { ConceptKind } from '@/domain/concepts/concepts';
import type { MoveClass } from '@/domain/types';

export type PhraseList = readonly string[];

/** Hamle sınıfına göre ilk cümle. */
export const CLASSIFICATION_PHRASES: Record<MoveClass, PhraseList> = {
  great: [
    '{move} harika bir hamle: bu pozisyonda iyi olan tek hamle buydu, diğer seçenekler belirgin şekilde kötüydü.',
    'Harika: {move} — doğru yolu bulmak kolay değildi, alternatiflerin hepsi pozisyonu bozuyordu.',
  ],
  miss: [
    '{move} ile bir fırsat kaçtı: rakip bir açık vermişti ve kazanç vardı, ama bu hamle onu değerlendirmiyor ({evalBefore} → {evalAfter}).',
    '{move} — kaçırılan fırsat. Rakibin hatasını cezalandıracak hamle vardı; kazanma şansın %{loss} azaldı.',
  ],
  brilliant: [
    '{move} parlak bir hamle (!!): bir taşı feda ediyorsun ama motor bunun en doğru yol olduğunu doğruluyor.',
    'Harika bir fikir: {move} ile taş feda ediyorsun; rakip almak isterse pozisyon senin lehine açılıyor.',
  ],
  book: [
    '{move} bir kitap hamlesi: açılış teorisinde bilinen ve ustaların da oynadığı bir devam.',
    '{move} teoriye uygun. Bu açılışta en çok oynanan hamlelerden biri.',
  ],
  best: [
    '{move} motorun da ilk tercihi — pozisyondaki en iyi hamleyi buldun.',
    '{move} en iyi hamle. Tam olarak motorun önerdiği yolu seçtin.',
    'Harika: {move} pozisyonun gerektirdiği en iyi hamle.',
  ],
  excellent: [
    '{move} çok iyi bir hamle; en iyi hamleyle neredeyse aynı değerde.',
    '{move} mükemmel. Motorun ilk tercihinden farkı yok denecek kadar az.',
  ],
  good: [
    '{move} iyi bir hamle; kazanma şansın neredeyse değişmedi ({evalAfter}).',
    '{move} sağlam bir seçim. Daha keskin bir yol vardı ama pozisyonun bozulmadı ({evalAfter}).',
  ],
  inaccuracy: [
    '{move} küçük bir kusur: kazanma şansın yaklaşık %{loss} azaldı ({evalBefore} → {evalAfter}).',
    '{move} tam isabetli değil; daha iyi bir hamle vardı ve yaklaşık %{loss} kazanma şansı kaybettin ({evalBefore} → {evalAfter}).',
  ],
  mistake: [
    '{move} bir hata: kazanma şansın yaklaşık %{loss} düştü ({evalBefore} → {evalAfter}).',
    '{move} ile pozisyonun belirgin şekilde kötüleşti — yaklaşık %{loss} kazanma şansı gitti ({evalBefore} → {evalAfter}).',
  ],
  blunder: [
    '{move} büyük bir hata: kazanma şansın yaklaşık %{loss} düştü ({evalBefore} → {evalAfter}).',
    '{move} oyunun kaderini değiştiren bir hata. Kazanma şansın %{loss} kadar düştü ({evalBefore} → {evalAfter}).',
  ],
};

/** Parlak hamlede feda edilen taş(lar). {pieces}: "d1 karesindeki vezir" */
export const SACRIFICE_PHRASES: PhraseList = [
  'Feda edilen: {pieces}. Rakip bu taşı alırsa karşılığında daha büyük bir şey kaybeder.',
  'Bu hamlede {pieces} bilerek açıkta bırakılıyor; almak rakibe pahalıya patlar.',
];

/** "Bunu oynarsan rakip şunu yapar" */
export const REFUTATION_PHRASES: PhraseList = [
  'Bu hamleyi oynarsan rakip {reply} ile cevap verir.',
  'Rakibin buna en iyi cevabı {reply}.',
  'Sorun şu: rakip {reply} oynayabilir.',
];
export const REFUTATION_LINE: PhraseList = ['Olası devam: {line}.', 'Motorun gösterdiği devam: {line}.'];
export const MATERIAL_LOSS: PhraseList = ['Sonuçta {material} kaybedersin.', 'Bu varyantın sonunda {material} geride kalırsın.'];
export const MATERIAL_GAIN: PhraseList = ['Bu varyantta {material} kazanırsın.', 'Bu yolla {material} kazanıyordun.'];

/** Daha iyi hamle */
export const BETTER_MOVE_PHRASES: PhraseList = [
  'Daha iyisi {best} ({evalBest}).',
  'Burada {best} oynamak gerekiyordu ({evalBest}).',
  'Motorun önerisi {best} ({evalBest}).',
];
export const BETTER_LINE: PhraseList = ['Varyant: {line}.', 'Devamı: {line}.'];
export const ALTERNATIVE_OK: PhraseList = [
  'Motorun ilk tercihi {best} idi ({line}); senin hamlen de oynanabilir.',
  'Alternatif olarak {best} de güçlüydü ({line}).',
];

export const MISSED_CHANCE: PhraseList = [
  'Burada rakibin hatasını cezalandırma fırsatı vardı. Taktik ararken önce şah çeken hamlelere, sonra taş almalara, sonra tehditlere bak.',
  'Fırsat kaçtı: rakip bir açık vermişti. Her hamlede "rakibin korumasız taşı var mı, şahı güvende mi?" diye sor.',
];

/** Kavram cümleleri: olumlu/olumsuz. {piece} taş adı, {square} kare. */
export const CONCEPT_PHRASES: Record<ConceptKind, PhraseList> = {
  develops: ['Yeni bir taşı oyuna sokuyor (gelişim).', '{piece} gelişiyor; açılışta taşları hızla oyuna sokmak temel prensip.'],
  castles: ['Rok yaparak şahını güvenceye alıyor ve kalesini oyuna sokuyor.', 'Rok: şah güvende, kale merkeze yaklaşıyor.'],
  'loses-castling': [
    'Rok hakkını kaybediyorsun; şah merkezde kalırsa ileride saldırıya açık olur.',
    'Bu hamleden sonra rok yapamayacaksın. Şahı merkezde bırakmak çoğu zaman pahalıya patlar.',
  ],
  'center-pawn': ['Merkeze piyon koyarak alan kazanıyor.', 'Merkez piyonu: d/e karelerini kontrol etmek açılışın temel hedefi.'],
  'early-queen': [
    'Veziri erken çıkarıyorsun; rakip taşlarını gelişirken bir yandan da vezirine saldırarak zaman (tempo) kazanır.',
    'Diğer taşlar gelişmeden vezirle oynamak tempo kaybettirir.',
  ],
  'moves-developed-piece': [
    'Gelişmiş bir taşı tekrar oynuyorsun; oysa hâlâ oyuna girmemiş taşların var.',
    'Açılışta aynı taşı iki kez oynamak zaman kaybıdır; önce diğer taşlarını geliştir.',
  ],
  'doubled-pawns': ['Çift piyon oluşuyor; aynı hattaki piyonlar birbirini koruyamaz ve hareketleri kısıtlanır.'],
  'isolated-pawn': ['İzole piyon oluşuyor; yanında kendi piyonu olmadığı için sadece taşlarla korunabilir.'],
  'passed-pawn': ['Geçer piyon: önünde rakip piyonu yok, terfiye doğru ilerleyebilir.', 'Geçer piyonu ilerletmek oyun sonunda çok güçlüdür.'],
  'rook-open-file': ['Kale açık (veya yarı açık) hatta yerleşiyor; kaleler açık hatlarda güçlüdür.'],
  'knight-rim': ['At kenara gidiyor; "kenardaki at kederlidir" — kenarda daha az kareyi kontrol eder.'],
  'trade-when-ahead': ['Öndeyken taş değişmek doğru: taşlar azaldıkça materyal üstünlüğü daha belirleyici olur.'],
  'trade-when-behind': ['Gerideyken taş değişmek genelde rakibin işine yarar; taşları tahtada tutup karşı oyun aramak gerekir.'],
  'king-activity': ['Oyun sonunda şahı merkeze getirmek doğru; şah artık güçlü bir savaş taşı.'],
  'activity-up': ['Taşlarının hareket alanı belirgin şekilde artıyor.'],
  'activity-down': ['Taşlarının hareket alanı daralıyor; pasif bir pozisyona geçiyorsun.'],
};

export const CONCEPT_INTRO = {
  playedBad: ['Konumsal açıdan: ', 'Hamlenin prensip sorunu: '],
  bestGood: ['{best} ise şunu sağlıyordu: ', '{best} hamlesinin fikri: '],
  playedGood: ['Neden iyi: ', 'Bu hamlenin artıları: '],
} as const;

/** Taktik izi olmayan açılış hatalarında hatırlatılacak genel prensipler. */
export const OPENING_PRINCIPLES: PhraseList = [
  'Açılış prensipleri: merkezi kontrol et, hafif taşlarını geliştir, erken rok yap, aynı taşı gereksiz yere iki kez oynama.',
  'Açılışta her hamlede kendine sor: "Bu hamle yeni bir taşı oyuna sokuyor mu, merkeze katkı yapıyor mu?"',
];

export const HUMAN_STATS = {
  top: '{rating} civarı reytingdeki oyuncuların %{share}\'ı burada {move} oynuyor',
  played: ', senin hamleni oynayanlar %{share}',
  commonMistake: ' Yani bu, bu seviyede sık yapılan bir hata — öğrenmeye değer.',
};

export const BOOK_MOVES: PhraseList = ['Bu pozisyonda kitapta en çok oynanan hamleler: {moves}.'];

/** Oyun özeti: isabete göre değerlendirme (eşik, cümleler) — büyükten küçüğe. */
export const ACCURACY_PHRASES: readonly { min: number; phrases: PhraseList }[] = [
  { min: 92, phrases: ['Çok isabetli bir oyun (%{acc}). Neredeyse motor gibi oynadın.'] },
  { min: 82, phrases: ['İyi bir oyun (%{acc}). Birkaç küçük kusur dışında sağlam oynadın.'] },
  { min: 70, phrases: ['Ortalama bir oyun (%{acc}). Bazı kritik anlarda daha iyi hamleler vardı.'] },
  { min: 0, phrases: ['Zorlu bir oyun (%{acc}). Aşağıdaki hatalarına odaklanmak en hızlı gelişim yolu.'] },
];

export const SUMMARY_PHRASES = {
  counts: '{blunders} büyük hata, {mistakes} hata, {misses} kaçırılan fırsat, {inaccuracies} kusur.',
  noErrors: 'Hiç hata veya büyük hata yapmadın.',
  phase: {
    opening: 'Hatalarının çoğu açılışta: açılış repertuvarını çalışmak en çok puanı kazandıracak alan.',
    middlegame: 'Hatalarının çoğu orta oyunda: taktik dikkat ve plan yapma üzerine çalış.',
    endgame: 'Hatalarının çoğu oyun sonunda: temel oyun sonu tekniklerini çalışmak faydalı olur.',
  },
  worst: 'En pahalı hamle {move} oldu (kazanma şansı −%{loss}).',
  brilliant: 'Bu oyunda {count} parlak hamle (!!) yaptın: {moves}.',
  opponent: 'Rakibin isabeti: %{acc}.',
};

/**
 * Hamle fikri cümleleri (açılış çalışması). Her cümle tahtadan okunan bir gerçeğe dayanır.
 * {piece} oynanan taş, {to} gittiği kare, {squares} kareler, {target(s)} saldırılan taş(lar), {reply} rakibin cevabı
 */
export const IDEA = {
  mate: 'Mat.',
  check: 'Şah çeker; rakip önce buna cevap vermek zorunda.',
  castle: 'Şahı merkezden uzaklaştırıp güvene alır, kaleyi de oyuna sokar.',
  capture: '{to} karesinde {target} alır.',
  pawnCenter: 'Merkeze yerleşir ve {squaresAcc} tutar; rakip taşlar oraya rahatça gelemez.',
  pawnCenterPlain: 'Merkeze yerleşir ve alan kazandırır.',
  pawnFianchetto: 'Filin uzun çaprazda durması için yer açar.',
  pawnStrike: 'Rakibin merkezine vurur: {squaresIn} piyonu zorlar.',
  pawnSupport: '{squaresIn} piyonu destekler; merkez sağlam kalır.',
  pawnControl: '{squaresAcc} kenardan kontrol eder.',
  pawnLuft: '{squaresAcc} rakip taşlara kapatır.',
  opens: 'Aynı anda {pieces} için yol açar.',
  attacks: 'Şunu tehdit eder: {targets}.',
  fianchetto: 'Fili uzun çapraza yerleştirir; merkeze uzaktan baskı yapar.',
  developCenter: 'Yeni bir taşı oyuna sokar ve {squaresAcc} gözler.',
  develop: 'Yeni bir taşı oyuna sokar; rok için yer açılmasına yardım eder.',
  pieceCenter: '{squaresOn} üzerindeki baskıyı artırır.',
  rookFile: 'Kaleyi önünde kendi piyonu olmayan {file} hattına koyar.',
  quiet: 'Sakin bir hazırlık hamlesi: {piece} {to} karesinde sonraki plan için daha iyi durur.',
  ifIgnored: 'Rakip karşılık vermezse {target} alınabilir.',
  reply: 'Rakip {reply} oynarsa: {work}',
  replyNamed: 'Rakip {reply} oynarsa {name} doğar: {work}',
};

/** Ustalık panosu ve çalışma ekranı cümleleri */
export const STUDY = {
  alternative: '{san} de kitapta var ({name}), ama çalıştığın hat başka bir yoldan gidiyor. Bu cevap yanlış sayılmadı; bu hattın hamlesini bul.',
  wrongIntro: '{san} bu hattın hamlesi değil.',
  rightIntro: 'Doğrusu {san}.',
} as const;
