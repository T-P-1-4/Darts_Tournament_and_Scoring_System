import { BoardId } from '../../shared/ids/board-id.js';
import type { MatchId } from '../../shared/ids/match-id.js';
import type { ParticipantId } from '../../shared/ids/participant-id.js';
import { PlayerId } from '../../shared/ids/player-id.js';
import { TournamentId } from '../../shared/ids/tournament-id.js';
import { MatchResult } from '../../shared/value-objects/match-result.js';
import type { ParticipantRef } from '../contracts/participant-ref.js';
import type {
  TournamentAddressSnapshot,
  TournamentSnapshot,
} from '../contracts/tournament-snapshot.js';
import { Group, type GroupTableEntry } from '../entities/group.js';
import type { TournamentMatch } from '../entities/tournament-match.js';
import { TournamentParticipant } from '../entities/tournament-participant.js';
import { Round } from '../entities/round.js';
import type { MatchScheduled } from '../events/match-scheduled.js';
import type { TournamentEvent } from '../events/tournament-event.js';
import { TournamentMatchStatus } from '../value-objects/tournament-match-status.js';
import { Standing } from '../value-objects/standing.js';
import { TournamentAddress } from '../value-objects/tournament-address.js';
import { TournamentFormat } from '../value-objects/tournament-format.js';
import { TournamentSettings } from '../value-objects/tournament-settings.js';
import { TournamentStatus } from '../value-objects/tournament-status.js';
import { TournamentBoard } from '../entities/board.js';

export interface CreateTournamentInput {
  tournamentId?: TournamentId; // the frontend creates the id, otherwise it is generated
  host: PlayerId;
  name: string;
  address?: TournamentAddressSnapshot;
  scheduledStart?: Date; // just for planning purpose, host starts tournament manually
  settings?: TournamentSettings;
  maxParticipants?: number; // 0 = no limit
}

export class Tournament {
  private events: TournamentEvent[] = [];

  private constructor(
    readonly tournamentId: TournamentId,
    readonly host: PlayerId,
    private _name: string,
    private _address: TournamentAddress | null,
    private _scheduledStart: Date | null, // optional, only for planning
    private _status: TournamentStatus,
    private _settings: TournamentSettings,
    private _maxParticipants: number, // 0 = no limit
    private readonly _boards: TournamentBoard[],
    private readonly _participants: TournamentParticipant[],
    private readonly _rounds: Round[],
    private readonly _groups: Group[],
  ) { }

  static create(input: CreateTournamentInput): Tournament {
    const name = input.name.trim();
    if (name.length < 1 || name.length > 100) {
      throw new Error('Tournament name must be 1-100 characters');
    }
    return new Tournament(
      input.tournamentId ?? TournamentId.generate(),
      input.host,
      name,
      input.address ? TournamentAddress.create(input.address) : null,
      input.scheduledStart ?? null,
      TournamentStatus.REGISTRATION,
      input.settings ?? TournamentSettings.default(),
      ensureMaxParticipants(input.maxParticipants ?? 0),
      [],
      [],
      [],
      [],
    );
  }

  // Getter 

  get status(): TournamentStatus {
    return this._status;
  }

  get settings(): TournamentSettings {
    return this._settings;
  }

  get name(): string {
    return this._name;
  }

  get address(): TournamentAddress | null {
    return this._address;
  }

  get scheduledStart(): Date | null {
    return this._scheduledStart;
  }

  get maxParticipants(): number {
    return this._maxParticipants;
  }

  get boards(): readonly TournamentBoard[] {
    return this._boards;
  }

  get participants(): readonly TournamentParticipant[] {
    return this._participants;
  }

  get groups(): readonly Group[] {
    return this._groups;
  }

  get rounds(): readonly Round[] {
    return this._rounds;
  }

  //  Host Functions (Register) 

  // Registration: everything can be changed. While running only the KO settings can be changed,
  // and only between the end of the group stage and the first KO draw
  updateSettings(actor: PlayerId, settings: TournamentSettings): void {
    this.assertHost(actor);
    this.assertStatus(TournamentStatus.REGISTRATION, TournamentStatus.RUNNING);
    if (this._status === TournamentStatus.RUNNING) {
      if (!this.isKnockoutPending()) {
        throw new Error('Settings can only be changed before the knockout stage is drawn');
      }
      const current = this._settings;
      const groupStageUnchanged =
        settings.format === current.format &&
        settings.groupSize === current.groupSize &&
        settings.groupReturnRound === current.groupReturnRound &&
        settings.useReferee === current.useReferee &&
        settings.groupMatchConfig.equals(current.groupMatchConfig);
      if (!groupStageUnchanged) {
        throw new Error('Only the knockout settings can be changed now');
      }
    }
    this._settings = settings;
  }

