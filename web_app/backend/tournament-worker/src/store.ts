// Bindings, errors and storage of the tournament worker
// D1 (one JSON snapshot per tournament) and the calls to the other workers
import { type PlayerId, Tournament, type TournamentEvent } from 'domain-lib';

// bindings

// the AccessRpc of the access-worker (cookie header -> session, player ids -> usernames)
export interface AccessRpc {
  getSession(cookie: string): Promise<{ playerId: string } | null>;
  getUsernames(playerIds: string[]): Promise<Record<string, string>>;
}

// new methods of the game-worker, create the game of a scheduled match / cancel it
export interface GameRpc {
  createTournamentMatch(event: Extract<TournamentEvent, { type: 'MatchScheduled' }>): Promise<void>;
  cancelTournamentMatch(matchId: string): Promise<void>;
  deleteTournamentGames(tournamentId: string): Promise<void>;
  deletePlayer(playerId: string): Promise<void>;
}

export interface Env {
  DB: D1Database;
  ACCESS: Fetcher & AccessRpc;
  GAME: Fetcher & GameRpc;
  ALLOWED_ORIGINS: string; // comma separated
}

// the game-worker sends these through the queue match-events 
export type MatchMessage =
  | { type: 'MatchStarted'; tournamentId: string; matchId: string }
  | { type: 'MatchFinished'; tournamentId: string; matchId: string; winnerId: string; result: string };

// the access-worker sends when an account was deleted (queue)
export type PlayerMessage = { type: 'PlayerDeleted'; playerId: string; occurredAt: string };

export class HttpError extends Error {
  constructor(readonly status: number, message: string) {
    super(message);
  }
}

export interface Ctx {
  env: Env;
  request: Request;
  params: string[]; // params[0] = tournament id
  viewer: PlayerId | null; // logged in player of the session
}

// storage (one row per tournament)

export async function load(env: Env, id: string): Promise<Tournament> {
  const row = await env.DB.prepare('SELECT data FROM tournaments WHERE id = ?').bind(id).first<{ data: string }>();
  if (!row) throw new HttpError(404, 'Tournament not found');
  return Tournament.restore(JSON.parse(row.data));
}

export async function mutate(env: Env, id: string, change: (t: Tournament) => void): Promise<Tournament> {
  for (let attempt = 0; attempt < 5; attempt++) {
    const row = await env.DB.prepare('SELECT data, version FROM tournaments WHERE id = ?')
      .bind(id)
      .first<{ data: string; version: number }>();
    if (!row) throw new HttpError(404, 'Tournament not found');

    const tournament = Tournament.restore(JSON.parse(row.data));
    change(tournament);
    const saved = await env.DB.prepare(
      'UPDATE tournaments SET data = ?, status = ?, version = version + 1 WHERE id = ? AND version = ?',
    )
      .bind(JSON.stringify(tournament.toSnapshot()), tournament.status, id, row.version)
      .run();
    if (saved.meta.changes === 1) {
      await dispatch(env, tournament.pullDomainEvents());
      return tournament;
    }
  }
  throw new HttpError(409, 'The tournament was changed at the same time, please try again');
}

// Deleted tournaments, the game-worker removes all their games, failures are only logged
export async function deleteGames(env: Env, tournamentIds: string[]): Promise<void> {
  for (const id of tournamentIds) {
    try {
      await env.GAME.deleteTournamentGames(id);
    } catch (error) {
      console.error('delete games failed', id, error);
    }
  }
}

// An account was deleted, its tournaments are removed together with their games
export async function deletePlayerData(env: Env, playerId: string): Promise<void> {
  const { results } = await env.DB.prepare('SELECT id FROM tournaments WHERE host = ?1')
    .bind(playerId)
    .all<{ id: string }>();
  for (const { id } of results) await env.GAME.deleteTournamentGames(id);

  await env.DB.prepare('DELETE FROM tournaments WHERE host = ?1').bind(playerId).run();
  await env.GAME.deletePlayer(playerId);
}

// The game-worker creates / cancels the games, failures are only logged
export async function dispatch(env: Env, events: TournamentEvent[]): Promise<void> {
  for (const event of events) {
    try {
      if (event.type === 'MatchScheduled') await env.GAME.createTournamentMatch(event);
      if (event.type === 'MatchForfeited') await env.GAME.cancelTournamentMatch(event.matchId);
    } catch (error) {
      console.error('dispatch failed', event.type, error);
    }
  }
}