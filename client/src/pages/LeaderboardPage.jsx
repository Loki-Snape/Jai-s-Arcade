import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { getMyScores } from '../api/scores.js';
import Navbar from '../components/Navbar.jsx';
import Leaderboard from '../components/Leaderboard.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { leaderboardGames } from '../config/leaderboardGames.js';
import { normalizeMyScores } from '../utils/leaderboard.js';
import '../styles/leaderboard.css';

const firstGameId = leaderboardGames[0].id;

export default function LeaderboardPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedGameId = searchParams.get('game');
  const selectedGameId = leaderboardGames.some((game) => game.id === requestedGameId)
    ? requestedGameId
    : firstGameId;
  const selectedGame = leaderboardGames.find((game) => game.id === selectedGameId);
  const { user, loading: authLoading } = useAuth();
  const [myScores, setMyScores] = useState([]);
  const [myScoresState, setMyScoresState] = useState({ status: 'loading', message: '' });
  const [retryKey, setRetryKey] = useState(0);

  useEffect(() => {
    if (authLoading || !user) {
      return undefined;
    }

    const controller = new AbortController();
    setMyScoresState({ status: 'loading', message: '' });
    getMyScores({ signal: controller.signal }).then((data) => {
      if (controller.signal.aborted) {
        return;
      }
      setMyScores(normalizeMyScores(data));
      setMyScoresState({ status: 'ready', message: '' });
    }).catch((error) => {
      if (controller.signal.aborted) {
        return;
      }
      setMyScoresState({
        status: 'error',
        message: error.response?.data?.message || 'Could not load your scores'
      });
    });

    return () => controller.abort();
  }, [authLoading, user, retryKey]);

  const selectGame = (event) => {
    const nextParams = new URLSearchParams(searchParams);
    nextParams.set('game', event.target.value);
    setSearchParams(nextParams);
  };

  return (
    <main className="leaderboard-page">
      <Navbar />
      <header className="leaderboard-page__header">
        <p className="leaderboard-page__eyebrow">Jai&apos;s Arcade</p>
        <h1>Leaderboards</h1>
        <label className="leaderboard-page__selector">
          <span>Choose a game</span>
          <select value={selectedGameId} onChange={selectGame}>
            {leaderboardGames.map((game) => (
              <option value={game.id} key={game.id}>{game.label}</option>
            ))}
          </select>
        </label>
      </header>

      <div className="leaderboard-page__grid">
        <section className="leaderboard-page__panel leaderboard-page__board-panel">
          <Leaderboard
            gameId={selectedGameId}
            refreshKey={selectedGameId}
            title={`${selectedGame.label} — Top 10`}
          />
        </section>

        <section className="leaderboard-page__panel" aria-labelledby="your-scores-title">
          <h2 id="your-scores-title">Your scores</h2>
          {authLoading ? (
            <p role="status">Loading your account...</p>
          ) : !user ? (
            <p>
              Log in to see your scores. <Link to="/auth">Log in</Link>
            </p>
          ) : myScoresState.status === 'loading' ? (
            <p role="status">Loading your scores...</p>
          ) : myScoresState.status === 'error' ? (
            <div className="leaderboard-page__error" role="alert">
              <span>{myScoresState.message}</span>
              <button type="button" onClick={() => setRetryKey((key) => key + 1)}>
                Retry
              </button>
            </div>
          ) : myScores.length === 0 ? (
            <p>You haven&apos;t played any listed games yet.</p>
          ) : (
            <div className="leaderboard-page__table-wrap">
              <table className="leaderboard-page__table">
                <thead>
                  <tr>
                    <th scope="col">Game</th>
                    <th scope="col">Best score</th>
                    <th scope="col">Best rank</th>
                    <th scope="col">Plays</th>
                  </tr>
                </thead>
                <tbody>
                  {myScores.map((score) => {
                    const game = leaderboardGames.find((entry) => entry.id === score.gameId);
                    return (
                      <tr key={score.gameId}>
                        <th scope="row">{game?.label || score.gameId}</th>
                        <td>{score.bestScore.toLocaleString('en-US')}</td>
                        <td>{score.bestRank > 0 ? `#${score.bestRank}` : '-'}</td>
                        <td>{score.plays.toLocaleString('en-US')}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
