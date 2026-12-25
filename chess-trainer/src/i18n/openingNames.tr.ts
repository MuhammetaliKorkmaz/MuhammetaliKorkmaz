/** Açılış adlarını Türkçeleştirir. Bilinen aileler elle, kalan terimler kurala göre; oyuncu ve yer adları aynen kalır. */
const FAMILIES: Record<string, string> = {
  'Sicilian Defense': 'Sicilya Savunması', 'French Defense': 'Fransız Savunması', 'Italian Game': 'İtalyan Açılışı', 'Ruy Lopez': 'İspanyol Açılışı (Ruy Lopez)',
  'Scotch Game': 'İskoç Açılışı', 'Scotch Gambit': 'İskoç Gambiti', 'Vienna Game': 'Viyana Açılışı', 'Scandinavian Defense': 'İskandinav Savunması', 'Russian Game': 'Rus Açılışı (Petrov)',
  "King's Gambit": 'Şah Gambiti', "King's Gambit Accepted": 'Kabul Edilen Şah Gambiti', "King's Gambit Declined": 'Reddedilen Şah Gambiti',
  "Queen's Gambit": 'Vezir Gambiti', "Queen's Gambit Accepted": 'Kabul Edilen Vezir Gambiti', "Queen's Gambit Declined": 'Reddedilen Vezir Gambiti',
  "King's Indian Defense": 'Şah Hint Savunması', "King's Indian Attack": 'Şah Hint Atağı', "Queen's Indian Defense": 'Vezir Hint Savunması', 'Nimzo-Indian Defense': 'Nimzo-Hint Savunması', 'Bogo-Indian Defense': 'Bogo-Hint Savunması',
  'Slav Defense': 'Slav Savunması', 'Semi-Slav Defense': 'Yarı Slav Savunması', 'English Opening': 'İngiliz Açılışı', 'Dutch Defense': 'Hollanda Savunması', 'Catalan Opening': 'Katalan Açılışı',
  "King's Pawn Game": 'Şah Piyonu Açılışı', "Queen's Pawn Game": 'Vezir Piyonu Açılışı', "Bishop's Opening": 'Fil Açılışı', 'Four Knights Game': 'Dört At Açılışı', 'Three Knights Opening': 'Üç At Açılışı',
  'Center Game': 'Merkez Açılışı', "King's Knight Opening": 'Şah Atı Açılışı', 'Indian Defense': 'Hint Savunması', 'Old Indian Defense': 'Eski Hint Savunması', 'Philidor Defense': 'Philidor Savunması', 'Modern Defense': 'Modern Savunma', 'Benoni Defense': 'Benoni Savunması',
};
const VARIATIONS: Record<string, string> = {
  'Two Knights Defense': 'İki At Savunması', 'Fried Liver Attack': 'Fried Liver (Kızarmış Ciğer) Atağı', 'Exchange Variation': 'Değişim Varyantı', 'Advance Variation': 'İlerleme Varyantı', 'Classical Variation': 'Klasik Varyant',
  'Main Line': 'Ana Hat', 'Rare Defenses': 'Ender Savunmalar', 'Classical Defense': 'Klasik Savunma', 'Modern Variations': 'Modern Varyantlar', 'Early Deviations': 'Erken Sapmalar', 'Symmetrical Variation': 'Simetrik Varyant', 'Four Knights Variation': 'Dört At Varyantı', 'Accelerated Dragon': 'Hızlandırılmış Ejderha', 'London System': 'Londra Sistemi', 'Closed': 'Kapalı', 'Open': 'Açık', 'Dragon Variation': 'Ejderha Varyantı', 'Berlin Defense': 'Berlin Savunması', 'Modern Variation': 'Modern Varyant', 'Normal Variation': 'Normal Varyant', 'Orthodox Defense': 'Ortodoks Savunma',
};
/** Sondaki tür sözcüğü: "X Defense" → "X Savunması" */
const TYPES: [RegExp, string][] = [
  [/ Counter-?attack$/i, ' Karşı Atağı'], [/ Counter-?gambit$/i, ' Karşı Gambiti'], [/ Gambit Accepted$/, ' Gambiti Kabul'], [/ Gambit Declined$/, ' Gambiti Ret'],
  [/ Defen[sc]e$/, ' Savunması'], [/ Variation$/, ' Varyantı'], [/ Gambit$/, ' Gambiti'], [/ Attack$/, ' Atağı'], [/ Opening$/, ' Açılışı'], [/ Game$/, ' Açılışı'], [/ System$/, ' Sistemi'], [/ Line$/, ' Hattı'], [/ Trap$/, ' Tuzağı'], [/ Formation$/, ' Kurulumu'],
];

const part = (s: string) => {
  const known = FAMILIES[s] ?? VARIATIONS[s];
  if (known) return known;
  const type = TYPES.find(([re]) => re.test(s));
  return type ? s.replace(type[0], type[1]) : s;
};

export function openingName(name: string): string {
  const cut = name.indexOf(':');
  const family = (s: string) => s.split(',').map((v) => part(v.trim())).join(', ');
  if (cut < 0) return family(name);
  return `${family(name.slice(0, cut))}: ${name.slice(cut + 1).split(',').map((v) => part(v.trim())).join(', ')}`;
}
