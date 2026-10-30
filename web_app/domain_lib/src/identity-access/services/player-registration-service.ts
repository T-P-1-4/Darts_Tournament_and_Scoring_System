import { PlayerId } from "../../shared/index.js";
import { Player } from "../aggregates/player.js";
import {
  PlayerRepository,
  UsernameAlreadyTakenError,
} from "../ports/player-repository.js";
import { PasswordHasher } from "../ports/password-hasher.js";
import { Password } from "../value-objects/password.js";
import { Username } from "../value-objects/username.js";

/**
 * Ensures that a username is unique in the system.
 */
export class PlayerRegistrationService {
  constructor(
    private readonly players: PlayerRepository,
    private readonly hasher: PasswordHasher
  ) {}

  public async register(input: {
    username: string;
    password: string;
  }): Promise<PlayerId> {
    const username = Username.create(input.username);
    Password.assertValidPlain(input.password);

    if (await this.players.existsByUsername(username)) {
      throw new UsernameAlreadyTakenError(username.value);
    }

    const hash = await this.hasher.hash(input.password);
    const player = Player.create({
      username,
      password: Password.fromHash(hash),
    });

    // The unique index in the repository safes against concurrent registrations
    await this.players.save(player);
    return player.playerId;
  }
}