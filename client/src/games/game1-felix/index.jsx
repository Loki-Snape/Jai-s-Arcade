import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { game, startFelixGame } from './engine.js';
import { useScoreSubmit } from '../../hooks/useScoreSubmit.js';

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
  const navigate = useNavigate();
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
    textAlign: 'center',
    fontFamily: 'monospace',
    fontSize: '0.75rem',
    color: scoreStatus === 'saved'
      ? '#8ef08b'
      : ['login_required', 'skipped', 'saving'].includes(scoreStatus)
        ? '#fbbf24'
        : '#fb7185'
  };

  return (
    <main className="page-shell felix-cabinet-page">
      <button className="return-lobby-button" onClick={() => navigate('/')} aria-label="Return to lobby">
        ↩
      </button>
      <section className="felix-cabinet" aria-label={game?.title || 'Fix-It Felix cabinet'}>
        <div className="felix-scoreboard" aria-live="polite">
          {getModeDisplay(status.currentMode)} | SCORE: {status.score} | LIVES: {status.lives} | TICK: {status.opponentTickCount}
        </div>
        {scoreStatus !== 'idle' && (
          <div aria-live="polite" style={scoreMessageStyle}>
            {scoreMessage}
            {scoreStatus === 'login_required' && (
              <>
                {' '}
                <Link to="/auth" style={{ color: 'inherit' }}>Log in</Link>
              </>
            )}
          </div>
        )}
        <div className="felix-screen-bezel">
          <canvas ref={canvasRef} tabIndex={0} width="800" height="600" className="game-canvas" aria-label={game?.title || 'Fix-It Felix'} />
        </div>
      </section>
    </main>
  );
}