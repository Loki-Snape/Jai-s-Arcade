import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { game, createEngine } from './engine.js';
import { useScoreSubmit } from '../../hooks/useScoreSubmit.js';
import ArcadeCabinet from '../../components/ArcadeCabinet';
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
  const {
    status: scoreStatus,
    message: scoreMessage,
    submitScore,
    reset
  } = useScoreSubmit(GAME_ID);
  const { canvasRef, status, restart } = useGameEngine(createEngine, { onGameOver: submitScore });

  useEffect(() => {
    if (['MENU', 'FELIX_MODE', 'RALPH_MODE'].includes(status.currentMode ?? 'MENU')) {
      reset();
    }
  }, [status.currentMode, reset]);

  useEffect(() => {
    canvasRef.current?.focus();
  }, []);

  const scoreMessageStyle = {
    position: 'absolute',
    left: '50%',
    bottom: '2.5%',
    transform: 'translateX(-50%)',
    zIndex: 3,
    maxWidth: '90%',
    padding: '6px 14px',
    borderRadius: '999px',
    background: 'rgba(2, 6, 23, 0.82)',
    fontFamily: "'Press Start 2P', monospace",
    fontSize: 'clamp(0.45rem, 0.9vw, 0.7rem)',
    textAlign: 'center',
    pointerEvents: 'auto',
    color: scoreStatus === 'saved'
      ? '#8ef08b'
      : ['login_required', 'skipped', 'saving'].includes(scoreStatus)
        ? '#fbbf24'
        : '#fb7185'
  };
  const secondsLeft = status.secondsLeft ?? 120;
  const minutesText = Math.floor(secondsLeft / 60);
  const secondsText = String(secondsLeft % 60).padStart(2, '0');
  const scoreboardText = status.gameState === 'ERROR'
    ? `FIX-IT FELIX | ${status.error}`
    : `${getModeDisplay(status.currentMode ?? 'MENU')} | LEVEL ${status.level ?? 1} | SCORE: ${status.score} | TIME ${minutesText}:${secondsText}${status.gameState === 'LOADING' ? ' | LOADING...' : ''}`;

  return (
    <ArcadeCabinet
      theme="pink"
      title={game?.title || 'Fix-It Felix'}
      scoreboard={scoreboardText}
      canvasRef={canvasRef}
      canvasProps={{ id: 'gameCanvas' }}
    >
      {scoreStatus !== 'idle' ? (
          <div aria-live="polite" style={scoreMessageStyle}>
            {scoreMessage}
            {scoreStatus === 'login_required' && (
              <>
                {' '}
                <Link to="/auth" style={{ color: 'inherit' }}>Log in</Link>
              </>
            )}
          </div>
      ) : null}
    </ArcadeCabinet>
  );
}