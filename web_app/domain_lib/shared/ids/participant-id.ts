import { v4 as uuidv4 } from 'uuid';
export type ParticipantId = string & {
  readonly __brand: "ParticipantId";
};

export const ParticipantId = {
  create(value: string): ParticipantId {
    if (!isUuid(value)) {
      throw new Error("ParticipantId has to be a legal UUID.");
    }

    return value as ParticipantId;
  },

  generate(): ParticipantId {
    return uuidv4() as ParticipantId;
  }
};

function isUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
    .test(value);
}