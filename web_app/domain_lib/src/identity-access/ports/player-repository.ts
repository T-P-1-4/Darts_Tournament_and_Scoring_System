import { PlayerId } from "../../shared/index.js";
import { Player } from "../aggregates/player.js";
import { Username } from "../value-objects/username.js";

export class UsernameAlreadyTakenError extends Error {
  constructor(username: string) {
    super(`Username "${username}" is already taken.`);
    this.name = "UsernameAlreadyTakenError";
  }
}

export interface PlayerRepository {
  findById(playerId: PlayerId): Promise<Player | null>;
  /** Compares case-insensitive via Username.key. */
  findByUsername(username: Username): Promise<Player | null>;
  existsByUsername(username: Username): Promise<boolean>;
  /**
   * Has to throw ERROR on a violated unique constraint (lowercase username)
   */
  save(player: Player): Promise<void>;
  delete(playerId: PlayerId): Promise<void>;
}