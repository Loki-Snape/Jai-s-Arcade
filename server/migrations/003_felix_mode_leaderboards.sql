-- one-time migration: removes legacy Felix scores that have no mode information
INSERT INTO games (id, title, description, thumbnail_url)
SELECT 'game1-felix-fix', title, description, thumbnail_url
FROM games
WHERE id = 'game1-felix'
ON CONFLICT (id) DO NOTHING;

INSERT INTO games (id, title, description, thumbnail_url)
SELECT 'game1-felix-wreck', title, description, thumbnail_url
FROM games
WHERE id = 'game1-felix'
ON CONFLICT (id) DO NOTHING;

DELETE FROM scores WHERE game_id = 'game1-felix';
DELETE FROM games WHERE id = 'game1-felix';

CREATE INDEX IF NOT EXISTS idx_scores_game_id_score_achieved_at
  ON scores (game_id, score DESC, achieved_at ASC);
