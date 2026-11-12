import type { MatchId } from '../../shared/ids/match-id.js';
import { ParticipantId } from '../../shared/ids/participant-id.js';
import type { MatchConfig } from '../../shared/value-objects/match-config.js';
import { shuffle } from '../contracts/shuffle.js';
import type { RoundSnapshot } from '../contracts/tournament-snapshot.js';
import { TournamentMatchStatus } from '../value-objects/tournament-match-status.js';
import type { Group, GroupTableEntry } from './group.js';
import { TournamentMatch } from './tournament-match.js';

// KO stage, two ways of drawing, random (pure KO) or based on a group stage
// Every following stage is derived from the finished one (drawNextRound)
export class Round {
  private constructor(
    // number of the stage, e.g. bracket of 8: quarterfinal 1, semifinal 2, final 3
    readonly roundNumber: number,
    readonly matches: TournamentMatch[],
    // free rounds, players advance to the next stage without playing in this one
    readonly byes: ParticipantId[],
  ) {}

  // Pure KO: random pairs. The bracket is filled up to 2/4/8/16/... with free rounds,
  // e.g. 6 participants -> bracket of 8: 2 random players get a bye, the other 4 play 2 matches.
  static drawFromParticipants(
    roundNumber: number,
    participantIds: ParticipantId[],
    config: MatchConfig,
  ): Round {
    return Round.build(roundNumber, shuffle(participantIds), config, false);
  }

  // KO after a group stage: advancingCount players continue in total.
  // Every group sends the same number of players (advancingCount / groups, rounded down),
  // the remaining spots go to the best next-placed players across all groups,
  // e.g. 3 groups, 8 advancing: 1st + 2nd of each group and the two best 3rd places.
  // Seeds are ordered by place and strength
  static drawFromGroups(
    roundNumber: number,
    groups: readonly Group[],
    advancingCount: number,
    config: MatchConfig,
    names: ReadonlyMap<ParticipantId, string>,
  ): Round {
    if (!groups.every((g) => g.isFinished())) {
      throw new Error('All group matches must be finished');
    }
    if (!Number.isInteger(advancingCount) || advancingCount < 2) {
      throw new Error('At least two participants have to advance');
    }

    const tables = groups.map((g) => g.table(names));
    const perGroup = Math.floor(advancingCount / tables.length);
    const extra = advancingCount - perGroup * tables.length;
    const tier = (place: number): GroupTableEntry[] =>
      tables
        .map((table) => table[place])
        .filter((entry): entry is GroupTableEntry => entry !== undefined)
        .sort(Round.compareAcrossGroups);

    // seeds in tiers, all group winners, all runners-up, ..., the best of the next place
    const tiers: ParticipantId[][] = [];
    for (let place = 0; place < perGroup; place++) {
      const entries = tier(place);
      if (entries.length !== tables.length) throw new Error('A group is too small for this advancing count');
      tiers.push(entries.map((e) => e.participantId));
    }
    if (extra > 0) {
      const entries = tier(perGroup);
      if (entries.length < extra) throw new Error('Not enough players for this advancing count');
      tiers.push(entries.slice(0, extra).map((e) => e.participantId));
    }

    const groupOf = new Map<ParticipantId, number>();
    groups.forEach((g, index) => g.participantIds.forEach((id) => groupOf.set(id, index)));
    const seeds = Round.separateGroups(tiers, groupOf);

    return Round.build(roundNumber, seeds, config, true);
  }

  // Next stage out of a finished one. the free-round players and the winners advance
  // Order is byes first, then the winners in match order, the first plays against the last,
  // so the best seed meets the winner of the weakest match.
  static drawNextRound(previous: Round, config: MatchConfig): Round {
    if (!previous.isFinished()) {
      throw new Error('All matches of the round must be finished');
    }

    const winners: ParticipantId[] = [];
    for (const match of previous.matches) {
      if (!match.result) throw new Error('Match without result');
      winners.push(match.result.winner);
    }

    const advancing = [...previous.byes, ...winners];
    if (advancing.length < 2) {
      throw new Error('The final is finished, there is no next round');
    }
    return Round.build(previous.roundNumber + 1, advancing, config, true);
  }

