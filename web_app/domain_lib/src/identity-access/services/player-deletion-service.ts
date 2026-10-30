import { PlayerId } from "../../shared/index.js";
import { PlayerRepository } from "../ports/player-repository.js";
import { DomainEventPublisher } from "../ports/domain-event-publisher.js";

export class PlayerNotFoundError extends Error {
  constructor() {
    super("Player not found.");
    this.name = "PlayerNotFoundError";
  }
}

export class NotAllowedError extends Error {
  constructor() {
    super("A player can only delete their own account.");
    this.name = "NotAllowedError";
  }
}

export class PlayerDeletionService {
  constructor(
    private readonly players: PlayerRepository,
    private readonly publisher: DomainEventPublisher
  ) {}

  // requestedBy comes from the verified session
  public async delete(playerId: PlayerId, requestedBy: PlayerId): Promise<void> {
    if (playerId !== requestedBy) {
      throw new NotAllowedError();
    }

    const player = await this.players.findById(playerId);
    if (!player) {
      throw new PlayerNotFoundError();
    }

    player.delete();
    await this.players.delete(playerId);
    await this.publisher.publish(player.pullDomainEvents());
  }
}