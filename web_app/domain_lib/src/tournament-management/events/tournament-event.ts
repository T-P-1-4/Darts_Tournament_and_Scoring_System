import type { MatchScheduled } from './match-scheduled.js';
import type { MatchForfeited } from './match-forfeited.js';
import type { TournamentFinished } from './tournament-finished.js';
import type { TournamentStarted } from './tournament-started.js';

export type TournamentEvent = TournamentStarted | MatchScheduled | TournamentFinished | MatchForfeited;