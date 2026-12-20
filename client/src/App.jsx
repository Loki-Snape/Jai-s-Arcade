import { Navigate, Route, Routes } from 'react-router-dom';
import { Suspense, lazy } from 'react';

const Lobby = lazy(() => import('./pages/Lobby'));
const Auth = lazy(() => import('./pages/Auth'));
const Game = lazy(() => import('./pages/Game'));
const LeaderboardPage = lazy(() => import('./pages/LeaderboardPage'));

export default function App() {
  return (
    <Suspense fallback={<div className="loading-shell">Loading Jai&apos;s Arcade...</div>}>
      <Routes>
        <Route path="/" element={<Lobby />} />
        <Route path="/auth" element={<Auth />} />
        <Route path="/leaderboard" element={<LeaderboardPage />} />
        <Route path="/games/:slug" element={<Game />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  );
}
