import type { MatchId } from '../../shared/ids/match-id.js';
import { ParticipantId } from '../../shared/ids/participant-id.js';
import type { MatchConfig } from '../../shared/value-objects/match-config.js';
import { shuffle } from '../contracts/shuffle.js';
import type { GroupSnapshot } from '../contracts/tournament-snapshot.js';
import { TournamentMatchStatus } from '../value-objects/tournament-match-status.js';
import { TournamentMatch } from './tournament-match.js';

export interface GroupTableEntry {
  participantId: ParticipantId;
  playerName: string;
  played: number;
  wins: number;
  setsWon: number;
  setDiff: number;
  legsWon: number;
  legDiff: number;
}


export class Group {
  private constructor(
    readonly groupNumber: number,
    readonly participantIds: ParticipantId[],
    readonly matches: TournamentMatch[],
  ) { }

  // round robin every menber against every member in order, optionally with rematch in group 
  static create(
    groupNumber: number,
    participantIds: ParticipantId[],
    config: MatchConfig,
    returnRound = false,
  ): Group {
    if (participantIds.length < 2) {
      throw new Error('A group needs at least two participants');
    }
    const remaining: Array<[ParticipantId, ParticipantId]> = [];
    for (const swapped of returnRound ? [false, true] : [false]) {
      for (let i = 0; i < participantIds.length; i++) {
        for (let j = i + 1; j < participantIds.length; j++) {
          const a = participantIds[swapped ? j : i] as ParticipantId;
          const b = participantIds[swapped ? i : j] as ParticipantId;
          remaining.push([a, b]);
        }
      }
    }
    remaining.sort(() => 0.5 - Math.random());

    // Greedy for lass back to back games in a group
    const lastPlayed = new Map<ParticipantId, number>();
    const ordered: Array<[ParticipantId, ParticipantId]> = [];
    while (remaining.length > 0) {
      const slot = ordered.length;
      let best = 0;
      let bestRest = -1;
      remaining.forEach(([a, b], idx) => {
        const rest = Math.min(
          slot - (lastPlayed.get(a) ?? -Infinity),
          slot - (lastPlayed.get(b) ?? -Infinity),
        );
        if (rest > bestRest) {
          best = idx;
          bestRest = rest;
        }
      });
      const [pick] = remaining.splice(best, 1);
      lastPlayed.set(pick[0], slot);
      lastPlayed.set(pick[1], slot);
      ordered.push(pick);
    }

    const matches = ordered.map(([a, b]) => TournamentMatch.create(a, b, config));
    return new Group(groupNumber, [...participantIds], matches);
  }

    // Late joiner, plays against every member of the group (twice with a return round)
  addParticipant(participantId: ParticipantId, config: MatchConfig, returnRound = false): void {
    if (this.participantIds.includes(participantId)) {
      throw new Error('Participant is already part of the group');
    }
    const members = [...this.participantIds];
    this.participantIds.push(participantId);
    for (const member of members) {
      this.matches.push(TournamentMatch.create(member, participantId, config));
    }
    if (returnRound) {
      for (const member of members) {
        this.matches.push(TournamentMatch.create(participantId, member, config));
      }
    }
  }

  // draw in random groups, difference in group size max 1
  static draw(participantIds: ParticipantId[], groupSize: number, config: MatchConfig, returnRound = false,): Group[] {
    const count = participantIds.length;
    if (count < 2) throw new Error('At least two participants are required');

    const groupCount = Math.max(1, Math.min(Math.ceil(count / groupSize), Math.floor(count / 2)));
    const buckets: ParticipantId[][] = Array.from({ length: groupCount }, () => []);
    shuffle(participantIds).forEach((id, index) => buckets[index % groupCount]?.push(id));
    return buckets.map((members, index) => Group.create(index + 1, members, config, returnRound));
  }

