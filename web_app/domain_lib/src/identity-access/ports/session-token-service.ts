import { PlayerId } from "../../shared/index.js";
import { Role } from "../value-objects/role.js";

export interface Session {
  playerId: PlayerId;
  roles: readonly Role[];
  expiresAt: Date;
}

export interface SessionTokenService {
  issue(claims: { playerId: PlayerId; roles: readonly Role[] }): Promise<string>;
  // Returns null for invalid, tampered or expired tokens
  verify(token: string): Promise<Session | null>;
}