  // Name, address, start date can be changed until the tournament is finished
  updateDetails(
    actor: PlayerId,
    details: {
      name?: string;
      address?: TournamentAddressSnapshot | null;
      scheduledStart?: Date | null;
      maxParticipants?: number;
    },
  ): void {
    this.assertHost(actor);
    this.assertStatus(TournamentStatus.REGISTRATION, TournamentStatus.RUNNING);
    // everything is checked before anything changes
    const name = details.name === undefined ? this._name : cleanName(details.name);
    const address =
      details.address === undefined
        ? this._address
        : details.address === null
          ? null
          : TournamentAddress.create(details.address);
    const maxParticipants = ensureMaxParticipants(details.maxParticipants ?? this._maxParticipants);

    this._name = name;
    this._address = address;
    if (details.scheduledStart !== undefined) this._scheduledStart = details.scheduledStart;
    this._maxParticipants = maxParticipants;
  }

  // Everyone can join a tournament while the registration is open (not even registered players)
  // After the start only the host can add a participant, and only while the group stage is running:
  // the participant joins the smallest group and plays against all of its members
  addParticipant(actor: PlayerId, participant: TournamentParticipant): void {
    this.assertStatus(TournamentStatus.REGISTRATION, TournamentStatus.RUNNING);
    const playerId = participant.playerId;
    if (playerId !== null && this._participants.some((p) => p.playerId === playerId)) {
      throw new Error('Player already participates');
    }

    this.assertCapacity();

    if (this._status === TournamentStatus.REGISTRATION) {
      this._participants.push(participant);
      return;
    }

    this.assertHost(actor);
    const stageRunning = this._groups.length > 0 && !this._groups.every((g) => g.isFinished());
    if (!stageRunning) {
      throw new Error('Participants can only be added while the group stage is running');
    }
    // better inpus based on snallest active members
    const active = (g: Group) =>
      g.participantIds.filter((id) => !this._participants.find((p) => p.participantId === id)?.withdrawn).length;

    const smallest = [...this._groups].sort((a, b) => active(a) - active(b))[0] as Group;
    smallest.addParticipant(
      participant.participantId,
      this._settings.groupMatchConfig,
      this._settings.groupReturnRound,
    );
    this._participants.push(participant);

    // matches of the new participant against already withdrawn members are lost
    this.forfeitWithdrawn();
    this.scheduleMatches();
  }

  removeParticipant(actor: PlayerId, participantId: ParticipantId): void {
    this.assertStatus(TournamentStatus.REGISTRATION, TournamentStatus.RUNNING);
    const index = this._participants.findIndex((p) => p.participantId === participantId);
    const participant = this._participants[index];
    if (!participant) throw new Error('Participant not found');

    if (this._status === TournamentStatus.REGISTRATION) {
      if (this.host !== actor && participant.playerId !== actor) {
        throw new Error('Only the host or the player itself may remove a participant');
      }
      this._participants.splice(index, 1);
      return;
    }

    // Running: only the host, the participant stays in the tables but every open match is lost
    this.assertHost(actor);
    if (participant.withdrawn) throw new Error('Participant is already withdrawn');
    participant.withdraw();
    this.forfeitWithdrawn();
    this.drawNextKnockoutRound();
    this.scheduleMatches();
  }

  // Boards / Devices at location

  // While adding a bord within an running tournement the next match will be scheduled on this new board
  addBoard(actor: PlayerId, boardId: BoardId, number: number): void { // TODO maybee add an boardnumber which can be updated 
    // in my vision later in the web interface an device like a teblet gos to the public webpage of the tournament and clicks on add this device as board to tournament
    // after that the tournament host sees in settings that a ceritain board with a typed in number will join the tournament. after acceptance throeug the hoste the board will ge usesd and game will get scheduled on it
    this.assertHost(actor);
    this.assertStatus(TournamentStatus.REGISTRATION, TournamentStatus.RUNNING);
    this.assertBoardFree(boardId, number);
    this._boards.push(TournamentBoard.create(boardId, number));
    if (this._status === TournamentStatus.RUNNING) this.scheduleMatches();
  }

