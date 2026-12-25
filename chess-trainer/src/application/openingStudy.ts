/** Açılış çalışması kullanım senaryoları: kataloğu yükleme, hat ekleme, oyunları izleme, pano özeti. */
import type { Color, GameRecord } from '@/domain/types';
import { OpeningCatalog, type CatalogData, type Opening } from '@/domain/openings/catalog';
import { lineId, lineMastery, memoryId, ownMoves, type LineMastery, type MemoryLookup, type MoveMemory, type StudyLine } from '@/domain/openings/mastery';
import { traceOpening } from '@/domain/openings/trace';
import type { Repositories } from '@/storage/repositories';

let loading: Promise<OpeningCatalog> | undefined;
/** Katalog büyük olduğu için ilk ihtiyaçta yüklenir ve bellekte kalır. */
export function loadCatalog(): Promise<OpeningCatalog> {
  return (loading ??= Promise.all([import('@/data/openings.json'), import('@/data/mainLines')])
    .then(([m, { MAIN_LINES }]) => new OpeningCatalog(m.default as unknown as CatalogData, MAIN_LINES)).catch((e: unknown) => {
    loading = undefined;
    throw e;
  }));
}

export function memoryLookup(memories: MoveMemory[], profileId: string, color: Color): MemoryLookup {
  const byId = new Map(memories.map((m) => [m.id, m]));
  return (hash, uci) => byId.get(memoryId(profileId, color, hash, uci));
}

/** Katalogdaki bir düğümden çalışma hattı kurar (sığsa ana devamla uzatır). */
export function makeLine(catalog: OpeningCatalog, nodeId: number, color: Color, profileId: string, gameId?: string): StudyLine {
  const node = catalog.studyNode(nodeId, color);
  const moves = catalog.moves(node.id);
  // Kullanıcı bir varyant seçtiyse onun adını koru; uzatma daha özel bir ada ulaştıysa onu kullan
  const name = catalog.nameAt(node.id) ?? catalog.nameAt(nodeId);
  return { id: lineId(profileId, color, moves), profileId, color, moves, eco: name?.eco ?? 'A00', name: name?.name ?? 'Açılış', gameId, createdAt: Date.now() };
}

export interface LineView {
  line: StudyLine;
  opening: Opening | undefined;
  mastery: LineMastery;
}

export function viewLines(lines: StudyLine[], memories: MoveMemory[], catalog: OpeningCatalog, now: number): LineView[] {
  return lines.map((line) => {
    const node = catalog.find(line.moves);
    return {
      line,
      opening: node && catalog.nameAt(node.id),
      mastery: lineMastery(ownMoves(catalog, line.moves, line.color), memoryLookup(memories, line.profileId, line.color), now),
    };
  });
}

/** Henüz izlenmemiş oyunları açılış kataloğuna bağlar; arayüz donmasın diye parça parça çalışır. */
export async function traceNewGames(games: GameRecord[], repos: Repositories, profileId: string): Promise<number> {
  const done = await repos.traces.tracedIds(profileId);
  const todo = games.filter((g) => !done.has(g.id));
  if (!todo.length) return 0;
  const catalog = await loadCatalog();
  for (let i = 0; i < todo.length; i += 40) {
    await repos.traces.putMany(todo.slice(i, i + 40).map((g) => ({ gameId: g.id, profileId, trace: traceOpening(g, catalog) })));
    await new Promise((r) => setTimeout(r));
  }
  return todo.length;
}
