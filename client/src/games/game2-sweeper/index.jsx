import { useNavigate } from 'react-router-dom';
import { createEngine } from './engine';
import { useGameEngine } from '../../hooks/useGameEngine';

export default function Game() {
  const navigate = useNavigate();
  const { canvasRef, status } = useGameEngine(createEngine);

  return (
    <main className="sweeper-cabinet-page">
      <button type="button" className="return-arcade-button" onClick={() => navigate('/')} aria-label="Return to Arcade">
        Return to Arcade
      </button>

      <section className="sweeper-cabinet-shell" aria-label="Spectral Sweeper arcade cabinet">
        <div className="sweeper-scoreboard">
          {status.gameState === 'ERROR'
            ? `SPECTRAL SWEEPER | ${status.error}`
            : `SPECTRAL SWEEPER | SCORE: ${status.score}${status.gameState === 'LOADING' ? ' | LOADING...' : ''}`}
        </div>

        <div className="sweeper-bezel">
          <canvas
            id="gameCanvas"
            ref={canvasRef}
            width="800"
            height="600"
            className="game-canvas sweeper-canvas"
            aria-label="Spectral Sweeper"
          />
        </div>
      </section>
    </main>
  );
}
