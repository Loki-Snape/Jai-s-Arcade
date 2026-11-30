import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { game, startFelixGame } from './engine.js';
import { useScoreSubmit } from '../../hooks/useScoreSubmit.js';
import ArcadeCabinet from '../../components/ArcadeCabinet';

const GAME_ID = game.id;

function getModeDisplay(currentMode) {
  const modeMap = {
    MENU: 'Insert Coin (Select Mode)',
    FELIX_MODE: 'Mode: Fix-it',
    RALPH_MODE: 'Mode: Wreck-it',
    WIN: 'Mode: Fix-it',
    GAME_OVER: 'Mode: Fix-it'
  };
  return modeMap[currentMode] || currentMode;
}

export default function Game() {
  const canvasRef = useRef(null);
  const [status, setStatus] = useState({
    score: 0,
    lives: 3,
    currentMode: 'MENU',
    opponentTickCount: 0
  });
  const {
    status: scoreStatus,
    message: scoreMessage,
    submitScore,
    reset
  } = useScoreSubmit(GAME_ID);

  useEffect(() => {
    if (['MENU', 'FELIX_MODE', 'RALPH_MODE'].includes(status.currentMode)) {
      reset();
    }
  }, [status.currentMode, reset]);

  useEffect(() => {
    if (!canvasRef.current) {
      return undefined;
    }

    canvasRef.current.focus();

    let active = true;

    const cleanup = startFelixGame(
      canvasRef.current,
      (finalScore) => {
        if (!active) {
          return;
        }
        submitScore(finalScore);
      },
      (nextStatus) => {
        if (active) {
          setStatus(nextStatus);
        }
      }
    );

    return () => {
      active = false;
      if (typeof cleanup === 'function') {
        cleanup();
      }
    };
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
  const scoreboardText = `${getModeDisplay(status.currentMode)} | SCORE: ${status.score} | LIVES: ${status.lives} | TICK: ${status.opponentTickCount}`;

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