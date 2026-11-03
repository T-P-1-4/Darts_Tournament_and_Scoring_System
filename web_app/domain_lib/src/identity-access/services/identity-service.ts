import { PlayerRepository } from "../ports/player-repository.js";
import { PasswordHasher } from "../ports/password-hasher.js";
import { Session, SessionTokenService } from "../ports/session-token-service.js";
import { Username } from "../value-objects/username.js";
import { Role } from "../value-objects/role.js";

export class InvalidCredentialsError extends Error {
  constructor() {
    super("Invalid username or password.");
    this.name = "InvalidCredentialsError";
  }
}

/**
 * Login and session checks. authenticate()/getRoles()/hasAnyRole() are what
 * other pages and sub-domain APIs call to find out whether a user is logged in.
 */
export class IdentityService {
  private dummyHash: Promise<string> | null = null;

  constructor(
    private readonly players: PlayerRepository,
    private readonly hasher: PasswordHasher,
    private readonly tokens: SessionTokenService
  ) { }

  /** Returns a signed token to be stored in an HttpOnly cookie. */
  public async login(usernameRaw: string, plain: string): Promise<string> {
    let username: Username;
    try {
      username = Username.create(usernameRaw);
    } catch {
      await this.burnTime(plain);
      throw new InvalidCredentialsError();
    }

    const player = await this.players.findByUsername(username);
    if (!player) {
      await this.burnTime(plain);
      throw new InvalidCredentialsError();
    }

    if (!(await player.verifyPassword(plain, this.hasher))) {
      throw new InvalidCredentialsError();
    }

    return this.tokens.issue({
      playerId: player.playerId,
      roles: [...player.getRoles()],
    });
  }

  // null = not logged in (missing, invalid, tampered, expired token or deleted account)
  public async authenticate(
    token: string | null | undefined
  ): Promise<Session | null> {
    if (!token) return null;
    const session = await this.tokens.verify(token);
    if (!session) return null;

    const player = await this.players.findById(session.playerId);
    if (!player) return null;
    
    return {
      playerId: session.playerId,
      roles: [...player.getRoles()],
      expiresAt: session.expiresAt,
    };
  }

  public async getRoles(
    token: string | null | undefined
  ): Promise<readonly Role[] | null> {
    const session = await this.authenticate(token);
    return session ? session.roles : null;
  }

  public async hasAnyRole(
    token: string | null | undefined,
    allowed: readonly Role[]
  ): Promise<boolean> {
    const roles = await this.getRoles(token);
    return roles !== null && roles.some((role) => allowed.includes(role));
  }

  // Unknown users cost the same time as known ones 
  private async burnTime(plain: string): Promise<void> {
    this.dummyHash ??= this.hasher.hash("dummy-password-for-timing");
    await this.hasher.verify(plain, await this.dummyHash);
  }
}