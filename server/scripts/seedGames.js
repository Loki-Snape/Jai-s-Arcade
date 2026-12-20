import { games } from '../data/games.js';
import { pool } from '../config/db.js';

const seedGames = games.flatMap((game) => (
  game.id === 'game1-felix'
    ? [
        { ...game, id: 'game1-felix-fix' },
        { ...game, id: 'game1-felix-wreck' }
      ]
    : [game]
));

try {
  for (const game of seedGames) {
    await pool.query(
      `INSERT INTO games (id, title, description, thumbnail_url)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (id) DO UPDATE
       SET title = EXCLUDED.title,
           description = EXCLUDED.description,
           thumbnail_url = EXCLUDED.thumbnail_url`,
      [game.id, game.title, game.description, game.thumbnail_url],
    );
  }

  console.log(`Upserted ${seedGames.length} games`);
} catch (error) {
  console.error('Failed to seed games:', error);
  process.exitCode = 1;
} finally {
  await pool.end();
}
