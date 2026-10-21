import { v4 as uuidv4 } from 'uuid';
export type PlayerId = string & {
  readonly __brand: "PlayerId";
};

export const PlayerId = {
  create(value: string): PlayerId {
    if (!isUuid(value)) {
      throw new Error("PlayerId has to be a legal UUID.");
    }

    return value as PlayerId;
  },

  generate(): PlayerId {
    return uuidv4() as PlayerId;
  }
};

function isUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
    .test(value);
}