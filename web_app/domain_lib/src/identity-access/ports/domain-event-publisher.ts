import { PlayerDomainEvent } from "../aggregates/player.js";

/**
 * Port to the event infrastructure
 */
export interface DomainEventPublisher {
  publish(events: readonly PlayerDomainEvent[]): Promise<void>;
}