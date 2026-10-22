import type { Match } from "../aggregates/match.ts";
import type { MatchId } from "../../shared/ids/match-id.ts";

export interface MatchRepository {
  findById(id: MatchId): Promise<Match | null>;

  save(match: Match): Promise<void>;
}