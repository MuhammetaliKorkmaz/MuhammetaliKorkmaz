/**
 * Uygulama genel durumu: servisler, ayarlar ve etkin profil.
 * Bileşenler servislere doğrudan değil useApp() ile erişir; testte/mobilde farklı bir kap verilebilir.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useState, useSyncExternalStore, type ReactNode } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import type { Profile, Settings } from '@/domain/types';
import { DEFAULT_SETTINGS } from '@/domain/types';
import { createAppServices, type AppServices } from '@/application/container';
import { upgradeAnalyses } from '@/application/upgradeAnalyses';

interface AppContextValue {
  services: AppServices;
  settings: Settings;
  updateSettings: (changes: Partial<Settings>) => Promise<void>;
  profiles: Profile[];
  /** Profiller veritabanından okundu mu */
  loaded: boolean;
  profile: Profile | undefined;
  setActiveProfile: (id: string) => Promise<void>;
}

const Ctx = createContext<AppContextValue | null>(null);

export function AppProvider({ children, services: injected }: { children: ReactNode; services?: AppServices }) {
  const services = useMemo(() => injected ?? createAppServices(), [injected]);
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const profilesRaw = useLiveQuery(() => services.repos.profiles.list(), [services]);
  const profiles = profilesRaw ?? [];

  useEffect(() => {
    void services.repos.settings.get().then(setSettings);
  }, [services]);
  useEffect(() => services.setSettings(settings), [services, settings]);

  useEffect(() => void upgradeAnalyses(services.repos).catch((e: unknown) => console.warn('Eski analizler güncellenemedi', e)), [services]);
  // Kullanıcı adı eklenince/değişince ya da ayar açılınca beklemeden kontrol et
  const usernames = profiles.map((p) => `${p.id}:${p.chessComUsername ?? ''}`).join('|');
  useEffect(() => (settings.autoSync && usernames ? services.sync.start() : undefined), [services, settings.autoSync, usernames]);

  const updateSettings = useCallback(
    async (changes: Partial<Settings>) => setSettings(await services.repos.settings.update(changes)),
    [services],
  );

  const profile = profiles.find((p) => p.id === settings.activeProfileId) ?? profiles[0];

  const value: AppContextValue = {
    services,
    settings,
    updateSettings,
    profiles,
    loaded: profilesRaw !== undefined,
    profile,
    setActiveProfile: (id) => updateSettings({ activeProfileId: id }),
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useApp(): AppContextValue {
  const v = useContext(Ctx);
  if (!v) throw new Error('useApp, AppProvider içinde kullanılmalı');
  return v;
}

/** Arka plan analiz kuyruğunun durumu */
export function useJobs() {
  const { services } = useApp();
  return useSyncExternalStore(services.jobs.subscribe, services.jobs.getState);
}

/** Chess.com senkronunun durumu */
export function useSyncState() {
  const { services } = useApp();
  return useSyncExternalStore(services.sync.subscribe, services.sync.getState);
}

/** Etkin profilin reytingi (son oyunlardan) — açıklama seviyesi ve insan istatistiği için. */
export function useProfileRating(): number {
  const { services, profile } = useApp();
  const rating = useLiveQuery(async () => {
    if (!profile) return undefined;
    const games = (await services.repos.games.byProfile(profile.id)).slice(0, 20);
    const ratings = games.map((g) => (g.userColor === 'w' ? g.whiteElo : g.blackElo)).filter((r): r is number => !!r);
    return ratings.length ? Math.round(ratings.reduce((a, b) => a + b, 0) / ratings.length) : undefined;
  }, [profile?.id]);
  return rating ?? 1200;
}