  // Table: wins -> set difference -> more sets won -> leg difference -> more legs won -> direct comparison -> alphabetical
  // Needs the player names for the last tie-break
  table(names: ReadonlyMap<ParticipantId, string>): GroupTableEntry[] {
    const stats = new Map<ParticipantId, GroupTableEntry>(
      this.participantIds.map((id) => [
        id,
        {
          participantId: id,
          playerName: names.get(id) ?? '',
          played: 0,
          wins: 0,
          setsWon: 0,
          setDiff: 0,
          legsWon: 0,
          legDiff: 0,
        },
      ]),
    );

    for (const match of this.matches) {
      const result = match.result;
      const a = stats.get(match.participantA);
      const b = stats.get(match.participantB);
      if (!result || !a || !b) continue;

      const score = Group.readScore(result.result, match.config.setsToWin > 1);
      a.played++;
      b.played++;
      (result.winner === a.participantId ? a : b).wins++;
      a.setsWon += score.setsA;
      b.setsWon += score.setsB;
      a.setDiff += score.setsA - score.setsB;
      b.setDiff += score.setsB - score.setsA;
      a.legsWon += score.legsA;
      b.legsWon += score.legsB;
      a.legDiff += score.legsA - score.legsB;
      b.legDiff += score.legsB - score.legsA;
    }

    const byStats = (x: GroupTableEntry, y: GroupTableEntry): number =>
      y.wins - x.wins ||
      y.setDiff - x.setDiff ||
      y.setsWon - x.setsWon ||
      y.legDiff - x.legDiff ||
      y.legsWon - x.legsWon;

    const sorted = [...stats.values()].sort(byStats);
    const table: GroupTableEntry[] = [];
    let i = 0;
    while (i < sorted.length) {
      let j = i + 1;
      while (j < sorted.length && byStats(sorted[i] as GroupTableEntry, sorted[j] as GroupTableEntry) === 0) {
        j++;
      }
      table.push(...this.resolveTie(sorted.slice(i, j)));
      i = j;
    }
    return table;
  }

  ranking(names: ReadonlyMap<ParticipantId, string>): ParticipantId[] {
    return this.table(names).map((entry) => entry.participantId);
  }

  // Players with equal stats: compare wins in the matches between them, if tie then alphabetical
  private resolveTie(tied: GroupTableEntry[]): GroupTableEntry[] {
    if (tied.length < 2) return tied;

    const ids = new Set<ParticipantId>(tied.map((entry) => entry.participantId));
    const directWins = new Map<ParticipantId, number>(tied.map((e) => [e.participantId, 0]));
    for (const match of this.matches) {
      const winner = match.result?.winner;
      if (winner && ids.has(match.participantA) && ids.has(match.participantB)) {
        directWins.set(winner, (directWins.get(winner) ?? 0) + 1);
      }
    }

    return [...tied].sort(
      (x, y) =>
        (directWins.get(y.participantId) ?? 0) - (directWins.get(x.participantId) ?? 0) ||
        x.playerName.localeCompare(y.playerName, 'de'),
    );
  }

  // Result formats: legs only "2:1", with sets "2:1-(6:4)" (A:B = participantA:participantB)
  private static readScore(
    result: string,
    usesSets: boolean,
  ): { setsA: number; setsB: number; legsA: number; legsB: number } {
    const match = /^(\d+):(\d+)(?:-\((\d+):(\d+)\))?$/.exec(result.trim());
    if (!match) throw new Error(`Unreadable match result: ${result}`);
    const n = (index: number): number => Number(match[index] ?? 0);

    return usesSets
      ? { setsA: n(1), setsB: n(2), legsA: n(3), legsB: n(4) }
      : { setsA: 0, setsB: 0, legsA: n(1), legsB: n(2) };
  }

  findMatch(matchId: MatchId): TournamentMatch | undefined {
    return this.matches.find((m) => m.matchId === matchId);
  }

  isFinished(): boolean {
    return this.matches.every((m) => m.status === TournamentMatchStatus.CLOSED);
  }

  static restore(s: GroupSnapshot): Group {
    return new Group(
      s.groupNumber,
      s.participantIds.map((id) => ParticipantId.create(id)),
      s.matches.map((m) => TournamentMatch.restore(m)),
    );
  }

  toSnapshot(): GroupSnapshot {
    return {
      groupNumber: this.groupNumber,
      participantIds: [...this.participantIds],
      matches: this.matches.map((m) => m.toSnapshot()),
    };
  }
}