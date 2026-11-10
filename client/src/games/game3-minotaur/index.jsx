import { useNavigate } from 'react-router-dom';
import { game, createEngine } from './engine';
import { useGameEngine } from '../../hooks/useGameEngine';

export default function Game() {
  const navigate = useNavigate();
  const { canvasRef, status } = useGameEngine(createEngine);

  return (
    <main className="minotaur-cabinet-page">
      <button type="button" className="return-arcade-button" onClick={() => navigate('/')} aria-label="Return to Arcade">
        Return to Arcade
      </button>

      <section className="minotaur-cabinet-shell" aria-label={game?.title || 'Labyrinth of the Minotaur'}>
        <div className="minotaur-scoreboard" aria-live="polite">
          {status.gameState === 'ERROR'
            ? `MYTHIC THREAD LENGTH: ${status.error}`
            : `MYTHIC THREAD LENGTH: ${status.score}${status.gameState === 'LOADING' ? ' | LOADING...' : ''}`}
        </div>

        <div className="minotaur-bezel">
          <canvas
            id="gameCanvas"
            ref={canvasRef}
            width="800"
            height="600"
            className="game-canvas minotaur-canvas"
            aria-label={game?.title || 'Labyrinth of the Minotaur'}
          />
        </div>
      </section>
    </main>
  );
}
