import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { game, createEngine } from './engine.js';
import { useScoreSubmit } from '../../hooks/useScoreSubmit.js';
import ArcadeCabinet from '../../components/ArcadeCabinet';
import EndOverlay from '../../components/EndOverlay.jsx';
import { useGameEngine } from '../../hooks/useGameEngine';

const GAME_ID = game.id;

function getModeDisplay(currentMode) {
  const modeMap = {
    MENU: 'Insert Coin (Select Mode)',
    FELIX_MODE: 'Mode: Fix-it',
    RALPH_MODE: 'Mode: Wreck-it',
    GAME_OVER: 'Mode: Fix-it'
  };
  return modeMap[currentMode] || currentMode;
}

export default function Game() {
  const navigate = useNavigate();
  const {
    status: scoreSubmitStatus,
    message: scoreSubmitMessage,
    submitScore,
    reset: resetScoreSubmit
  } = useScoreSubmit(GAME_ID);
  const [phase, setPhase] = useState('menu');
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
    if (status.phase === 'menu' && status.gameState !== 'LOADING' && status.gameState !== 'ERROR') {
      setPhase('menu');
    } else if (status.phase === 'playing') {
      setPhase('playing');
    } else if (status.phase === 'over') {
      setPhase('over');
    }
  }, [status.phase, status.gameState]);

  useEffect(() => {
    if (scoreSubmitStatus === 'saved') {
      setRefreshKey((key) => key + 1);
    }
  }, [scoreSubmitStatus]);

  useEffect(() => {
    canvasRef.current?.focus();
  }, []);

  const startOrRestart = useCallback(() => {
    submittedThisRound.current = false;
    setFinalScore(null);
    resetScoreSubmit();
    restart();
  }, [resetScoreSubmit, restart]);

  const secondsLeft = status.secondsLeft ?? 120;
  const minutesText = Math.floor(secondsLeft / 60);
  const secondsText = String(secondsLeft % 60).padStart(2, '0');
  const scoreboardText = status.gameState === 'ERROR'
    ? `FIX-IT FELIX | ${status.error}`
    : `${getModeDisplay(status.currentMode ?? 'MENU')} | LEVEL ${status.level ?? 1} | SCORE: ${status.score ?? 0} | TIME ${minutesText}:${secondsText}${status.gameState === 'LOADING' ? ' | LOADING...' : ''}`;

  let overlay = null;
  if (phase === 'menu' && status.gameState !== 'LOADING' && status.gameState !== 'ERROR') {
    overlay = (
      <EndOverlay
        mode="menu"
        title="Fix-It Felix"
        subtitle="Start or F: Fix-it. R: Wreck-it. Move with the arrow keys."
        onPrimary={startOrRestart}
        primaryLabel="Start"
      />
    );
  } else if (phase === 'over' && finalScore !== null) {
    overlay = (
      <EndOverlay
        mode="over"
        title="Game over"
        score={finalScore}
        scoreSubmit={{ status: scoreSubmitStatus, message: scoreSubmitMessage, submitScore }}
        gameId={GAME_ID}
        onPrimary={startOrRestart}
        primaryLabel="Restart"
        onBack={() => navigate('/')}
        extra={{ refreshKey }}
      />
    );
  }

  return (
    <ArcadeCabinet
      theme="pink"
      title={game?.title || 'Fix-It Felix'}
      scoreboard={scoreboardText}
      canvasRef={canvasRef}
      canvasProps={{ id: 'gameCanvas' }}
      overlay={overlay}
    />
  );
}
