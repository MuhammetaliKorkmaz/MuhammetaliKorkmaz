/**
 * Yaygın ana hatlar (SAN). Katalogda hangi devamın "ana" sayılacağını belirler: sığ bir açılış çalışmaya
 * eklendiğinde bu yoldan uzatılır ve listelerde önce gösterilir. Sıra önceliktir. Burada olmayan yerlerde
 * en çok varyantı olan devam seçilir (bu tek başına yanıltıcıdır: gambitlerin adı çoktur, oynanışı değil).
 */
export const MAIN_LINES = [
  'e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d3',
  'e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 d6 c3 O-O h3',
  'e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 d5 exd5 Na5 Bb5+ c6 dxc6 bxc6',
  'e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Nf6 Nxc6 bxc6 e5 Qe7 Qe2 Nd5',
  'e4 e5 Nf3 Nf6 Nxe5 d6 Nf3 Nxe4 d4 d5 Bd3',
  'e4 e5 Nc3 Nf6 f4 d5',
  'e4 e5 f4 exf4 Nf3 g5',
  'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6 Be3',
  'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 g6 Be3 Bg7 f3 O-O Qd2 Nc6',
  'e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 Nf6 Nc3 e5 Ndb5 d6',
  'e4 c5 Nf3 e6 d4 cxd4 Nxd4 a6',
  'e4 c5 c3 Nf6 e5 Nd5 d4 cxd4',
  'e4 e6 d4 d5 Nc3 Bb4 e5 c5 a3 Bxc3+ bxc3 Ne7',
  'e4 e6 d4 d5 e5 c5 c3 Nc6 Nf3 Qb6',
  'e4 c6 d4 d5 Nd2 dxe4 Nxe4 Bf5 Ng3 Bg6 h4 h6',
  'e4 c6 d4 d5 e5 Bf5 Nf3 e6 Be2',
  'e4 d5 exd5 Qxd5 Nc3 Qa5 d4 Nf6 Nf3 c6',
  'e4 d6 d4 Nf6 Nc3 g6 Nf3 Bg7 Be2 O-O',
  'e4 Nf6 e5 Nd5 d4 d6 Nf3',
  'd4 d5 c4 e6 Nc3 Nf6 Bg5 Be7 e3 O-O Nf3 h6 Bh4 b6',
  'd4 d5 c4 c6 Nf3 Nf6 Nc3 dxc4 a4 Bf5',
  'd4 d5 c4 dxc4 Nf3 Nf6 e3 e6 Bxc4 c5 O-O a6',
  'd4 d5 Bf4 Nf6 e3 c5',
  'd4 Nf6 c4 g6 Nc3 Bg7 e4 d6 Nf3 O-O Be2 e5 O-O Nc6',
  'd4 Nf6 c4 g6 Nc3 d5 cxd5 Nxd5 e4 Nxc3 bxc3 Bg7',
  'd4 Nf6 c4 e6 Nc3 Bb4 e3 O-O Bd3 d5 Nf3 c5',
  'd4 Nf6 c4 e6 Nf3 b6 g3 Bb7 Bg2 Be7 O-O O-O',
  'd4 Nf6 c4 c5 d5 e6 Nc3 exd5 cxd5 d6',
  'd4 f5 g3 Nf6 Bg2 e6 Nf3 Be7 O-O O-O',
  'c4 e5 Nc3 Nf6 Nf3 Nc6 g3',
].map((l) => l.split(' '));
