import { useCallback, useEffect, useRef, useState } from 'react';
import axiosClient from '../api/axiosClient.js';
import { getToken } from '../utils/authStorage.js';

export function useScoreSubmit(gameId) {
  const [result, setResult] = useState({ status: 'idle', message: '' });
  const requestInFlight = useRef(false);
  const requestGeneration = useRef(0);
  const activeRequest = useRef(null);

  useEffect(() => () => {
    requestGeneration.current += 1;
    activeRequest.current?.abort();
  }, []);

  const submitScore = useCallback(async (rawScore, gameIdOverride = gameId) => {
    if (requestInFlight.current) {
      return;
    }

    if (!getToken()) {
      setResult({ status: 'login_required', message: 'Log in to save your score' });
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

    requestInFlight.current = true;
    const generation = requestGeneration.current;
    const controller = new AbortController();
    activeRequest.current = controller;
    setResult({ status: 'saving', message: 'Saving score...' });
    try {
      await axiosClient.post('/api/scores', { game_id: gameIdOverride, score: value }, {
        signal: controller.signal
      });
      if (generation === requestGeneration.current) {
        setResult({ status: 'saved', message: 'Score saved!' });
      }
    } catch (error) {
      if (generation !== requestGeneration.current) {
        return;
      }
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
      if (generation === requestGeneration.current) {
        requestInFlight.current = false;
        activeRequest.current = null;
      }
    }
  }, [gameId]);

  const reset = useCallback(() => {
    requestGeneration.current += 1;
    requestInFlight.current = false;
    activeRequest.current?.abort();
    activeRequest.current = null;
    setResult({ status: 'idle', message: '' });
  }, []);

  return { status: result.status, message: result.message, submitScore, reset };
}
