import { game, createEngine } from './engine';
import { useGameEngine } from '../../hooks/useGameEngine';
import ArcadeCabinet from '../../components/ArcadeCabinet';

export default function Game() {
  const { canvasRef, status } = useGameEngine(createEngine);
  const scoreboardText = status.gameState === 'ERROR'
    ? `MYTHIC THREAD LENGTH: ${status.error}`
    : `MYTHIC THREAD | LENGTH: ${status.length ?? 1} / ${status.winLength ?? '-'} | SCORE: ${status.score}${status.gameState === 'LOADING' ? ' | LOADING...' : ''}`;

  return (
    <ArcadeCabinet
      theme="green"
      title={game?.title || 'Labyrinth of the Minotaur'}
      scoreboard={scoreboardText}
      canvasRef={canvasRef}
      canvasProps={{ id: 'gameCanvas' }}
    />
  );
}
