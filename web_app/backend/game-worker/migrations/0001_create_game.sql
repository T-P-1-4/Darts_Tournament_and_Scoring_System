CREATE TABLE IF NOT EXISTS games (
  match_id    TEXT PRIMARY KEY,
  status      TEXT NOT NULL,       
  player_a_id TEXT,
  player_b_id TEXT,
  data        TEXT NOT NULL,
  updated_at  INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_games_player_a ON games (player_a_id, updated_at DESC);

CREATE INDEX IF NOT EXISTS idx_games_player_b ON games (player_b_id, updated_at DESC);