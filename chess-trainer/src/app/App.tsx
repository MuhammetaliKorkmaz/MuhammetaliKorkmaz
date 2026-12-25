import { HashRouter, NavLink, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { AppProvider, useApp, useJobs } from './AppContext';
import { HomePage } from '@/features/home/HomePage';
import { GamesPage } from '@/features/games/GamesPage';
import { ReviewPage } from '@/features/review/ReviewPage';
import { OpeningsPage } from '@/features/openings/OpeningsPage';
import { StudyPage } from '@/features/study/StudyPage';
import { TrainingPage } from '@/features/training/TrainingPage';
import { SettingsPage } from '@/features/settings/SettingsPage';
import { Icon, type IconName } from '@/ui/components/Icon';
import { Karo } from '@/ui/components/Karo';
import { Progress } from '@/ui/components/Common';
import { ErrorBoundary, LoadingState } from '@/ui/components/States';

function RailItem({ to, icon, label, count }: { to: string; icon: IconName; label: string; count?: number }) {
  return (
    <NavLink to={to} end={to === '/'} className={({ isActive }) => `rail-item ${isActive ? 'active' : ''}`}>
      <Icon name={icon} size={23} />
      <span>{label}</span>
      {!!count && <span className="rail-count" aria-label={`${count} bekleyen`}>{count > 99 ? '99+' : count}</span>}
    </NavLink>
  );
}

function Rail() {
  const { services, profiles, profile, setActiveProfile } = useApp();
  const jobs = useJobs();
  const cards = useLiveQuery(async () => (profile ? (await services.repos.cards.due(profile.id, Date.now())).length : 0), [profile?.id]);
  return (
    <nav className="rail" aria-label="Ana menü">
      <span className="rail-mark"><Karo level={4} size={44} label="Satranç Antrenörü" /></span>
      <RailItem to="/" icon="wall" label="Pano" />
      <RailItem to="/openings" icon="openings" label="Açılışlar" />
      <RailItem to="/games" icon="board" label="Oyunlar" />
      <RailItem to="/training" icon="training" label="Antrenman" count={cards} />
      <RailItem to="/settings" icon="settings" label="Ayarlar" />
      <div className="rail-foot">
        {jobs.running && (
          <div className="rail-job" role="status">
            Analiz {jobs.running.progress.done}/{jobs.running.progress.total}{jobs.queued.length > 0 && `, sırada ${jobs.queued.length}`}
            <Progress value={jobs.running.progress.done} total={jobs.running.progress.total} />
            <button onClick={() => services.jobs.cancelAll()}>Durdur</button>
          </div>
        )}
        {profiles.map((p) => (
          <button key={p.id} className="player-btn" aria-pressed={p.id === profile?.id} title={`Oyuncu: ${p.name}`} onClick={() => void setActiveProfile(p.id)}>{p.name}</button>
        ))}
      </div>
    </nav>
  );
}

function Screens() {
  const { profile, loaded } = useApp();
  const { pathname } = useLocation();
  if (!loaded) return <LoadingState what="Veriler okunuyor" />;
  if (!profile && pathname !== '/settings') return <Navigate to="/settings" replace />;
  return (
    <ErrorBoundary key={pathname}>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/openings" element={<OpeningsPage />} />
        <Route path="/study" element={<StudyPage />} />
        <Route path="/games" element={<GamesPage />} />
        <Route path="/games/:id" element={<ReviewPage />} />
        <Route path="/training" element={<TrainingPage />} />
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </ErrorBoundary>
  );
}

export function App() {
  return (
    <AppProvider>
      <HashRouter>
        <div className="shell">
          <Rail />
          <main className="main"><Screens /></main>
        </div>
      </HashRouter>
    </AppProvider>
  );
}
