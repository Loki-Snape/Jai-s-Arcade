import { useCallback, useRef, useState } from 'react';
import axiosClient from '../api/axiosClient.js';
import { getToken } from '../utils/authStorage.js';

export function useScoreSubmit(gameId) {
  const [result, setResult] = useState({ status: 'idle', message: '' });
  const requestInFlight = useRef(false);

  const submitScore = useCallback(async (rawScore) => {
    if (requestInFlight.current) {
      return;
    }

    let value;
    try {
      value = Math.round(Number(rawScore));
    } catch {
      setResult({ status: 'skipped', message: 'No score to save' });
      return;
    }

    if (!Number.isFinite(value) || value <= 0) {
      setResult({ status: 'skipped', message: 'No score to save' });
      return;
    }

    if (!getToken()) {
      setResult({ status: 'login_required', message: 'Log in to save your score' });
      return;
    }

    requestInFlight.current = true;
    setResult({ status: 'saving', message: 'Saving score...' });
    try {
      await axiosClient.post('/api/scores', { game_id: gameId, score: value });
      setResult({ status: 'saved', message: 'Score saved!' });
    } catch (error) {
      if (error.response?.status === 401) {
        setResult({
          status: 'login_required',
          message: 'Session expired, please log in again',
        });
      } else {
        setResult({
          status: 'error',
          message: error.response?.data?.message || 'Could not save score',
        });
      }
    } finally {
      requestInFlight.current = false;
    }
  }, [gameId]);

  const reset = useCallback(() => {
    setResult({ status: 'idle', message: '' });
  }, []);

  return { status: result.status, message: result.message, submitScore, reset };
}
