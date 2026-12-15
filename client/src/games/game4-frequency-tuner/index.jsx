import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { createEngine, game } from './engine';
import { useGameEngine } from '../../hooks/useGameEngine';
import { useScoreSubmit } from '../../hooks/useScoreSubmit.js';
import ArcadeCabinet from '../../components/ArcadeCabinet';
import EndOverlay from '../../components/EndOverlay.jsx';

export default function Game() {
  const navigate = useNavigate();
  const {
    status: scoreSubmitStatus,
    message: scoreSubmitMessage,
    submitScore,
    reset: resetScoreSubmit
  } = useScoreSubmit(game.id);
  const [phase, setPhase] = useState('playing');
  const [finalScore, setFinalScore] = useState(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const submittedThisRound = useRef(false);

  const handleGameOver = useCallback((score) => {
    if (submittedThisRound.current) {
      return;
    }
    submittedThisRound.current = true;
    setFinalScore(score);
    setPhase('over');
    void submitScore(score);
  }, [submitScore]);

  const { canvasRef, status, restart } = useGameEngine(createEngine, { onGameOver: handleGameOver });

  useEffect(() => {
    if (status.phase === 'playing') {
      setPhase('playing');
    } else if (status.phase === 'over') {
      setPhase('over');
    }
  }, [status.phase]);

  useEffect(() => {
    if (scoreSubmitStatus === 'saved') {
      setRefreshKey((key) => key + 1);
    }
  }, [scoreSubmitStatus]);

  const restartRound = useCallback(() => {
    submittedThisRound.current = false;
    setFinalScore(null);
    setPhase('playing');
    resetScoreSubmit();
    restart();
  }, [resetScoreSubmit, restart]);

  const scoreboard = status.gameState === 'ERROR'
    ? `FREQUENCY TUNER | ${status.error}`
    : `FREQUENCY TUNER | LEVEL ${status.level ?? 1} | SCORE: ${status.score ?? 0} | LIVES: ${status.lives ?? 3}${status.gameState === 'LOADING' ? ' | LOADING...' : ''}`;
  const overlay = phase === 'over' && finalScore !== null ? (
    <EndOverlay
      mode="over"
      title="SIGNAL LOST"
      score={finalScore}
      scoreSubmit={{ status: scoreSubmitStatus, message: scoreSubmitMessage, submitScore }}
      gameId={game.id}
      onPrimary={restartRound}
      primaryLabel="Restart"
      onBack={() => navigate('/')}
      extra={{ refreshKey }}
    />
  ) : null;

  return (
    <ArcadeCabinet
      theme="purple"
      title={game.title || 'Frequency Tuner'}
      scoreboard={scoreboard}
      canvasRef={canvasRef}
      canvasProps={{ id: 'gameCanvas' }}
      overlay={overlay}
    />
  );
}
