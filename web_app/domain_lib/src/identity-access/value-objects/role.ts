export const Role = {
  PLAYER: "PLAYER",
  TOURNAMENT_HOST: "TOURNAMENT_HOST",
} as const;

export type Role = (typeof Role)[keyof typeof Role];

export function parseRole(value: string): Role {
  if (value === Role.PLAYER || value === Role.TOURNAMENT_HOST) {
    return value;
  }
  throw new Error(`Unknown role: ${value}`);
}