  // Players of the same tier are equally strong, so they may swap seeds
  private static separateGroups(
    tiers: ParticipantId[][],
    groupOf: ReadonlyMap<ParticipantId, number>,
  ): ParticipantId[] {
    const seeds = tiers.flat();
    let size = 2;
    while (size < seeds.length) size *= 2;
    const rounds = Math.log2(size);
    const order = Round.bracketOrder(size);
    const positions = seeds.map((_, index) => order.indexOf(index + 1));

    // same group meeting in round r costs 2^(rounds - r): the earlier, the worse
    const cost = (): number => {
      let total = 0;
      for (let i = 0; i < seeds.length; i++) {
        for (let j = i + 1; j < seeds.length; j++) {
          if (groupOf.get(seeds[i] as ParticipantId) !== groupOf.get(seeds[j] as ParticipantId)) continue;
          let round = 1;
          while (((positions[i] as number) >> round) !== ((positions[j] as number) >> round)) round++;
          total += 2 ** (rounds - round);
        }
      }
      return total;
    };

    let best = cost();
    let improved = true;
    while (improved && best > 0) {
      improved = false;
      let from = 0;
      for (const tier of tiers) {
        const to = from + tier.length;
        for (let i = from; i < to; i++) {
          for (let j = i + 1; j < to; j++) {
            [seeds[i], seeds[j]] = [seeds[j] as ParticipantId, seeds[i] as ParticipantId];
            const swapped = cost();
            if (swapped < best) {
              best = swapped;
              improved = true;
            } else {
              [seeds[i], seeds[j]] = [seeds[j] as ParticipantId, seeds[i] as ParticipantId];
            }
          }
        }
        from = to;
      }
    }
    return seeds;
  }

  // Classic bracket order of the seeds,
  // Neighbours meet in round 1, winners of neighbouring pairs in round 2...
  private static bracketOrder(size: number): number[] {
    let order = [1];
    while (order.length < size) {
      const total = order.length * 2;
      order = order.flatMap((seed) => [seed, total + 1 - seed]);
    }
    return order;
  }

  // ordered is the seeding order. Free rounds go to the first ones, the rest is paired
  // either best against worst (seeded) or neighbours (random order)
  private static build(
    roundNumber: number,
    ordered: ParticipantId[],
    config: MatchConfig,
    bestAgainstWorst: boolean,
  ): Round {
    if (ordered.length < 2) throw new Error('A knockout round needs at least two participants');

    let bracketSize = 2;
    while (bracketSize < ordered.length) bracketSize *= 2;
    const byeCount = bracketSize - ordered.length;

    const byes = ordered.slice(0, byeCount);
    const playing = ordered.slice(byeCount);
    const matches: TournamentMatch[] = [];
    for (let i = 0; i < playing.length / 2; i++) {
      const a = bestAgainstWorst ? playing[i] : playing[2 * i];
      const b = bestAgainstWorst ? playing[playing.length - 1 - i] : playing[2 * i + 1];
      matches.push(TournamentMatch.create(a as ParticipantId, b as ParticipantId, config));
    }
    return new Round(roundNumber, matches, byes);
  }

  // Groups can differ in size by one, so compare per played match
  private static compareAcrossGroups(x: GroupTableEntry, y: GroupTableEntry): number {
    const perMatch = (e: GroupTableEntry, value: number): number =>
      e.played === 0 ? 0 : value / e.played;
    return (
      perMatch(y, y.wins) - perMatch(x, x.wins) ||
      perMatch(y, y.setDiff) - perMatch(x, x.setDiff) ||
      perMatch(y, y.setsWon) - perMatch(x, x.setsWon) ||
      perMatch(y, y.legDiff) - perMatch(x, x.legDiff) ||
      perMatch(y, y.legsWon) - perMatch(x, x.legsWon) ||
      x.playerName.localeCompare(y.playerName, 'de')
    );
  }

  findMatch(matchId: MatchId): TournamentMatch | undefined {
    return this.matches.find((m) => m.matchId === matchId);
  }

  isFinished(): boolean {
    return this.matches.every((m) => m.status === TournamentMatchStatus.CLOSED);
  }

  static restore(s: RoundSnapshot): Round {
    return new Round(
      s.roundNumber,
      s.matches.map((m) => TournamentMatch.restore(m)),
      s.byes.map((id) => ParticipantId.create(id)),
    );
  }

  toSnapshot(): RoundSnapshot {
    return {
      roundNumber: this.roundNumber,
      matches: this.matches.map((m) => m.toSnapshot()),
      byes: [...this.byes],
    };
  }
}