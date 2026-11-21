import { ParticipantId } from '../../shared/ids/participant-id.js';
import { PlayerId } from '../../shared/ids/player-id.js';
import type { ParticipantSnapshot } from '../contracts/tournament-snapshot.js';
import { Standing } from '../value-objects/standing.js';

export class TournamentParticipant {
  private constructor(
    readonly participantId: ParticipantId,
    readonly playerName: string,
    readonly playerId: PlayerId | null,
    private _standing: Standing | null,
    // taken out of a running tournament, all open matches are lost
    private _withdrawn: boolean,
  ) {}

  static create(input: { playerName: string; playerId?: PlayerId }): TournamentParticipant {
    const playerName = input.playerName.trim();
    if (!playerName) throw new Error('playerName must not be empty');
    return new TournamentParticipant(ParticipantId.generate(), playerName, input.playerId ?? null, null, false);
  }

  get standing(): Standing | null {
    return this._standing;
  }

  get withdrawn(): boolean {
    return this._withdrawn;
  }

  withdraw(): void {
    this._withdrawn = true;
  }

  assignStanding(standing: Standing): void {
    this._standing = standing;
  }

  static restore(s: ParticipantSnapshot): TournamentParticipant {
    return new TournamentParticipant(
      ParticipantId.create(s.participantId),
      s.playerName,
      s.playerId ? PlayerId.create(s.playerId) : null,
      s.standing !== null ? Standing.create(s.standing) : null,
      s.withdrawn,
    );
  }

  toSnapshot(): ParticipantSnapshot {
    return {
      participantId: this.participantId,
      playerId: this.playerId,
      playerName: this.playerName,
      standing: this._standing?.value ?? null,
      withdrawn: this._withdrawn,
    };
  }
}