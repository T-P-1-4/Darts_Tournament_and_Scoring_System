import { MatchId } from '../../shared/ids/match-id.js';
import { ParticipantId } from '../../shared/ids/participant-id.js';
import { BoardId } from '../../shared/ids/board-id.js';
import { MatchConfig } from '../../shared/value-objects/match-config.js';
import { MatchResult } from '../../shared/value-objects/match-result.js';
import type { MatchSnapshot } from '../contracts/tournament-snapshot.js';
import { TournamentMatchStatus } from '../value-objects/tournament-match-status.js';

// The game itself and the actions within the leg leys in the match and scoring management
// States: OPEN -> NEXT (Board schedule) -> RUNNING -> CLOSED
export class TournamentMatch {
  private constructor(
    readonly matchId: MatchId,
    readonly participantA: ParticipantId,
    readonly participantB: ParticipantId,
    readonly config: MatchConfig,
    private _status: TournamentMatchStatus,
    private _boardId: BoardId | null,
    private _result: MatchResult | null,
    private _referee: ParticipantId | null,
  ) {}

  static create(participantA: ParticipantId, participantB: ParticipantId, config: MatchConfig): TournamentMatch {
    if (participantA === participantB) {
      throw new Error('A participant cannot play against itself');
    }
    return new TournamentMatch(
      MatchId.generate(),
      participantA,
      participantB,
      config,
      TournamentMatchStatus.OPEN,
      null,
      null,
      null,
    );
  }

  get status(): TournamentMatchStatus {
    return this._status;
  }

  get boardId(): BoardId | null {
    return this._boardId;
  }

  get result(): MatchResult | null {
    return this._result;
  }

  get referee(): ParticipantId | null {
    return this._referee;
  }

  plays(participantId: ParticipantId): boolean {
    return this.participantA === participantId || this.participantB === participantId;
  }

  // Match Schedule get game an board to play on
  assignBoard(boardId: BoardId): void {
    if (this._status !== TournamentMatchStatus.OPEN) {
      throw new Error('Only open matches can be scheduled');
    }
    this._boardId = boardId;
    this._status = TournamentMatchStatus.NEXT;
  }

  // The board is gone, the match keeps its status and waits for a new board
  releaseBoard(): void {
    if (this._status !== TournamentMatchStatus.NEXT && this._status !== TournamentMatchStatus.RUNNING) {
      throw new Error('Only scheduled or running matches have a board');
    }
    this._boardId = null;
  }

  // A match without board gets a new one
  moveToBoard(boardId: BoardId): void {
    if (this._status !== TournamentMatchStatus.NEXT && this._status !== TournamentMatchStatus.RUNNING) {
      throw new Error('Only scheduled or running matches can be moved');
    }
    this._boardId = boardId;
  }

  start(): void {
    if (this._status !== TournamentMatchStatus.NEXT) {
      throw new Error('Only scheduled matches can be started');
    }
    this._status = TournamentMatchStatus.RUNNING;
  }

  assignReferee(referee: ParticipantId): void {
    if (this._status === TournamentMatchStatus.CLOSED) throw new Error('Match is closed');
    if (this.plays(referee)) {
      throw new Error('Referee must not play in this match');
    }
    this._referee = referee;
  }

  setResult(result: MatchResult): void {
    if (this._result !== null || this._status === TournamentMatchStatus.CLOSED) {
      throw new Error('Match result can only be set once');
    }
    if (this._status === TournamentMatchStatus.OPEN) {
      throw new Error('Match has not been scheduled yet');
    }
    if (!this.plays(result.winner)) {
      throw new Error('Winner must be one of the match participants');
    }
    this._result = result;
    this._status = TournamentMatchStatus.CLOSED;
  }

  static restore(s: MatchSnapshot): TournamentMatch {
    return new TournamentMatch(
      MatchId.create(s.matchId),
      ParticipantId.create(s.participantA),
      ParticipantId.create(s.participantB),
      MatchConfig.create({ gameMode: s.gameMode }),
      s.status,
      s.boardId ? BoardId.create(s.boardId) : null,
      s.result
        ? MatchResult.create({ winner: ParticipantId.create(s.result.winner), result: s.result.result })
        : null,
      s.referee ? ParticipantId.create(s.referee) : null,
    );
  }

  // Lost without playing (participant withdrawn) 
  forfeit(result: MatchResult): void {
    if (this._status === TournamentMatchStatus.CLOSED) {
      throw new Error('Match result can only be set once');
    }
    if (!this.plays(result.winner)) {
      throw new Error('Winner must be one of the match participants');
    }
    this._result = result;
    this._status = TournamentMatchStatus.CLOSED;
  }

  // The host sets or corrects the result in every status, the game in the match management is not touched
  overrideResult(result: MatchResult): void {
    if (!this.plays(result.winner)) {
      throw new Error('Winner must be one of the match participants');
    }
    this._result = result;
    this._status = TournamentMatchStatus.CLOSED;
  }

  toSnapshot(): MatchSnapshot {
    return {
      matchId: this.matchId,
      participantA: this.participantA,
      participantB: this.participantB,
      gameMode: this.config.gameMode,
      status: this._status,
      boardId: this._boardId,
      result: this._result ? { winner: this._result.winner, result: this._result.result } : null,
      referee: this._referee,
    };
  }
}