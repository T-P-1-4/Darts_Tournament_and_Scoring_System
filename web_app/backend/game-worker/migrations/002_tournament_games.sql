-- Games of a tournament: which tournament and which board (number for the display)
-- player_a_id / player_b_id are null for players without account (tournament guests)
ALTER TABLE games ADD COLUMN tournament_id TEXT;
ALTER TABLE games ADD COLUMN board_number INTEGER;

CREATE INDEX idx_games_tournament ON games (tournament_id, board_number);