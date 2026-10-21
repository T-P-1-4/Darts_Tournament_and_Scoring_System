import { v4 as uuidv4 } from 'uuid';
export type TournamentId = string & {
  readonly __brand: "TournamentId";
};

export const TournamentId = {
  create(value: string): TournamentId {
    if (!isUuid(value)) {
      throw new Error("TournamentId has to be a legal UUID.");
    }

    return value as TournamentId;
  },

  generate(): TournamentId {
    return uuidv4() as TournamentId;
  }
};

function isUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
    .test(value);
}