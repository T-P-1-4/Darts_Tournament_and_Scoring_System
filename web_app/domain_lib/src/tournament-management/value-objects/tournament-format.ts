export const TournamentFormat = {
  // group stage only
  GROUP: 'GROUP',
  // KO stage only, random draw of all participants
  KNOCKOUT: 'KNOCKOUT',
  // group stage first, then the KO stage
  GROUP_KNOCKOUT: 'GROUP_KNOCKOUT',
} as const;

export type TournamentFormat = (typeof TournamentFormat)[keyof typeof TournamentFormat];