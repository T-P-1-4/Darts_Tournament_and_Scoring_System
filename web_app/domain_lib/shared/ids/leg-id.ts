import { v4 as uuidv4 } from 'uuid';
export type LegId = string & {
  readonly __brand: "LegId";
};

export const LegId = {
  create(value: string): LegId {
    if (!isUuid(value)) {
      throw new Error("LegId has to be a legal UUID.");
    }

    return value as LegId;
  },

  generate(): LegId {
    return uuidv4() as LegId;
  }
};

function isUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
    .test(value);
}