import { games } from '../data/games.js';
import { pool } from '../config/db.js';

try {
  for (const game of games) {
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

  console.log(`Upserted ${games.length} games`);
} catch (error) {
  console.error('Failed to seed games:', error);
  process.exitCode = 1;
} finally {
  await pool.end();
}
