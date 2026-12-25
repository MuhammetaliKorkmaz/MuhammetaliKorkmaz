/** Açılış çalışması verisini canlı okuyan kancalar. */
import { useEffect, useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { loadCatalog, makeLine, traceNewGames, viewLines, type LineView } from '@/application/openingStudy';
import type { OpeningCatalog } from '@/domain/openings/catalog';
import type { MoveMemory } from '@/domain/openings/mastery';
import { playedOpenings, type PlayedOpening } from '@/domain/openings/trace';
import type { Color } from '@/domain/types';
import { useApp } from './AppContext';

export function useCatalog(): { catalog?: OpeningCatalog; error?: string } {
  const [state, setState] = useState<{ catalog?: OpeningCatalog; error?: string }>({});
  useEffect(() => {
    loadCatalog().then((catalog) => setState({ catalog }), (e: unknown) => setState({ error: e instanceof Error ? e.message : String(e) }));
  }, []);
  return state;
}

/** Çalışılan hatlar ve ustalıkları. `now` sayfa açılışında sabitlenir, çalışma sonunda veriyle yenilenir. */
export function useStudyLines(catalog?: OpeningCatalog): { views?: LineView[]; memories: MoveMemory[] } {
  const { services, profile } = useApp();
  const raw = useLiveQuery(async () => {
    if (!profile) return { lines: [], memories: [], at: Date.now() };
    const [lines, memories] = await Promise.all([services.repos.study.lines(profile.id), services.repos.study.memories(profile.id)]);
    return { lines, memories, at: Date.now() };
  }, [profile?.id]);
  const views = useMemo(() => (raw && catalog ? viewLines(raw.lines, raw.memories, catalog, raw.at) : undefined), [raw, catalog]);
  return { views, memories: raw?.memories ?? [] };
}

/** Oyunlardaki açılışlar; yeni oyunlar arka planda kataloğa bağlanır. */
export function usePlayedOpenings(catalog?: OpeningCatalog): PlayedOpening[] | undefined {
  const { services, profile } = useApp();
  const id = profile?.id;
  const count = useLiveQuery(async () => (id ? (await services.repos.games.byProfile(id)).length : 0), [id]);
  useEffect(() => {
    if (id && count && catalog) void services.repos.games.byProfile(id).then((games) => traceNewGames(games, services.repos, id));
  }, [id, count, catalog, services]);
  const traces = useLiveQuery(() => (id ? services.repos.traces.byProfile(id) : []), [id]);
  return useMemo(() => (traces && catalog ? playedOpenings(traces, catalog) : undefined), [traces, catalog]);
}

/** Bir katalog düğümünü çalışmaya ekler; hattın kimliğini döner. */
export function useAddLine(catalog?: OpeningCatalog) {
  const { services, profile } = useApp();
  return async (nodeId: number, color: Color, gameId?: string): Promise<string | undefined> => {
    if (!catalog || !profile) return undefined;
    const line = makeLine(catalog, nodeId, color, profile.id, gameId);
    await services.repos.study.addLine(line);
    return line.id;
  };
}
