import { BoardId } from '../../shared/ids/board-id.js';
import { ParticipantId } from '../../shared/ids/participant-id.js';
import type { BoardSnapshot } from '../contracts/tournament-snapshot.js';

// A board (device) of the tournament with the number shown to host and players
// A device first asks to join (not accepted), the host accepts it, only then matches are scheduled on it
export class TournamentBoard {
  private constructor(
    readonly boardId: BoardId,
    private _number: number,
    private _accepted: boolean,
    // loser of the last KO match on this board, stays here and referees the next match
    private _waitingReferee: ParticipantId | null,
  ) {}

  // Added by the host, usable right away
  static create(boardId: BoardId, number: number): TournamentBoard {
    return new TournamentBoard(boardId, TournamentBoard.ensureNumber(number), true, null);
  }

  // Device asked to join, waits for the host
  static request(boardId: BoardId, number: number): TournamentBoard {
    return new TournamentBoard(boardId, TournamentBoard.ensureNumber(number), false, null);
  }

  get number(): number {
    return this._number;
  }

  get accepted(): boolean {
    return this._accepted;
  }

  get waitingReferee(): ParticipantId | null {
    return this._waitingReferee;
  }

  keepReferee(participantId: ParticipantId): void {
    this._waitingReferee = participantId;
  }

  takeReferee(): void {
    this._waitingReferee = null;
  }

  accept(): void {
    if (this._accepted) throw new Error('Board is already accepted');
    this._accepted = true;
  }

  changeNumber(number: number): void {
    this._number = TournamentBoard.ensureNumber(number);
  }

  private static ensureNumber(number: number): number {
    if (!Number.isInteger(number) || number < 1) {
      throw new Error('Board number must be an integer >= 1');
    }
    return number;
  }

  static restore(s: BoardSnapshot): TournamentBoard {
    return new TournamentBoard(
      BoardId.create(s.boardId),
      s.number,
      s.accepted,
      s.waitingReferee ? ParticipantId.create(s.waitingReferee) : null,
    );
  }

  toSnapshot(): BoardSnapshot {
    return {
      boardId: this.boardId,
      number: this._number,
      accepted: this._accepted,
      waitingReferee: this._waitingReferee,
    };
  }
}