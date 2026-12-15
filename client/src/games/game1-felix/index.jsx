import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { game, createEngine } from './engine.js';
import { useScoreSubmit } from '../../hooks/useScoreSubmit.js';
import ArcadeCabinet from '../../components/ArcadeCabinet';
import EndOverlay from '../../components/EndOverlay.jsx';
import { useGameEngine } from '../../hooks/useGameEngine';
import { leaderboardGames } from '../../config/leaderboardGames.js';

const FIX_IT_GAME_ID = 'game1-felix-fix';
const WRECK_IT_GAME_ID = 'game1-felix-wreck';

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
  } = useScoreSubmit(FIX_IT_GAME_ID);
  const [phase, setPhase] = useState('menu');
  const [finalScore, setFinalScore] = useState(null);
  const [finalGameId, setFinalGameId] = useState(FIX_IT_GAME_ID);
  const [refreshKey, setRefreshKey] = useState(0);
  const submittedThisRound = useRef(false);

  const handleGameOver = useCallback((score, mode) => {
    if (submittedThisRound.current) {
      return;
    }
    const finishedGameId = mode?.gameId === WRECK_IT_GAME_ID
      ? WRECK_IT_GAME_ID
      : FIX_IT_GAME_ID;
    submittedThisRound.current = true;
    setFinalScore(score);
    setFinalGameId(finishedGameId);
    setPhase('over');
    void submitScore(score, finishedGameId);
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

  const startOrRestart = useCallback((gameId = FIX_IT_GAME_ID) => {
    submittedThisRound.current = false;
    setFinalScore(null);
    resetScoreSubmit();
    restart(gameId);
  }, [resetScoreSubmit, restart]);

  const secondsLeft = status.secondsLeft ?? 120;
  const minutesText = Math.floor(secondsLeft / 60);
  const secondsText = String(secondsLeft % 60).padStart(2, '0');
  const modeName = status.gameId === WRECK_IT_GAME_ID
    ? 'Mode: Wreck-it'
    : getModeDisplay(status.currentMode ?? 'MENU');
  const scoreboardText = status.gameState === 'ERROR'
    ? `FIX-IT FELIX | ${status.error}`
    : `${modeName} | LEVEL ${status.level ?? 1} | SCORE: ${status.score ?? 0} | TIME ${minutesText}:${secondsText}${status.gameState === 'LOADING' ? ' | LOADING...' : ''}`;
  const finalGameLabel = leaderboardGames.find((entry) => entry.id === finalGameId)?.label || 'Felix';
  const submitFinalScore = useCallback(
    (score) => submitScore(score, finalGameId),
    [submitScore, finalGameId]
  );

  let overlay = null;
  if (phase === 'menu' && status.gameState !== 'LOADING' && status.gameState !== 'ERROR') {
    overlay = (
      <EndOverlay
        mode="menu"
        title="Fix-It Felix"
        subtitle="Move with the arrow keys; press Space to interact. F/R switch modes during play."
        onPrimary={() => startOrRestart(FIX_IT_GAME_ID)}
        primaryLabel="Start Fix-It"
        onSecondary={() => startOrRestart(WRECK_IT_GAME_ID)}
        secondaryLabel="Start Wreck-It"
      />
    );
  } else if (phase === 'over' && finalScore !== null) {
    overlay = (
      <EndOverlay
        mode="over"
        title="Game over"
        score={finalScore}
        scoreSubmit={{ status: scoreSubmitStatus, message: scoreSubmitMessage, submitScore: submitFinalScore }}
        gameId={finalGameId}
        leaderboardTitle={`${finalGameLabel} — Top 10`}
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