  // A device (e.g. tablet) asks to join as a board with a typed in number, the host has to accept it
  requestBoard(boardId: BoardId, number: number): void {
    this.assertStatus(TournamentStatus.REGISTRATION, TournamentStatus.RUNNING);
    this.assertBoardFree(boardId, number);
    this._boards.push(TournamentBoard.request(boardId, number));
  }

  // Only accepted boards get matches
  acceptBoard(actor: PlayerId, boardId: BoardId): void {
    this.assertHost(actor);
    this.assertStatus(TournamentStatus.REGISTRATION, TournamentStatus.RUNNING);
    this.requireBoard(boardId).accept();
    if (this._status === TournamentStatus.RUNNING) this.scheduleMatches();
  }

  changeBoardNumber(actor: PlayerId, boardId: BoardId, number: number): void {
    this.assertHost(actor);
    this.assertStatus(TournamentStatus.REGISTRATION, TournamentStatus.RUNNING);
    const board = this.requireBoard(boardId);
    if (this._boards.some((b) => b !== board && b.number === number)) {
      throw new Error('Board number already in use');
    }
    board.changeNumber(number);
  }

  // Also declines a board request
  removeBoard(actor: PlayerId, boardId: BoardId): void {
    this.assertHost(actor);
    const board = this.requireBoard(boardId);
    for (const m of this.allMatches()) {
      const active = m.status === TournamentMatchStatus.NEXT || m.status === TournamentMatchStatus.RUNNING;
      if (m.boardId === boardId && active) m.releaseBoard();
    }
    this._boards.splice(this._boards.indexOf(board), 1);
    if (this._status === TournamentStatus.RUNNING) this.scheduleMatches();
  }



  // The host sets or corrects the winner. Only the tournament is changed,
  // the game in the match management stays untouched
  setMatchWinner(actor: PlayerId, matchId: MatchId, winner: ParticipantId): void {
    this.assertStatus(TournamentStatus.RUNNING);
    this.assertHost(actor);
    const match = this.requireMatch(matchId);
    if (!match.plays(winner)) throw new Error('Winner must be one of the two participants');
    if (this._participants.some((p) => p.withdrawn && match.plays(p.participantId))) {
      throw new Error('Matches of withdrawn participants cannot be changed');
    }
    this.assertResultChangeAllowed(match);

    const wasClosed = match.status === TournamentMatchStatus.CLOSED;
    if (wasClosed && match.result?.winner === winner) return;

    match.overrideResult(MatchResult.create({ winner, result: forfeitScore(match, winner) }));
    if (!wasClosed) this.keepLoserAtBoard(match);
    this.drawNextKnockoutRound(); // last match of a KO round: draw the next one
    this.scheduleMatches(); // the board and the players of the match are free again
  }

  // Group results are locked as soon as the KO stage is drawn,
  // KO results as soon as the next round is drawn (the pairings depend on them)
  private assertResultChangeAllowed(match: TournamentMatch): void {
    if (this._groups.some((g) => g.findMatch(match.matchId))) {
      if (this._rounds.length > 0) {
        throw new Error('Group results cannot be changed after the knockout stage is drawn');
      }
      return;
    }
    const last = this._rounds[this._rounds.length - 1];
    if (!last?.findMatch(match.matchId)) {
      throw new Error('Results of earlier rounds cannot be changed');
    }
  }

  // Tournament lifecycle

  // Starts manually with the currently registered participants
  // GROUP / GROUP_KNOCKOUT: draws the group stage, KNOCKOUT: draws the first KO round
  startTournament(actor: PlayerId): void {
    this.assertHost(actor);
    this.assertStatus(TournamentStatus.REGISTRATION);
    if (this._participants.length < 2) {
      throw new Error('At least two participants are required');
    }

    const ids = this._participants.map((p) => p.participantId);
    if (this._settings.format === TournamentFormat.KNOCKOUT) {
      this._rounds.push(Round.drawFromParticipants(1, ids, this._settings.koMatchConfig));
    } else {
      this._groups.push(
        ...Group.draw(
          ids,
          this._settings.groupSize,
          this._settings.groupMatchConfig,
          this._settings.groupReturnRound,
        ),
      );
    }
    this._status = TournamentStatus.RUNNING;

    this.record({
      type: 'TournamentStarted',
      occurredAt: now(),
      tournamentId: this.tournamentId,
      hostId: this.host,
      name: this.name,
      participants: this._participants.map((p) => this.refOf(p.participantId)),
    });
    this.scheduleMatches();
  }

