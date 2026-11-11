import type { TournamentId } from '../../shared/ids/tournament-id.js';
import type { Tournament } from '../aggregates/tournament.js';

export interface TournamentRepository {
  findById(id: TournamentId): Promise<Tournament | null>;
  save(tournament: Tournament): Promise<void>;
}