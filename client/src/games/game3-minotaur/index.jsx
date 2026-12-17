import { game, createEngine } from './engine';
import { useGameEngine } from '../../hooks/useGameEngine';
import ArcadeCabinet from '../../components/ArcadeCabinet';

export default function Game() {
  const { canvasRef, status } = useGameEngine(createEngine);
  const score = (status.score ?? 0).toLocaleString('en-US');
  const scoreboardText = status.gameState === 'ERROR'
    ? `MYTHIC THREAD LENGTH: ${status.error}`
    : `MYTHIC THREAD | LEVEL ${status.level ?? 1}/${status.levelCount ?? 10} | LENGTH ${status.length ?? 1}/${status.target ?? '-'} | SCORE: ${score}${status.gameState === 'LOADING' ? ' | LOADING...' : ''}`;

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
