import { v4 as uuidv4 } from 'uuid';

export type BoardId = string & {
  readonly __brand: "BoardId";
};

export const BoardId = {
  create(value: string): BoardId {
    if (!isUuid(value)) {
      throw new Error("BoardId has to be a legal UUID.");
    }

    return value as BoardId;
  },

  generate(): BoardId {
    return uuidv4() as BoardId;
  }
};

function isUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
    .test(value);
}