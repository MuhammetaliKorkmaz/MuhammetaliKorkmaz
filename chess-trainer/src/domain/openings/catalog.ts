/**
 * ECO açılış kataloğu: lichess-org/chess-openings verisinden (CC0) kurulan hamle ağacı.
 * Ağaç hamle sırasına göredir; pozisyon özetleri sayesinde farklı sırayla ulaşılan aynı pozisyon da bulunur.
 */
import { positionHash } from '../chess/positionHash';
import { START_FEN } from '../chess/notation';
import type { Color } from '../types';

export interface CatalogData {
  source: string;
  nodes: [parent: number, uci: string, san: string, hash: string][];
  openings: [eco: string, name: string, node: number][];
}

export interface CatalogNode {
  id: number;
  parent: number;
  uci: string;
  san: string;
  /** Bu düğümdeki pozisyonun özeti (positionHash) */
  hash: string;
  ply: number;
  children: number[];
  /** Bu pozisyonun kendi adı varsa */
  opening?: Opening;
  /** Altındaki adlandırılmış varyant sayısı (kendisi dahil) — ana devamı seçmek için ağırlık */
  weight: number;
}

export interface Opening {
  eco: string;
  /** Tam ad: "Sicilian Defense: Najdorf Variation" */
  name: string;
  /** Aile: iki noktadan öncesi */
  family: string;
  /** Varyant: iki noktadan sonrası ('' = ailenin ana pozisyonu) */
  variation: string;
  node: number;
}

export class OpeningCatalog {
  readonly nodes: CatalogNode[];
  readonly openings: Opening[];
  private readonly byHash = new Map<string, number[]>();

  /** mainLines: ana devamı belirleyen yaygın hatlar (data/mainLines.ts) */
  constructor(readonly data: CatalogData, mainLines: string[][] = []) {
    this.nodes = [{ id: 0, parent: -1, uci: '', san: '', hash: positionHash(START_FEN), ply: 0, children: [], weight: 0 }];
    data.nodes.forEach(([parent, uci, san, hash], i) => {
      const id = i + 1;
      this.nodes.push({ id, parent, uci, san, hash, ply: this.nodes[parent]!.ply + 1, children: [], weight: 0 });
      this.nodes[parent]!.children.push(id);
    });
    this.openings = data.openings.map(([eco, name, node]) => {
      const cut = name.indexOf(':');
      const opening: Opening = { eco, name, node, family: cut < 0 ? name : name.slice(0, cut), variation: cut < 0 ? '' : name.slice(cut + 1).trim() };
      this.nodes[node]!.opening = opening;
      this.nodes[node]!.weight = 1;
      return opening;
    });
    for (let i = this.nodes.length - 1; i > 0; i--) this.nodes[this.nodes[i]!.parent]!.weight += this.nodes[i]!.weight;
    // Ana hatlardaki düğümlere öncelik sırası ver (küçük = önce)
    const rank = new Map<number, number>();
    mainLines.forEach((line, r) => {
      let at = 0;
      for (const san of line) {
        const next = this.nodes[at]!.children.find((c) => this.nodes[c]!.san === san);
        if (next === undefined) break;
        if (!rank.has(next)) rank.set(next, r);
        at = next;
      }
    });
    const order = (id: number) => rank.get(id) ?? Infinity;
    for (const n of this.nodes) {
      n.children.sort((a, b) => (order(a) === order(b) ? this.nodes[b]!.weight - this.nodes[a]!.weight : order(a) - order(b)));
      const list = this.byHash.get(n.hash);
      if (list) list.push(n.id);
      else this.byHash.set(n.hash, [n.id]);
    }
  }

  node(id: number): CatalogNode {
    return this.nodes[id]!;
  }

  children(id: number): CatalogNode[] {
    return this.nodes[id]!.children.map((c) => this.nodes[c]!);
  }

  /** Kökten düğüme kadar olan düğümler (kök hariç). */
  path(id: number): CatalogNode[] {
    const out: CatalogNode[] = [];
    for (let n = this.nodes[id]!; n.id > 0; n = this.nodes[n.parent]!) out.push(n);
    return out.reverse();
  }

