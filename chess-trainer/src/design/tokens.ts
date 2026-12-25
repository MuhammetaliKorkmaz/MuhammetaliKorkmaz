/**
 * TASARIM TOKENLARI — uygulamadaki her renk, yazı, boşluk, köşe, gölge ve süre buradan gelir.
 *
 * Yeni tema eklemek: THEMES nesnesine yeni bir anahtar ekleyin. Tip denetimi eksik rengi söyler,
 * tokens.test.ts okunabilirliği (kontrast) denetler, Ayarlar'daki liste kendiliğinden güncellenir.
 * Bileşenlerde ve base.css'te sabit renk yazmayın; `var(--ad)` kullanın.
 *
 * Boyaların adı: manganez (mor, yapı ve tahta), firuze (eylem), kobalt (bilgi),
 * mercan (hata), kehribar (uyarı), yaprak (doğru).
 */
export interface ThemeColors {
  /* Zeminler: sayfa → yüzey → üstte duran; "sunken" giriş alanları ve oluklar */
  ground: string; surface: string; raised: string; sunken: string;
  line: string; 'line-strong': string;
  text: string; 'text-2': string; muted: string;
  /* Sol ray (iki temada da koyu manganez) */
  rail: string; 'rail-text': string; 'rail-active': string;
  /* Eylem ve durumlar; "-soft" aynı rengin zemin tonu */
  action: string; 'action-hover': string; 'on-action': string; 'action-soft': string;
  good: string; 'good-soft': string; bad: string; 'bad-soft': string; warn: string; 'warn-soft': string; info: string; 'info-soft': string;
  /* Hamle sınıfları (rozet zemini; üstündeki işaret hep on-class) */
  brilliant: string; great: string; best: string; excellent: string; fine: string; book: string;
  inaccuracy: string; mistake: string; miss: string; blunder: string; 'on-class': string;
  /* Tahta */
  'sq-light': string; 'sq-dark': string; 'sq-motif': string; 'coord-light': string; 'coord-dark': string;
  'piece-w': string; 'piece-w-line': string; 'piece-b': string; 'piece-b-line': string; 'piece-b-halo': string;
  'mark-last': string; 'mark-selected': string; 'mark-legal': string;
  'ov-threat': string; 'ov-defend': string; 'ov-control': string; 'ov-opened': string; 'ov-opp': string;
  'arrow-mine': string; 'arrow-theirs': string; 'arrow-best': string; 'arrow-threat': string; 'arrow-chance': string; 'arrow-book': string;
  /* Değerlendirme çubuğu/grafiği */
  'eval-white': string; 'eval-black': string;
  /* Karo (ustalık) boyaları: bisküvi hamuru, tahrir, firuze, kobalt, mercan, sır */
  'tile-clay': string; 'tile-outline': string; 'tile-turquoise': string; 'tile-cobalt': string; 'tile-coral': string; 'tile-glaze': string;
  shadow: string; 'shadow-lift': string; scrim: string;
}

export interface Theme {
  label: string;
  description: string;
  scheme: 'light' | 'dark';
  colors: ThemeColors;
}

const board = {
  'piece-w': '#fbfaf7', 'piece-w-line': '#2b1f2e', 'piece-b': '#2b1f2e', 'piece-b-line': '#eadfe7', 'piece-b-halo': '#f3ebf0',
  'arrow-mine': 'rgb(43 79 158 / .82)', 'arrow-theirs': 'rgb(176 106 12 / .85)', 'arrow-best': 'rgb(12 118 116 / .88)',
  'arrow-threat': 'rgb(200 62 38 / .85)', 'arrow-chance': 'rgb(214 146 24 / .88)', 'arrow-book': 'rgb(12 118 116 / .6)',
  'mark-last': 'rgb(38 160 156 / .46)', 'mark-selected': 'rgb(20 130 128 / .62)', 'mark-legal': 'rgb(18 74 80 / .62)',
  'ov-threat': '200 62 38', 'ov-defend': '30 128 96', 'ov-control': '62 98 178', 'ov-opened': '22 150 150', 'ov-opp': '206 134 24',
  'tile-turquoise': '#1f9a98', 'tile-cobalt': '#2b4f9e', 'tile-coral': '#d4492e',
};

const classes = {
  brilliant: '#0f7f86', great: '#2b4f9e', best: '#1f7a5c', excellent: '#4b7f3a', fine: '#667466', book: '#80603f',
  inaccuracy: '#966a05', mistake: '#b0560f', miss: '#a63e5c', blunder: '#b52c1c', 'on-class': '#ffffff',
};

const defineThemes = <T extends Record<string, Theme>>(t: T) => t;

