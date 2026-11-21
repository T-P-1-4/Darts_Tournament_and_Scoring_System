CREATE TABLE tournaments (
  id TEXT PRIMARY KEY,
  host TEXT NOT NULL,
  status TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  version INTEGER NOT NULL DEFAULT 0,
  data TEXT NOT NULL
);

CREATE INDEX idx_tournaments_host ON tournaments (host, created_at DESC);