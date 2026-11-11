import type { TournamentEvent } from '../events/tournament-event.js';

export interface TournamentEventPublisher {
  publish(events: TournamentEvent[]): Promise<void>;
}