export const THEMES = defineThemes({
  sir: {
    label: 'Sır',
    description: 'Açık: sırlanmış porselen zemin',
    scheme: 'light',
    colors: {
      ground: '#e9ecf0', surface: '#f7f8fa', raised: '#ffffff', sunken: '#dde1e8', line: '#cbd0da', 'line-strong': '#9da3b3',
      text: '#2a1f2f', 'text-2': '#51455a', muted: '#665b70',
      rail: '#3b2a40', 'rail-text': '#d8cad9', 'rail-active': '#7fd6d0',
      action: '#0d6b6e', 'action-hover': '#09575a', 'on-action': '#ffffff', 'action-soft': '#cfe5e4',
      good: '#17694e', 'good-soft': '#d2e8dd', bad: '#b0321d', 'bad-soft': '#f6d9d1', warn: '#835203', 'warn-soft': '#f3e2bd', info: '#2b4f9e', 'info-soft': '#d7dff2',
      ...classes, ...board,
      'sq-light': '#e9e2e7', 'sq-dark': '#8d6d89', 'sq-motif': 'rgb(255 255 255 / .13)', 'coord-light': '#7a5a76', 'coord-dark': '#f0e6ed',
      'eval-white': '#fbfaf7', 'eval-black': '#4a364f',
      'tile-clay': '#d9cfc8', 'tile-outline': '#3b2a40', 'tile-glaze': '#f4f6f8',
      shadow: '0 1px 2px rgb(42 31 47 / .14)', 'shadow-lift': '0 10px 28px rgb(42 31 47 / .26)', scrim: 'rgb(42 31 47 / .5)',
    },
  },
  firin: {
    label: 'Fırın',
    description: 'Koyu: patlıcan moru gece zemini',
    scheme: 'dark',
    colors: {
      ground: '#1b141e', surface: '#241b28', raised: '#2f2434', sunken: '#140f17', line: '#42354a', 'line-strong': '#6d5c76',
      text: '#f2ebf1', 'text-2': '#cdc0cf', muted: '#a899ad',
      rail: '#120d14', 'rail-text': '#bdadc0', 'rail-active': '#6fd0ca',
      action: '#5fc6c1', 'action-hover': '#82d8d3', 'on-action': '#0d2322', 'action-soft': '#1d4244',
      good: '#74cda6', 'good-soft': '#1d3f33', bad: '#f58a70', 'bad-soft': '#512820', warn: '#e3ae4f', 'warn-soft': '#463419', info: '#93b1f2', 'info-soft': '#28345a',
      ...classes, ...board,
      'sq-light': '#dcd0d9', 'sq-dark': '#7a5b76', 'sq-motif': 'rgb(255 255 255 / .1)', 'coord-light': '#6d4f69', 'coord-dark': '#ecdfe9',
      'eval-white': '#efe8ee', 'eval-black': '#5a4660',
      'tile-clay': '#574a52', 'tile-outline': '#e6d9e4', 'tile-glaze': '#372b3d',
      shadow: '0 1px 2px rgb(0 0 0 / .4)', 'shadow-lift': '0 12px 32px rgb(0 0 0 / .55)', scrim: 'rgb(8 5 9 / .66)',
    },
  },
});

export type ThemeId = keyof typeof THEMES;

/** Temadan bağımsız değerler. */
export const BASE_TOKENS: Record<string, string> = {
  'font-display': "'Kufam Variable', 'Atkinson Hyperlegible Next Variable', serif",
  'font-body': "'Atkinson Hyperlegible Next Variable', Verdana, sans-serif",
  'font-mono': "'Atkinson Hyperlegible Mono Variable', 'Courier New', monospace",
  'text-xs': '12px', 'text-sm': '13.5px', 'text-md': '15.5px', 'text-lg': '18px', 'text-xl': '23px', 'text-2xl': '32px', 'text-3xl': '46px',
  'space-1': '4px', 'space-2': '8px', 'space-3': '12px', 'space-4': '16px', 'space-5': '24px', 'space-6': '36px', 'space-7': '56px',
  /* Karo kesimi: köşeler neredeyse keskin */
  'radius-s': '2px', 'radius-m': '3px', 'radius-round': '999px',
  'rail-width': '96px',
  /* Hareket: "hareketi azalt" açıkken base.css bunları sıfırlar */
  'time-fast': '110ms', 'time-move': '210ms', 'time-settle': '170ms', 'time-return': '260ms', 'time-flash': '2200ms', 'time-tile': '900ms',
  'ease-move': 'cubic-bezier(.3, .05, .2, 1)', 'ease-settle': 'cubic-bezier(.2, 1.25, .4, 1)', 'ease-out': 'cubic-bezier(.2, .7, .2, 1)',
};
