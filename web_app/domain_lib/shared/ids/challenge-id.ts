import { v4 as uuidv4 } from 'uuid';
export type ChallengeId = string & {
  readonly __brand: "ChallengeId";
};

export const ChallengeId = {
  create(value: string): ChallengeId {
    if (!isUuid(value)) {
      throw new Error(
        "ChallengeId has to be a legel UUID."
      );
    }

    return value as ChallengeId;
  },

  generate(): ChallengeId {
    return uuidv4() as ChallengeId;
  }
};

function isUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
    .test(value);
}