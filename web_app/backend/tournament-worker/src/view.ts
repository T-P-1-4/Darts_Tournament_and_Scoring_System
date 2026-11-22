// What the api answers: the tournament for everybody (the host gets more) and the board of a device.
import {
  type BoardId,
  type ParticipantId,
  type PlayerId,
  type Tournament,
  type TournamentMatch,
  TournamentMatchStatus,
} from 'domain-lib'; 
import { HttpError } from './store.js';

// views

export const allMatches = (t: Tournament): TournamentMatch[] => [
  ...t.groups.flatMap((g) => g.matches),
  ...t.rounds.flatMap((r) => r.matches),
];

export function matchView(t: Tournament, m: TournamentMatch) {
  const name = (id: ParticipantId) => t.participants.find((p) => p.participantId === id)?.playerName ?? '';
  return {
    matchId: m.matchId,
    a: { participantId: m.participantA, playerName: name(m.participantA) },
    b: { participantId: m.participantB, playerName: name(m.participantB) },
    status: m.status,
    boardNumber: t.boards.find((b) => b.boardId === m.boardId)?.number ?? null,
    referee: m.referee ? { participantId: m.referee, playerName: name(m.referee) } : null,
    result: m.result ? { winner: m.result.winner, result: m.result.result } : null,
  };
}

// everybody sees the tournament, the host additionally gets the board requests and the board ids
export function view(t: Tournament, viewer: PlayerId | null) {
  const isHost = viewer !== null && viewer === t.host;
  const names = new Map(t.participants.map((p) => [p.participantId, p.playerName]));
  const s = t.settings;
  return {
    tournamentId: t.tournamentId,
    name: t.name,
    status: t.status,
    address: t.address?.toSnapshot() ?? null,
    scheduledStart: t.scheduledStart?.toISOString() ?? null,
    hostId: t.host,
    maxParticipants: t.maxParticipants,
    isHost,
    me: (viewer && t.participants.find((p) => p.playerId === viewer)?.participantId) || null,
    settings: {
      format: s.format,
      groupSize: s.groupSize,
      groupGameMode: s.groupMatchConfig.gameMode,
      groupReturnRound: s.groupReturnRound,
      advancingCount: s.advancingCount,
      koGameMode: s.koMatchConfig.gameMode,
      useReferee: s.useReferee,
    },
    participants: t.participants.map((p) => ({
      participantId: p.participantId,
      playerId: p.playerId, // null = player without account
      playerName: p.playerName,
      registered: p.playerId !== null,
      withdrawn: p.withdrawn,
      standing: p.standing?.value ?? null,
    })),
    boards: t.boards.filter((b) => b.accepted).map((b) => ({ number: b.number })),
    groups: t.groups.map((g) => ({
      groupNumber: g.groupNumber,
      table: g.table(names),
      matches: g.matches.map((m) => matchView(t, m)),
    })),
    rounds: t.rounds.map((r) => ({
      roundNumber: r.roundNumber,
      byes: [...r.byes],
      matches: r.matches.map((m) => matchView(t, m)),
    })),
    ...(isHost
      ? { hostBoards: t.boards.map((b) => ({ boardId: b.boardId, number: b.number, accepted: b.accepted })) }
      : {}),
  };
}

// what the device of a board needs: is it accepted and which match is played on it
export function boardView(t: Tournament, boardId: BoardId) {
  const board = t.boards.find((b) => b.boardId === boardId);
  if (!board) throw new HttpError(404, 'Board not found');
  const match = allMatches(t).find(
    (m) =>
      m.boardId === boardId &&
      (m.status === TournamentMatchStatus.NEXT || m.status === TournamentMatchStatus.RUNNING),
  );
  return { number: board.number, accepted: board.accepted, match: match ? matchView(t, match) : null };
}