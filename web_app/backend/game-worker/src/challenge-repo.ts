import { Challenge, ChallengeId, ChallengeStatus, PlayerId } from 'domain-lib';
import type { ChallengeRepository } from 'domain-lib';

interface Row {
  challenge_id: string;
  challenger_id: string;
  game_mode: string;
}

const toAggregate = (row: Row): Challenge =>
  Challenge.restore({
    challengeId: ChallengeId.create(row.challenge_id),
    challengerId: PlayerId.create(row.challenger_id),
    gameMode: row.game_mode,
    status: ChallengeStatus.OPEN
  });

export class D1ChallengeRepository implements ChallengeRepository {
  constructor(private readonly db: D1Database) {}

  async add(challenge: Challenge): Promise<void> {
    const s = challenge.toSnapshot();
    await this.db
      .prepare('INSERT INTO challenges (challenge_id, challenger_id, game_mode, created_at) VALUES (?1, ?2, ?3, ?4)')
      .bind(s.challengeId, s.challengerId, s.gameMode, Date.now())
      .run();
  }

  async findOpenById(id: ChallengeId): Promise<Challenge | null> {
    const row = await this.db
      .prepare('SELECT challenge_id, challenger_id, game_mode FROM challenges WHERE challenge_id = ?1')
      .bind(id)
      .first<Row>();
    return row ? toAggregate(row) : null;
  }

  async listOpen(limit = 50): Promise<Challenge[]> {
    const { results } = await this.db
      .prepare('SELECT challenge_id, challenger_id, game_mode FROM challenges ORDER BY created_at DESC LIMIT ?1')
      .bind(limit)
      .all<Row>();
    return results.map(toAggregate);
  }

  // atomic: only one of two simultaneous accepts gets `true`
  async close(id: ChallengeId): Promise<boolean> {
    const result = await this.db.prepare('DELETE FROM challenges WHERE challenge_id = ?1').bind(id).run();
    return result.meta.changes === 1;
  }
}