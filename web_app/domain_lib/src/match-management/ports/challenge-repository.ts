import type { Challenge } from "../aggregates/challenge.ts";
import type { ChallengeId } from "../../shared/ids/challenge-id.ts";

/**
 * Holds OPEN challenges only. 
 * Accepted / cancelled challenges leave the store
 */
export interface ChallengeRepository {
  add(challenge: Challenge): Promise<void>;

  /** Returns the challenge if it is still open, otherwise null. */
  findOpenById(id: ChallengeId): Promise<Challenge | null>;

  /** Newest first, for the lobby list. */
  listOpen(limit?: number): Promise<Challenge[]>;

  /**
   * Atomically removes the challenge from the open set. Returns false if
   * somebody else was faster. Only the caller that gets `true` may continue
   * (creating the Match) - this is the guard against double accepts.
   */
  close(id: ChallengeId): Promise<boolean>;
}