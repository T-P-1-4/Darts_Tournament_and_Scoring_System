import type { ParticipantId } from "../../shared/ids/participant-id.ts";
import type { PlayerId } from "../../shared/ids/player-id.ts";

/**
 * represents a participant of a match
 *
 * A Participant can belong to a player Acount this will be referenced with the playerId
 */
export class Participant {
  private constructor(
    public readonly participantId: ParticipantId,
    public readonly playerId: PlayerId | null,
    public readonly displayName: string
  ) {}

  /**
   * create a participant.
   */
  static create(params: {
    participantId: ParticipantId;
    playerId?: PlayerId | null;
    displayName: string;
  }): Participant {
    const displayName = params.displayName.trim();

    if (displayName.length === 0) {
      throw new Error(
        "The display name of an participant cant be empty"
      );
    }

    return new Participant(
      params.participantId,
      params.playerId ?? null,
      displayName
    );
  }

  get isRegisteredPlayer(): boolean {
    return this.playerId !== null;
  }

  equals(other: Participant): boolean {
    return this.participantId === other.participantId;
  }
}