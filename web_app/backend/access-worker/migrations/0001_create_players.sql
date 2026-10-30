CREATE TABLE IF NOT EXISTS players (
  player_id     TEXT PRIMARY KEY,
  username      TEXT NOT NULL,
  username_key  TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  roles         TEXT NOT NULL,
  created_at    TEXT NOT NULL
);