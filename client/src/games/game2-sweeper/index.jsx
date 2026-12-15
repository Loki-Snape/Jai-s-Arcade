import { createEngine } from './engine';
import { useGameEngine } from '../../hooks/useGameEngine';
import ArcadeCabinet from '../../components/ArcadeCabinet';

export default function Game() {
  const { canvasRef, status } = useGameEngine(createEngine);
  const scoreboardText = status.gameState === 'ERROR'
    ? `SPECTRAL SWEEPER | ${status.error}`
    : `SPECTRAL SWEEPER | LEVEL ${status.level ?? 1} | SCORE: ${status.score}${status.gameState === 'LOADING' ? ' | LOADING...' : ''}`;

  return (
    <ArcadeCabinet
      theme="cyan"
      title="Spectral Sweeper"
      scoreboard={scoreboardText}
      canvasRef={canvasRef}
      canvasProps={{ id: 'gameCanvas' }}
    />
  );
}
