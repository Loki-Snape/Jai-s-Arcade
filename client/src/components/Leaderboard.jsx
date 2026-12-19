import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import axiosClient from '../api/axiosClient.js';
import { normalizeRows } from '../utils/leaderboard.js';

export default function Leaderboard({ gameId, refreshKey }) {
  const { user } = useAuth();
  const [rows, setRows] = useState([]);
  const [state, setState] = useState({ status: 'loading', message: '' });
  const [retryKey, setRetryKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setState({ status: 'loading', message: '' });

    axiosClient.get(`/api/scores/${encodeURIComponent(gameId)}`, {
      signal: controller.signal
    }).then(({ data }) => {
      if (controller.signal.aborted) {
        return;
      }
      setRows(normalizeRows(data));
      setState({ status: 'ready', message: '' });
    }).catch((error) => {
      if (controller.signal.aborted) {
        return;
      }
      setState({
        status: 'error',
        message: error.response?.data?.message || 'Could not load scores'
      });
    });

    return () => controller.abort();
  }, [gameId, refreshKey, retryKey]);

  return (
    <section className="leaderboard" aria-labelledby="leaderboard-title">
      <h3 id="leaderboard-title" className="leaderboard__title">Top 10</h3>
      {state.status === 'loading' ? (
        <p className="leaderboard__message" role="status">Loading leaderboard...</p>
      ) : state.status === 'error' ? (
        <div className="leaderboard__message" role="alert">
          <span>{state.message}</span>
          <button type="button" className="leaderboard__retry" onClick={() => setRetryKey((key) => key + 1)}>
            Retry
          </button>
        </div>
      ) : rows.length === 0 ? (
        <p className="leaderboard__message">No scores yet, be the first!</p>
      ) : (
        <ol className="leaderboard__rows">
          {rows.map((row) => {
            const isCurrentUser = Boolean(
              user?.username &&
              row.username.toLowerCase() === user.username.toLowerCase()
            );
            return (
              <li
                className={`leaderboard__row${isCurrentUser ? ' leaderboard__row--current' : ''}`}
                key={`${row.rank}-${row.username}`}
              >
                <span className="leaderboard__rank">{row.rank}.</span>
                <span className="leaderboard__username">{row.username}</span>
                <span className="leaderboard__score">{row.score.toLocaleString('en-US')}</span>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