  // The first KO draw after the group stage is started by the host (after checking the tables and settings
  // Every following round is drawn automatically, see setMatchResult.
  startKnockoutStage(actor: PlayerId): void {
    this.assertHost(actor);
    this.assertStatus(TournamentStatus.RUNNING);
    if (!this.isKnockoutPending()) {
      throw new Error('The knockout stage cannot be started now');
    }

    const advancing = Math.min(this._settings.advancingCount, this._participants.length);
    this._rounds.push(
      Round.drawFromGroups(1, this._groups, advancing, this._settings.koMatchConfig, this.names()),
    );
    this.forfeitWithdrawn();
    this.drawNextKnockoutRound();
    this.scheduleMatches();
  }

  // after start form match-managenment 
  markMatchRunning(matchId: MatchId): void {
    this.assertStatus(TournamentStatus.RUNNING);
    const match = this.requireMatch(matchId);
    if (match.status !== TournamentMatchStatus.NEXT) return; // closed by the host/forfeited
    match.start();
  }

  // result comes from MatchFinished from match-management, bord is free after that
  setMatchResult(matchId: MatchId, result: MatchResult): void {
    this.assertStatus(TournamentStatus.RUNNING);
    const match = this.requireMatch(matchId);
    if (match.status === TournamentMatchStatus.CLOSED) return; // the host already set the result
    match.setResult(result);
    this.keepLoserAtBoard(match);
    this.drawNextKnockoutRound();
    this.scheduleMatches();
  }

  // assignes a referee to call a gameon a certain board
  assignReferee(actor: PlayerId, matchId: MatchId, referee: ParticipantId): void {
    this.assertHost(actor);
    this.assertStatus(TournamentStatus.RUNNING);
    if (!this._settings.useReferee) throw new Error('This tournament does not use referees');
    if (!this._participants.some((p) => p.participantId === referee)) {
      throw new Error('Referee must be a participant of the tournament');
    }
    this.requireMatch(matchId).assignReferee(referee);
  }

  // Ends the tournament (host) and sets the standings: KO places first, then the group tables
  endTournament(actor: PlayerId): void {
    this.assertHost(actor);
    this.assertStatus(TournamentStatus.RUNNING);
    if (!this.allMatches().every((m) => m.status === TournamentMatchStatus.CLOSED)) {
      throw new Error('All matches must be finished');
    }
    if (this._settings.format !== TournamentFormat.GROUP && !this.isKnockoutFinished()) {
      throw new Error('The knockout stage is not finished');
    }

    const places = this.computeStandings();
    for (const p of this._participants) {
      const place = places.get(p.participantId);
      if (place === undefined) throw new Error('Participant without standing');
      p.assignStanding(Standing.create(place));
    }

    this._status = TournamentStatus.CLOSED;
    this.record({
      type: 'TournamentFinished',
      occurredAt: now(),
      tournamentId: this.tournamentId,
      standings: [...this._participants]
        .map((p) => ({ participantId: p.participantId, standing: p.standing?.value ?? 0 }))
        .sort((a, b) => a.standing - b.standing),
    });
  }

  cancelTournament(actor: PlayerId): void {
    this.assertHost(actor);
    if (this._status === TournamentStatus.CLOSED || this._status === TournamentStatus.CANCELLED) {
      throw new Error(`Tournament is already ${this._status}`);
    }
    this._status = TournamentStatus.CANCELLED;
  }

  // Events 

  pullDomainEvents(): TournamentEvent[] {
    const pulled = this.events;
    this.events = [];
    return pulled;
  }

  // snapshot for persistence in backend

  static restore(s: TournamentSnapshot): Tournament {
    return new Tournament(
      TournamentId.create(s.tournamentId),
      PlayerId.create(s.host),
      s.name,
      s.address ? TournamentAddress.create(s.address) : null,
      s.scheduledStart ? new Date(s.scheduledStart) : null,
      s.status,
      TournamentSettings.restore(s.settings),
      s.maxParticipants,
      s.boards.map((b) => TournamentBoard.restore(b)),
      s.participants.map((p) => TournamentParticipant.restore(p)),
      s.rounds.map((r) => Round.restore(r)),
      s.groups.map((g) => Group.restore(g)),
    );
  }

