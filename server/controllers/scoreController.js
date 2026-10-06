import { pool } from '../config/db.js';

export async function submitScore(req, res) {
  const { game_id, score } = req.body ?? {};

  if (
    typeof game_id !== 'string' ||
    game_id.trim().length === 0 ||
    game_id.length > 100
  ) {
    return res.status(400).json({
      message: 'game_id must be a non-empty string no longer than 100 characters',
    });
  }

  if (!Number.isInteger(score) || score < 0 || score > 10000000) {
    return res.status(400).json({ message: 'score must be an integer between 0 and 10000000' });
  }

  try {
    const game = await pool.query('SELECT id FROM games WHERE id = $1', [game_id]);
    if (game.rowCount === 0) {
      return res.status(404).json({ message: 'Game not found' });
    }

    const result = await pool.query(
      'INSERT INTO scores (user_id, game_id, score) VALUES ($1, $2, $3) RETURNING id, game_id, score, achieved_at',
      [req.user.userId, game_id, score],
    );

    return res.status(201).json({ score: result.rows[0] });
  } catch (error) {
    console.error('submitScore error:', error.message);
    return res.status(500).json({ message: 'Unable to submit score' });
  }
}

export async function getLeaderboard(req, res) {
  const { game_id } = req.params;
  const requestedLimit = Number(req.query.limit ?? 10);
  const limit = Number.isNaN(requestedLimit)
    ? 10
    : Math.max(1, Math.min(50, Math.trunc(requestedLimit)));

  try {
    const result = await pool.query(
      `SELECT best.username, best.score, best.achieved_at
       FROM (
         SELECT DISTINCT ON (s.user_id)
           u.username, s.score, s.achieved_at
         FROM scores s
         JOIN users u ON u.id = s.user_id
         WHERE s.game_id = $1
         ORDER BY s.user_id, s.score DESC, s.achieved_at ASC
       ) AS best
       ORDER BY best.score DESC, best.achieved_at ASC
       LIMIT $2`,
      [game_id, limit],
    );

    const leaderboard = result.rows.map((row, index) => ({
      rank: index + 1,
      username: row.username,
      score: row.score,
      achieved_at: row.achieved_at,
    }));

    return res.status(200).json({ leaderboard });
  } catch (error) {
    console.error('getLeaderboard error:', error.message);
    return res.status(500).json({ message: 'Unable to fetch leaderboard' });
  }
}
