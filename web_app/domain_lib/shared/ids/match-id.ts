import { v4 as uuidv4 } from 'uuid';
export type MatchId = string & {
  readonly __brand: "MatchId";
};

export const MatchId = {
  create(value: string): MatchId {
    if (!isUuid(value)) {
      throw new Error(
        "MatchId has to be a legal UUID."
      );
    }

    return value as MatchId;
  },

  generate(): MatchId {
    return uuidv4() as MatchId;
  }
};

function isUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
    .test(value);
}