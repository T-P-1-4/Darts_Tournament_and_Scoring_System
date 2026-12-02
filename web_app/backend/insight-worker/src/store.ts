import {
  prepareGames,
  prepareTournament,
  type GameData,
  type GameRow,
  type TournamentData,
} from "domain-lib";
import type { Env } from "./index.js";

// Database shemes of Game- and Tournament-Worker 
const GAMES = "games";
const TOURNAMENTS = "tournaments";
const GAME_COLUMNS =
  "match_id, status, player_a_id, player_b_id, data, updated_at, tournament_id, board_number";

interface GameDbRow {
  match_id: string;
  status: string;
  player_a_id: string | null;
  player_b_id: string | null;
  data: string; // JSON: { setup, commands }
  updated_at: number;
  tournament_id: string | null;
  board_number: number | null;
}

const toGameRow = (row: GameDbRow): GameRow => ({
  matchId: row.match_id,
  status: row.status,
  playerAId: row.player_a_id,
  playerBId: row.player_b_id,
  payload: row.data,
  playedAt: row.updated_at,
  tournamentId: row.tournament_id,
  boardNumber: row.board_number,
});

// use only Finished matches 
async function queryGames(env: Env, where: string, ...binds: unknown[]): Promise<GameData[]> {
  const { results } = await env.GAME_DB.prepare(
    `SELECT ${GAME_COLUMNS} FROM ${GAMES} WHERE status = 'FINISHED' AND ${where} ORDER BY updated_at`,
  )
    .bind(...binds)
    .all<GameDbRow>();
  return prepareGames(results.map(toGameRow));
}

export function loadGamesOfPlayers(env: Env, playerIds: string[]) {
  const marks = playerIds.map((_, index) => `?${index + 1}`).join(",");
  return queryGames(env, `(player_a_id IN (${marks}) OR player_b_id IN (${marks}))`, ...playerIds);
}

export async function loadGame(env: Env, matchId: string): Promise<GameData | null> {
  return (await queryGames(env, "match_id = ?1", matchId))[0] ?? null;
}

export const loadTournamentGames = (env: Env, tournamentId: string) =>
  queryGames(env, "tournament_id = ?1", tournamentId);

export const loadPlayerGames = (env: Env, playerId: string) =>
  queryGames(env, "(player_a_id = ?1 OR player_b_id = ?1)", playerId);

export async function loadTournament(env: Env, tournamentId: string): Promise<TournamentData | null> {
  const row = await env.TOURNAMENT_DB.prepare(`SELECT data FROM ${TOURNAMENTS} WHERE id = ?1`)
    .bind(tournamentId)
    .first<{ data: string }>();
  return row ? prepareTournament(row.data) : null;
}

// Tournaments where the loggedin player was the host
export async function loadHostedTournaments(env: Env, hostPlayerId: string): Promise<TournamentData[]> {
  const { results } = await env.TOURNAMENT_DB.prepare(
    `SELECT data FROM ${TOURNAMENTS} WHERE host = ?1 ORDER BY created_at DESC`,
  )
    .bind(hostPlayerId)
    .all<{ data: string }>();
  return results.map((row) => prepareTournament(row.data));
}

export interface HostedTournamentInfo {
  tournamentId: string;
  name: string;
  status: string;
  scheduledStart: string | null;
  address: { zipCode: string; street: string; houseNumber: string; city: string } | null;
}

// get data of from player as host started tournaments
export async function loadHostedTournamentInfos(env: Env, hostPlayerId: string): Promise<HostedTournamentInfo[]> {
  const { results } = await env.TOURNAMENT_DB.prepare(
    `SELECT data FROM ${TOURNAMENTS} WHERE host = ?1 ORDER BY created_at DESC`,
  )
    .bind(hostPlayerId)
    .all<{ data: string }>();
  return results.map((row) => {
    const t = JSON.parse(row.data);
    return {
      tournamentId: t.tournamentId,
      name: t.name,
      status: t.status,
      scheduledStart: t.scheduledStart ?? null,
      address: t.address ?? null,
    };
  });
}