  toSnapshot(): TournamentSnapshot {
    return {
      tournamentId: this.tournamentId,
      host: this.host,
      name: this.name,
      status: this._status,
      address: this.address?.toSnapshot() ?? null,
      scheduledStart: this.scheduledStart?.toISOString() ?? null,
      settings: this._settings.toSnapshot(),
      maxParticipants: this._maxParticipants,
      boards: this._boards.map((b) => b.toSnapshot()),
      participants: this._participants.map((p) => p.toSnapshot()),
      rounds: this._rounds.map((r) => r.toSnapshot()),
      groups: this._groups.map((g) => g.toSnapshot()),
    };
  }

  // ---------- Knockout stage ----------

  // Group stage is over, KO stage is part of the format but not drawn yet
  private isKnockoutPending(): boolean {
    return (
      this._settings.format === TournamentFormat.GROUP_KNOCKOUT &&
      this._groups.length > 0 &&
      this._groups.every((g) => g.isFinished()) &&
      this._rounds.length === 0
    );
  }

  // The final is finished: only one player advances from the last round
  private isKnockoutFinished(): boolean {
    const last = this._rounds[this._rounds.length - 1];
    return !!last && last.isFinished() && last.byes.length + last.matches.length === 1;
  }

  // Next KO round is drawn automatically as soon as every match of the last round is finished
  private drawNextKnockoutRound(): void {
    for (;;) {
      const last = this._rounds[this._rounds.length - 1];
      if (!last || !last.isFinished() || this.isKnockoutFinished()) return;
      this._rounds.push(Round.drawNextRound(last, this._settings.koMatchConfig));
      this.forfeitWithdrawn();
    }
  }

  // KO stage: winner 1st, everybody eliminated in the same round shares a place
  // (final 2nd, semifinal 3rd, quarterfinal 5th, ...). Players without KO place follow
  // in the order of the group tables: all group winners, then all runners-up and so on.
  private computeStandings(): Map<ParticipantId, number> {
    const places = new Map<ParticipantId, number>();

    const roundCount = this._rounds.length;
    const winner = this._rounds[roundCount - 1]?.matches[0]?.result?.winner;
    if (winner) places.set(winner, 1);
    this._rounds.forEach((round, index) => {
      const place = 2 ** (roundCount - 1 - index) + 1;
      for (const match of round.matches) {
        const loser = match.result?.winner === match.participantA ? match.participantB : match.participantA;
        places.set(loser, place);
      }
    });

    const tables = this._groups.map((g) => g.table(this.names()));
    let next = places.size + 1;
    const longest = Math.max(0, ...tables.map((t) => t.length));
    for (let place = 0; place < longest; place++) {
      tables
        .map((table) => table[place])
        .filter((e): e is GroupTableEntry => e !== undefined && !places.has(e.participantId))
        .sort(Round.compareAcrossGroups)
        .forEach((e) => places.set(e.participantId, next++));
    }
    return places;
  }

  // Match Schedule

  // schedule matches in order to free boards, players which play do not get called up twice
  private scheduleMatches(): void {
    const matches = this.allMatches();
    const busyBoards = new Set<string>();
    const busyParticipants = new Set<string>();
    for (const m of matches) {
      if (m.status === TournamentMatchStatus.NEXT || m.status === TournamentMatchStatus.RUNNING) {
        if (m.boardId) busyBoards.add(m.boardId);
        busyParticipants.add(m.participantA);
        busyParticipants.add(m.participantB);
        if (m.referee) busyParticipants.add(m.referee);
      }
    }

    for (const board of this._boards) {
      if (!board.accepted || busyBoards.has(board.boardId)) continue;

      // a match whose board was removed comes first, status and referee stay
      const interrupted = matches.find(
        (m) => (m.status === TournamentMatchStatus.NEXT || m.status === TournamentMatchStatus.RUNNING) && !m.boardId,
      );
      if (interrupted) {
        interrupted.moveToBoard(board.boardId);
        this.record(this.scheduledEvent(interrupted, board));
        continue;
      }

      // recomputed per board, so a match assigned to the previous board already counts as started
      const candidates = this.schedulingOrder();

      for (const next of candidates) {
        if (
          next.status !== TournamentMatchStatus.OPEN ||
          busyParticipants.has(next.participantA) ||
          busyParticipants.has(next.participantB)
        ) {
          continue;
        }
        const { found, referee } = this.findReferee(next, board, busyParticipants);
        if (!found) continue; // a referee is possible, but nobody is free right now

        next.assignBoard(board.boardId);
        busyParticipants.add(next.participantA);
        busyParticipants.add(next.participantB);
        if (referee) {
          next.assignReferee(referee);
          busyParticipants.add(referee);
          if (board.waitingReferee === referee) board.takeReferee();
        }
        this.record(this.scheduledEvent(next, board));
        break;
      }
    }
  }

