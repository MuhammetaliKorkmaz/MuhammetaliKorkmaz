/**
 * Bağımlılık kabı: somut servisleri tek yerde oluşturur.
 * Mobil veya farklı bir platform için sadece bu dosyanın bir eşdeğeri yazılır;
 * domain ve uygulama mantığı aynen kalır.
 */
import type { AnalysisEngine, HumanMovePredictor, OpeningBook } from '@/domain/ports';
import { DEFAULT_SETTINGS, type Settings } from '@/domain/types';
import { UciEngine } from '@/services/engine/UciEngine';
import { createWorkerTransport } from '@/services/engine/workerTransport';
import { ChessComClient } from '@/services/chesscom/ChessComClient';
import { LichessExplorer } from '@/services/lichess/LichessExplorer';
import { createRepositories, type Repositories } from '@/storage/repositories';
import { AnalysisJobs } from './analysisJobs';
import { AutoSync } from './autoSync';

export interface AppServices {
  repos: Repositories;
  /** Oyun analizi gibi uzun işler için arka plan motoru */
  engine: () => AnalysisEngine;
  /** Etkileşimli (canlı) analiz için ayrı motor — uzun analiz sürerken de cevap verir */
  liveEngine: () => AnalysisEngine;
  book: OpeningBook;
  human: HumanMovePredictor;
  jobs: AnalysisJobs;
  sync: AutoSync;
  /** UI ayarları değiştikçe servislerin güncel ayarı görmesi için */
  setSettings: (s: Settings) => void;
}

export function createAppServices(): AppServices {
  const repos = createRepositories();
  let settingsCache: Settings | undefined;
  void repos.settings.get().then((s) => (settingsCache = s));

  const lazyEngine = () => {
    let instance: AnalysisEngine | undefined;
    return () => (instance ??= new UciEngine(createWorkerTransport()));
  };

  const explorer = new LichessExplorer(repos.cache, () => settingsCache?.lichessToken);

  const engine = lazyEngine();
  const chessCom = new ChessComClient();
  const jobs = new AnalysisJobs({ engine, repos, settings: () => settingsCache ?? DEFAULT_SETTINGS });
  return {
    repos,
    engine,
    jobs,
    sync: new AutoSync({ client: chessCom, repos, jobs }),
    setSettings: (s) => {
      settingsCache = s;
    },
    liveEngine: lazyEngine(),
    book: explorer,
    human: explorer,
  };
}