  moves(id: number): string[] {
    return this.path(id).map((n) => n.uci);
  }

  /** Hamle dizisinin düğümü; dizi ağaçta yoksa undefined. */
  find(moves: string[]): CatalogNode | undefined {
    let at = this.nodes[0]!;
    for (const uci of moves) {
      const next = this.children(at.id).find((c) => c.uci === uci);
      if (!next) return undefined;
      at = next;
    }
    return at;
  }

  /** Pozisyon kitapta mı? Farklı hamle sırasıyla ulaşılmış olabilir; en ağırlıklı düğüm döner. */
  byPosition(hash: string): CatalogNode | undefined {
    const ids = this.byHash.get(hash);
    return ids?.map((i) => this.nodes[i]!).sort((a, b) => b.weight - a.weight)[0];
  }

  /** Düğümü en iyi anlatan ad: kendisinin veya en yakın atasının adı. */
  nameAt(id: number): Opening | undefined {
    for (let n = this.nodes[id]!; ; n = this.nodes[n.parent]!) {
      if (n.opening) return n.opening;
      if (n.id === 0) return undefined;
    }
  }

  /** Bir düğümün altındaki adlandırılmış varyantlar (kendisi dahil), sığdan derine. */
  openingsUnder(id: number): Opening[] {
    const out: Opening[] = [];
    let level = [id];
    while (level.length) {
      const next: number[] = [];
      for (const i of level) {
        const n = this.nodes[i]!;
        if (n.opening) out.push(n.opening);
        next.push(...n.children);
      }
      level = next;
    }
    return out;
  }

  /**
   * Çalışılacak hattı seçer: düğüm sığsa ana devam boyunca (ilk çocuk)
   * kullanıcı en az `minOwnMoves` hamle yapana kadar uzatılır.
   */
  studyNode(id: number, color: Color, minOwnMoves = 5): CatalogNode {
    let n = this.nodes[id]!;
    const own = (ply: number) => (color === 'w' ? Math.ceil(ply / 2) : Math.floor(ply / 2));
    while (own(n.ply) < minOwnMoves && n.children.length) n = this.nodes[n.children[0]!]!;
    return n;
  }

  /** Ad, ECO kodu veya hamle dizisiyle arama ("e4 c5 Nf3"). `translate` Türkçe adla da bulmayı sağlar. */
  search(query: string, translate: (name: string) => string = (n) => n, limit = 60): Opening[] {
    const q = fold(query);
    if (!q) return [];
    const sans = query.replace(/\d+\.+/g, ' ').trim().split(/\s+/);
    const byMoves = this.followSans(sans);
    if (byMoves) return this.openingsUnder(byMoves.id).slice(0, limit);
    const words = q.split(/\s+/);
    const scored: [Opening, number][] = [];
    for (const o of this.openings) {
      const name = `${fold(o.name)} ${fold(translate(o.name))}`;
      const text = `${o.eco.toLowerCase()} ${name}`;
      if (!words.every((w) => text.includes(w))) continue;
      // Önce ailesi eşleşen ve kısa (genel) olanlar
      scored.push([o, (name.startsWith(q) ? 0 : 50) + (o.variation ? 20 : 0) + this.nodes[o.node]!.ply]);
    }
    return scored.sort((a, b) => a[1] - b[1]).slice(0, limit).map(([o]) => o);
  }

  private followSans(sans: string[]): CatalogNode | undefined {
    let at = this.nodes[0]!;
    for (const san of sans) {
      const next = this.children(at.id).find((c) => c.san === san || c.san.replace(/[+#]/g, '') === san);
      if (!next) return undefined;
      at = next;
    }
    return at.id ? at : undefined;
  }
}

/** Aksan ve büyük/küçük harf duyarsız karşılaştırma ("Şah Hint" = "sah hint"). */
export function fold(s: string): string {
  return s.toLocaleLowerCase('tr').replace(/ı/g, 'i').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/['’:,()-]/g, ' ').replace(/\s+/g, ' ').trim();
}