  // Order in which matches are offered to free boards:
  // the group with the smallest share of started matches comes first, so all groups finish at about the same time
  private schedulingOrder(): TournamentMatch[] {
    const groupMatches = this.groups
      .map((g) => ({
        groupNumber: g.groupNumber,
        startedRatio:
          g.matches.filter((m) => m.status !== TournamentMatchStatus.OPEN).length / Math.max(1, g.matches.length),
        matches: g.matches,
      }))
      .sort((x, y) => x.startedRatio - y.startedRatio || x.groupNumber - y.groupNumber)
      .flatMap((g) => g.matches);

    return [...groupMatches, ...this.rounds.flatMap((r) => r.matches)];
  }

  private scheduledEvent(match: TournamentMatch, board: TournamentBoard): MatchScheduled {
    return {
      type: 'MatchScheduled',
      occurredAt: now(),
      tournamentId: this.tournamentId,
      matchId: match.matchId,
      boardId: board.boardId,
      boardNumber: board.number,
      participantA: this.refOf(match.participantA),
      participantB: this.refOf(match.participantB),
      referee: match.referee ? this.refOf(match.referee) : null,
      gameMode: match.config.gameMode,
    };
  }

  // Scheduled matches whose game is not started yet, to send them to the match management again
  pendingMatchEvents(): MatchScheduled[] {
    const events: MatchScheduled[] = [];
    for (const match of this.allMatches()) {
      const board = this._boards.find((b) => b.boardId === match.boardId);
      if ((match.status === TournamentMatchStatus.NEXT || match.status === TournamentMatchStatus.RUNNING) && board) {
        events.push(this.scheduledEvent(match, board));
      }
    }
    return events;
  }

  // Every open match of a withdrawn participant is lost (the opponent wins)
  // A game that was already created in the match management is cancelled by MatchForfeited
  private forfeitWithdrawn(): void {
    const out = new Set(this._participants.filter((p) => p.withdrawn).map((p) => p.participantId));
    if (out.size === 0) return;
    for (const match of this.allMatches()) {

      const aOut = out.has(match.participantA);
      const bOut = out.has(match.participantB);
      if (!aOut && !bOut) continue;

      const winner = aOut && !bOut ? match.participantB : match.participantA;
      const result = MatchResult.create({winner, result: forfeitScore(match, winner), });
      const hadGame = match.status === TournamentMatchStatus.NEXT || match.status === TournamentMatchStatus.RUNNING;

      if (match.status === TournamentMatchStatus.CLOSED) {
        // Also update matches that were already completed.
        match.overrideResult(result);
      } else {
        match.forfeit(result);
      }

      if (hadGame) {
        this.record({
          type: 'MatchForfeited',
          occurredAt: now(),
          tournamentId: this.tournamentId,
          matchId: match.matchId,
        });
      }
    }
  }

  // Referee of a match (only if the tournament uses referees):
  // group stage: another member of the group 
  // KO first round: random participant, KO from the second round on: the loser of the last
  // match on this board keeps on the board and referees the next game
  // found = false: a referee would be possible, but nobody is free right now (match waits)
  // found = true with referee = null: no referee needed or possible 
  private findReferee(
    match: TournamentMatch,
    board: TournamentBoard,
    busy: ReadonlySet<string>,
  ): { found: boolean; referee: ParticipantId | null } {
    if (!this._settings.useReferee) return { found: true, referee: null };

    const group = this._groups.find((g) => g.findMatch(match.matchId));
    const round = this._rounds.find((r) => r.findMatch(match.matchId));

    const waiting = board.waitingReferee;
    if (round && round.roundNumber > 1 && waiting && !busy.has(waiting) && !match.plays(waiting)) {
      return { found: true, referee: waiting };
    }

    const withdrawn = new Set(this._participants.filter((p) => p.withdrawn).map((p) => p.participantId));
    const pool = (group?.participantIds ?? this._participants.map((p) => p.participantId)).filter(
      (id) => !match.plays(id) && !withdrawn.has(id),
    );
    if (pool.length === 0) return { found: true, referee: null };
    const available = pool.filter((id) => !busy.has(id));
    if (available.length === 0) return { found: false, referee: null };

    if (group) {
      const counts = this.refereeCounts();
      const fairest = available.reduce((a, b) => ((counts.get(b) ?? 0) < (counts.get(a) ?? 0) ? b : a));
      return { found: true, referee: fairest };
    }

    // KO: random, players waiting at another board are kept for their board if possible
    const reserved = new Set(this._boards.filter((b) => b !== board).map((b) => b.waitingReferee));
    const preferred = available.filter((id) => !reserved.has(id));
    const candidates = preferred.length > 0 ? preferred : available;
    return { found: true, referee: candidates[Math.floor(Math.random() * candidates.length)] as ParticipantId };
  }

