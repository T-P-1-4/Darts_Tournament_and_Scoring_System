CREATE TABLE IF NOT EXISTS challenges (
  challenge_id  TEXT PRIMARY KEY,
  challenger_id TEXT NOT NULL,
  game_mode     TEXT NOT NULL,
  created_at    INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_challenges_created ON challenges (created_at DESC);

CREATE UNIQUE INDEX IF NOT EXISTS uq_challenges_challenger ON challenges (challenger_id);