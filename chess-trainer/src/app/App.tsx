import { HashRouter, NavLink, Navigate, Route, Routes } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { AppProvider, useApp, useJobs } from './AppContext';
import { GamesPage } from '@/features/games/GamesPage';
import { ReviewPage } from '@/features/review/ReviewPage';
import { OpeningsPage } from '@/features/openings/OpeningsPage';
import { TrainingPage } from '@/features/training/TrainingPage';
import { SettingsPage } from '@/features/settings/SettingsPage';
import { Icon, type IconName } from '@/ui/components/Icon';
import { Avatar, Progress } from '@/ui/components/Explanation';

function NavItem({ to, icon, label, count }: { to: string; icon: IconName; label: string; count?: number }) {
  return (
    <NavLink to={to} className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
      <Icon name={icon} />
      <span className="label">{label}</span>
      {!!count && <span className="count label">{count}</span>}
    </NavLink>
  );
}

function JobStatus() {
  const { services } = useApp();
  const jobs = useJobs();
  if (!jobs.running) return null;
  const { done, total } = jobs.running.progress;
  return (
    <div className="job-status" title="Arka planda oyun analizi">
      <span className="label">Analiz: {done}/{total} · kuyrukta {jobs.queued.length}</span>
      <Progress value={done} total={total} />
      <button className="ghost sm label" onClick={() => services.jobs.cancelAll()}>Durdur</button>
    </div>
  );
}

function Sidebar() {
  const { services, profiles, profile, setActiveProfile } = useApp();
  const due = useLiveQuery(
    async () => (profile ? (await services.repos.cards.due(profile.id, Date.now())).length : 0),
    [profile?.id],
  );
  return (
    <aside className="sidebar">
      <div className="brand">
        <div className="brand-logo">♞</div>
        <span>Satranç Antrenörü</span>
      </div>
      <NavItem to="/games" icon="games" label="Oyunlarım" />
      <NavItem to="/openings" icon="openings" label="Açılışlar" />
      <NavItem to="/training" icon="training" label="Antrenman" count={due} />
      <NavItem to="/settings" icon="settings" label="Ayarlar" />
      <div className="sidebar-bottom">
        <JobStatus />
        {profiles.length > 0 && (
          <div className="profile-switch">
            <span className="eyebrow label" style={{ padding: '0 8px' }}>Oyuncu</span>
            {profiles.map((p) => (
              <button key={p.id} className={`profile-chip ${p.id === profile?.id ? 'active' : ''}`} onClick={() => void setActiveProfile(p.id)} title={p.name}>
                <Avatar name={p.name} />
                <span className="label">{p.name}</span>
              </button>
            ))}
          </div>
        )}
      </div>
    </aside>
  );
}

function RequireProfile({ children }: { children: React.ReactNode }) {
  const { profile, loaded } = useApp();
  if (!loaded) return null;
  if (!profile) return <Navigate to="/settings" replace />;
  return <>{children}</>;
}

export function App() {
  return (
    <AppProvider>
      <HashRouter>
        <div className="shell">
          <Sidebar />
          <main className="main">
            <Routes>
              <Route path="/" element={<Navigate to="/games" replace />} />
              <Route path="/games" element={<RequireProfile><GamesPage /></RequireProfile>} />
              <Route path="/games/:id" element={<RequireProfile><ReviewPage /></RequireProfile>} />
              <Route path="/openings" element={<RequireProfile><OpeningsPage /></RequireProfile>} />
              <Route path="/training" element={<RequireProfile><TrainingPage /></RequireProfile>} />
              <Route path="/settings" element={<SettingsPage />} />
            </Routes>
          </main>
        </div>
      </HashRouter>
    </AppProvider>
  );
}
