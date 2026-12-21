import { HashRouter, NavLink, Navigate, Route, Routes } from 'react-router-dom';
import { AppProvider, useApp } from './AppContext';
import { GamesPage } from '@/features/games/GamesPage';
import { ReviewPage } from '@/features/review/ReviewPage';
import { OpeningsPage } from '@/features/openings/OpeningsPage';
import { TrainingPage } from '@/features/training/TrainingPage';
import { SettingsPage } from '@/features/settings/SettingsPage';

function TopBar() {
  const { profiles, profile, setActiveProfile } = useApp();
  return (
    <header className="topbar">
      <span className="brand">♞ Satranç Antrenörü</span>
      <nav>
        <NavLink to="/games">Oyunlar</NavLink>
        <NavLink to="/openings">Açılışlar</NavLink>
        <NavLink to="/training">Antrenman</NavLink>
        <NavLink to="/settings">Ayarlar</NavLink>
      </nav>
      <span className="spacer" />
      {profiles.length > 0 && (
        <label className="inline">
          Oyuncu
          <select value={profile?.id} onChange={(e) => void setActiveProfile(e.target.value)}>
            {profiles.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </label>
      )}
    </header>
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
        <div className="app">
          <TopBar />
          <main>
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
