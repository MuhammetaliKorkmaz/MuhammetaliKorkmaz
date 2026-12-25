/** Sınıflandırma kuralları değişince kayıtlı analizleri motoru çalıştırmadan günceller. */
import { CLASSIFIER_VERSION, reclassify } from '@/domain/analysis/classify';
import { cardsFromGame } from '@/domain/training/cards';
import { CLASSIFIER_KEY } from '@/storage/backup';
import type { Repositories } from '@/storage/repositories';

/** Güncellenen oyun sayısını döner. Arayüz donmasın diye oyunlar arasında nefes verir. */
export async function upgradeAnalyses(repos: Repositories): Promise<number> {
  if ((await repos.cache.get<number>(CLASSIFIER_KEY)) === CLASSIFIER_VERSION) return 0;
  let changed = 0;
  for (const id of await repos.analyses.ids()) {
    const old = await repos.analyses.get(id);
    if (!old || old.rules === CLASSIFIER_VERSION) continue;
    const next = reclassify(old);
    await repos.analyses.put(next);
    const game = await repos.games.get(id);
    if (game) await repos.cards.refreshExplanations(cardsFromGame(game, next));
    changed++;
    await new Promise((r) => setTimeout(r));
  }
  await repos.cache.set(CLASSIFIER_KEY, CLASSIFIER_VERSION);
  return changed;
}
