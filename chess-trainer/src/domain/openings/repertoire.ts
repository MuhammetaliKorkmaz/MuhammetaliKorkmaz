/**
 * Oynanan oyunlardan repertuvar ağacı ve açılış istatistikleri çıkarır.
 * Ağaç hamle dizisine göre kurulur (aynı sıradan gelen oyunlar birleşir).
 */
import { parsePgn } from '../chess/notation';
import type { Color, GameAnalysis, GameRecord, UserOutcome } from '../types';

export interface RepertoireNode {
  /** Kökten bu düğüme kadar UCI hamleleri, boşlukla ayrılmış ('' = başlangıç) */
  path: string;
  san: string;
  uci: string;
  fen: string;
  ply: number;
  games: number;
  wins: number;
  draws: number;
  losses: number;
  /** Bu düğümde kullanıcı hamlesi yapıldıysa ortalama kazanma yüzdesi kaybı */
  avgLoss?: number;
  lossSamples: number;
  gameIds: string[];
  children: RepertoireNode[];
}

export interface RepertoireTree {
  color: Color;
  root: RepertoireNode;
}

function emptyNode(path: string, san: string, uci: string, fen: string, ply: number): RepertoireNode {
  return { path, san, uci, fen, ply, games: 0, wins: 0, draws: 0, losses: 0, lossSamples: 0, gameIds: [], children: [] };
}

function tally(node: RepertoireNode, outcome: UserOutcome, gameId: string) {
  node.games++;
  if (outcome === 'win') node.wins++;
  else if (outcome === 'draw') node.draws++;
  else if (outcome === 'loss') node.losses++;
  if (node.gameIds.length < 200) node.gameIds.push(gameId);
}

export function buildRepertoire(
  games: GameRecord[],
  color: Color,
  options: { maxPly: number; analyses?: Map<string, GameAnalysis> },
): RepertoireTree {
  const startFen = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
  const root = emptyNode('', '', '', startFen, 0);
  for (const g of games) {
    if (g.userColor !== color) continue;
    let parsed;
    try {
      parsed = parsePgn(g.pgn);
    } catch {
      continue;
    }
    if (parsed.startFen !== startFen) continue; // Chess960 / özel pozisyonları atla
    const analysis = options.analyses?.get(g.id);
    tally(root, g.outcome, g.id);
    let node = root;
    for (const m of parsed.moves.slice(0, options.maxPly)) {
      const path = node.path ? `${node.path} ${m.uci}` : m.uci;
      let child = node.children.find((c) => c.uci === m.uci);
      if (!child) {
        child = emptyNode(path, m.san, m.uci, m.fenAfter, m.ply);
        node.children.push(child);
      }
      tally(child, g.outcome, g.id);
      const ma = analysis?.moves[m.ply - 1];
      if (ma && ma.color === color) {
        child.avgLoss = ((child.avgLoss ?? 0) * child.lossSamples + ma.winPercentLoss) / (child.lossSamples + 1);
        child.lossSamples++;
      }
      node = child;
    }
  }
  sortTree(root);
  return { color, root };
}

function sortTree(n: RepertoireNode) {
  n.children.sort((a, b) => b.games - a.games);
  n.children.forEach(sortTree);
}

export function findNode(tree: RepertoireTree, path: string): RepertoireNode | undefined {
  if (!path) return tree.root;
  let node: RepertoireNode | undefined = tree.root;
  for (const uci of path.split(' ')) {
    node = node?.children.find((c) => c.uci === uci);
    if (!node) return undefined;
  }
  return node;
}

/** Kullanıcı açısından puan yüzdesi (galibiyet=1, beraberlik=0.5). */
export function scorePercent(n: Pick<RepertoireNode, 'games' | 'wins' | 'draws'>): number {
  return n.games ? Math.round(((n.wins + n.draws / 2) / n.games) * 100) : 0;
}

export interface OpeningStat {
  key: string;
  eco?: string;
  name: string;
  color: Color;
  games: number;
  wins: number;
  draws: number;
  losses: number;
}

/** Açılış adına (yoksa ECO koduna) göre gruplanmış istatistik. */
export function openingStats(games: GameRecord[]): OpeningStat[] {
  const map = new Map<string, OpeningStat>();
  for (const g of games) {
    const name = simplifyOpeningName(g.openingName) ?? g.eco ?? 'Bilinmeyen açılış';
    const key = `${g.userColor}|${name}`;
    let s = map.get(key);
    if (!s) {
      s = { key, eco: g.eco, name, color: g.userColor, games: 0, wins: 0, draws: 0, losses: 0 };
      map.set(key, s);
    }
    s.games++;
    if (g.outcome === 'win') s.wins++;
    else if (g.outcome === 'draw') s.draws++;
    else if (g.outcome === 'loss') s.losses++;
  }
  return [...map.values()].sort((a, b) => b.games - a.games);
}

/** "Sicilian Defense Najdorf Variation 6.Be3" → "Sicilian Defense: Najdorf Variation" gibi sadeleştirme. */
export function simplifyOpeningName(name?: string): string | undefined {
  if (!name) return undefined;
  return name.replace(/\s*\d+\..*$/, '').replace(/\s+/g, ' ').trim() || undefined;
}