  // KO match finished, the loser stays on the board for the next match there
  private keepLoserAtBoard(match: TournamentMatch): void {
    if (!this._settings.useReferee) return;
    if (!this._rounds.some((r) => r.findMatch(match.matchId))) return;
    const board = this._boards.find((b) => b.boardId === match.boardId);
    const winner = match.result?.winner;
    if (!board || !winner) return;
    board.keepReferee(winner === match.participantA ? match.participantB : match.participantA);
  }

  private refereeCounts(): Map<ParticipantId, number> {
    const counts = new Map<ParticipantId, number>();
    for (const m of this.allMatches()) {
      if (m.referee) counts.set(m.referee, (counts.get(m.referee) ?? 0) + 1);
    }
    return counts;
  }

  // intern helpers

  private assertHost(actor: PlayerId): void {
    if (this.host !== actor) {
      throw new Error('Only the host may change the tournament');
    }
  }

  private assertStatus(...allowed: TournamentStatus[]): void {
    if (!allowed.includes(this._status)) {
      throw new Error(`Not allowed in status ${this._status}`);
    }
  }

  private assertCapacity(): void {
    const active = this._participants.filter((p) => !p.withdrawn).length;
    if (this._maxParticipants > 0 && active >= this._maxParticipants) {
      throw new Error('Tournament is full');
    }
  }

  private assertBoardFree(boardId: BoardId, number: number): void {
    if (this._boards.some((b) => b.boardId === boardId)) throw new Error('Board already added');
    if (this._boards.some((b) => b.number === number)) throw new Error('Board number already in use');
  }

  private requireBoard(boardId: BoardId): TournamentBoard {
    const board = this._boards.find((b) => b.boardId === boardId);
    if (!board) throw new Error('Board not found');
    return board;
  }

  private names(): Map<ParticipantId, string> {
    return new Map(this._participants.map((p) => [p.participantId, p.playerName]));
  }

  private allMatches(): TournamentMatch[] {
    return [...this._groups.flatMap((g) => g.matches), ...this._rounds.flatMap((r) => r.matches)];
  }

  private requireMatch(matchId: MatchId): TournamentMatch {
    const match = this.allMatches().find((m) => m.matchId === matchId);
    if (!match) throw new Error('Match not found');
    return match;
  }

  private refOf(participantId: ParticipantId): ParticipantRef {
    const p = this._participants.find((x) => x.participantId === participantId);
    if (!p) throw new Error('Participant not found');
    return { participantId: p.participantId, playerName: p.playerName, playerId: p.playerId };
  }

  private record(event: TournamentEvent): void {
    this.events.push(event);
  }
}

function now(): string {
  return new Date().toISOString();
}

// Forfeit: full win for the opponent in the format the group table reads, e.g. 2:0 or 2:0-(4:0)
// TODO chekc for tournaments with sets?
function forfeitScore(match: TournamentMatch, winner: ParticipantId): string {
  const { legsToWin, setsToWin } = match.config;
  const wins = setsToWin > 1 ? `${setsToWin}:0-(${setsToWin * legsToWin}:0)` : `${legsToWin}:0`;
  return winner === match.participantA ? wins : wins.replace(/(\d+):(\d+)/g, '$2:$1');
}

function cleanName(value: string): string {
  const name = value.trim();
  if (name.length < 1 || name.length > 100) {
    throw new Error('Tournament name must be 1-100 characters');
  }
  return name;
}

function ensureMaxParticipants(value: number): number {
  if (!Number.isInteger(value) || value < 0) {
    throw new Error('maxParticipants must be an integer >= 0');
  }
  return value;
}