/**
 * Bağımlılık kabı: somut servisleri tek yerde oluşturur.
 * Mobil veya farklı bir platform için sadece bu dosyanın bir eşdeğeri yazılır;
 * domain ve uygulama mantığı aynen kalır.
 */
import type { AnalysisEngine, Explainer, HumanMovePredictor, OpeningBook } from '@/domain/ports';
import { DEFAULT_SETTINGS, type Settings } from '@/domain/types';
import { templateExplainer } from '@/domain/explain/templateExplainer';
import { UciEngine } from '@/services/engine/UciEngine';
import { createWorkerTransport } from '@/services/engine/workerTransport';
import { ChessComClient } from '@/services/chesscom/ChessComClient';
import { LichessExplorer } from '@/services/lichess/LichessExplorer';
import { createRepositories, type Repositories } from '@/storage/repositories';
import { AnalysisJobs } from './analysisJobs';

export interface AppServices {
  repos: Repositories;
  /** Oyun analizi gibi uzun işler için arka plan motoru */
  engine: () => AnalysisEngine;
  /** Etkileşimli (canlı) analiz için ayrı motor — uzun analiz sürerken de cevap verir */
  liveEngine: () => AnalysisEngine;
  chessCom: ChessComClient;
  book: OpeningBook;
  human: HumanMovePredictor;
  explainer: (settings: Settings) => Explainer;
  jobs: AnalysisJobs;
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
  let claude: { key: string; model: string; instance: Explainer } | undefined;

  const engine = lazyEngine();
  return {
    repos,
    engine,
    jobs: new AnalysisJobs({ engine, repos, settings: () => settingsCache ?? DEFAULT_SETTINGS }),
    setSettings: (s) => {
      settingsCache = s;
    },
    liveEngine: lazyEngine(),
    chessCom: new ChessComClient(),
    book: explorer,
    human: explorer,
    explainer(settings) {
      settingsCache = settings;
      if (!settings.useClaude || !settings.claudeApiKey) return templateExplainer;
      if (!claude || claude.key !== settings.claudeApiKey || claude.model !== settings.claudeModel) {
        claude = {
          key: settings.claudeApiKey,
          model: settings.claudeModel,
          instance: lazyClaude(settings.claudeApiKey, settings.claudeModel),
        };
      }
      return claude.instance;
    },
  };
}

/** Claude SDK'sı büyük olduğu için sadece ilk kullanımda yüklenir. */
function lazyClaude(apiKey: string, model: string): Explainer {
  let loaded: Promise<Explainer> | undefined;
  return {
    id: 'claude',
    async explain(insight, context) {
      loaded ??= import('@/services/llm/ClaudeExplainer').then((m) => new m.ClaudeExplainer(apiKey, model));
      return (await loaded).explain(insight, context);
    },
  };
}
