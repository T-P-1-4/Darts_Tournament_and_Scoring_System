import { PlayerId } from "../../shared/index.js";
import { Username } from "../value-objects/username.js";
import { Password } from "../value-objects/password.js";
import { Role } from "../value-objects/role.js";
import { PlayerDeleted } from "../events/player-deleted.js";
import { PasswordHasher } from "../ports/password-hasher.js";

export type PlayerDomainEvent = PlayerDeleted;

/**
 * represents a registered player account
 */
export class Player {
  public readonly playerId: PlayerId;

  private readonly username: Username;
  private password: Password;
  private readonly roles: Set<Role>;
  private deleted = false;
  private readonly events: PlayerDomainEvent[] = [];

  private constructor(
    playerId: PlayerId,
    username: Username,
    password: Password,
    roles: Set<Role>
  ) {
    this.playerId = playerId;
    this.username = username;
    this.password = password;
    this.roles = roles;
  }

  /** Creates a new player. Every player starts with the role PLAYER. */
  public static create(params: {
    username: Username;
    password: Password;
  }): Player {
    return new Player(
      PlayerId.generate(),
      params.username,
      params.password,
      new Set<Role>([Role.PLAYER])
    );
  }

  /** Rebuilds a player from persistence. No validation of new state, no events. */
  public static reconstitute(params: {
    playerId: PlayerId;
    username: Username;
    password: Password;
    roles: Iterable<Role>;
  }): Player {
    const roles = new Set<Role>(params.roles);
    if (roles.size < 1) {
      throw new Error("A player needs at least one role.");
    }
    return new Player(params.playerId, params.username, params.password, roles);
  }

  public getUsername(): Username {
    return this.username;
  }

  public getPassword(): Password {
    return this.password;
  }

  public getRoles(): ReadonlySet<Role> {
    return this.roles;
  }

  public hasRole(role: Role): boolean {
    return this.roles.has(role);
  }

  public grantRole(role: Role): void {
    this.assertNotDeleted();
    this.roles.add(role);
  }

  public revokeRole(role: Role): void {
    this.assertNotDeleted();
    if (role === Role.PLAYER) {
      throw new Error("The role PLAYER cannot be revoked.");
    }
    this.roles.delete(role);
  }

  public async verifyPassword(
    plain: string,
    hasher: PasswordHasher
  ): Promise<boolean> {
    this.assertNotDeleted();
    return hasher.verify(plain, this.password.value);
  }

  public changePassword(newPassword: Password): void {
    this.assertNotDeleted();
    this.password = newPassword;
  }

  /** Marks the account as deleted and records PlayerDeleted. */
  public delete(): void {
    this.assertNotDeleted();
    this.deleted = true;
    this.events.push(new PlayerDeleted(this.playerId));
  }

  public pullDomainEvents(): PlayerDomainEvent[] {
    return this.events.splice(0, this.events.length);
  }

  private assertNotDeleted(): void {
    if (this.deleted) {
      throw new Error("Player is already deleted.");
    }
  }
}