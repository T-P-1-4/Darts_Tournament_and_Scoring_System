
import { describe, test } from "node:test";
import assert from 'node:assert/strict';

import {
    MatchId,
    ParticipantId,
    MatchConfig,
    PlayerId,
    BoardId,
    TournamentMatch,
    TournamentParticipant,
    MatchResult,
    TournamentMatchStatus,
    TournamentStatus,
    TournamentSettings,
    Standing,
} from "../dist/index.js";


describe("Tournament-Management Tests", () => {

    const config = () => MatchConfig.create({
        gameMode: "BO5 Sets-BO3 Legs-SIDO-501"
    });

    const result = (winner: ParticipantId) =>
        MatchResult.create({ winner, result: "3:0" });


    describe("TournamentParticipant Tests", () => {

        test("Create Participant with and without PlayerId", () => {
            const registered = TournamentParticipant.create({
                playerName: "Spieler 1",
                playerId: PlayerId.generate()
            });

            const guest = TournamentParticipant.create({
                playerName: "Spieler 2"
            });

            assert.ok(registered.playerId);
            assert.equal(guest.playerId, null);
            assert.equal(registered.standing, null);
        });

        test("PlayerName is trimmed and cannot be empty", () => {
            const participant = TournamentParticipant.create({
                playerName: "  Spieler 1  "
            });

            assert.equal(participant.playerName, "Spieler 1");

            assert.throws(() => TournamentParticipant.create({
                playerName: "   "
            }));
        });

        test("Assign Standing", () => {
            const participant = TournamentParticipant.create({
                playerName: "Spieler 1"
            });

            participant.assignStanding(Standing.create(1));

            assert.equal(participant.standing?.value, 1);
        });

        test("Restore Participant", () => {
            const participant = TournamentParticipant.create({
                playerName: "Spieler 1",
                playerId: PlayerId.generate()
            });

            participant.assignStanding(Standing.create(1));

            const restored = TournamentParticipant.restore(
                participant.toSnapshot()
            );

            assert.deepEqual(restored.toSnapshot(), participant.toSnapshot());
        });

    });


    describe("TournamentMatch Tests", () => {

        const a = ParticipantId.generate();
        const b = ParticipantId.generate();
        const referee = ParticipantId.generate();

        const createMatch = () => TournamentMatch.create(a, b, config());

        test("Create Match", () => {
            const match = createMatch();

            assert.equal(match.status, TournamentMatchStatus.OPEN);
            assert.equal(match.boardId, null);
            assert.equal(match.result, null);
            assert.equal(match.referee, null);
        });

        test("Participant cannot play against itself", () => {
            assert.throws(() => TournamentMatch.create(a, a, config()));
        });

        test("Check participants", () => {
            const match = createMatch();

            assert.equal(match.plays(a), true);
            assert.equal(match.plays(b), true);
            assert.equal(match.plays(referee), false);
        });

        test("Match lifecycle: OPEN -> NEXT -> RUNNING -> CLOSED", () => {
            const match = createMatch();
            const board = BoardId.generate();

            match.assignBoard(board);
            assert.equal(match.status, TournamentMatchStatus.NEXT);
            assert.equal(match.boardId, board);

            match.start();
            assert.equal(match.status, TournamentMatchStatus.RUNNING);

            match.setResult(result(a));
            assert.equal(match.status, TournamentMatchStatus.CLOSED);
            assert.equal(match.result?.winner, a);
        });

        test("Invalid status transitions", () => {
            const match = createMatch();

            assert.throws(() => match.start());

            match.assignBoard(BoardId.generate());

            assert.throws(() => match.assignBoard(BoardId.generate()));
        });

        test("Assign Referee", () => {
            const match = createMatch();

            match.assignReferee(referee);
            assert.equal(match.referee, referee);

            assert.throws(() => match.assignReferee(a));
        });

        test("Invalid Match Results", () => {
            const match = createMatch();

            assert.throws(() => match.setResult(result(a)));

            match.assignBoard(BoardId.generate());

            assert.throws(() => match.setResult(result(referee)));

            match.setResult(result(a));

            assert.throws(() => match.setResult(result(b)));
            assert.throws(() => match.assignReferee(referee));
        });

        test("Restore Match", () => {
            const match = createMatch();

            match.assignBoard(BoardId.generate());
            match.assignReferee(referee);
            match.start();

            const restored = TournamentMatch.restore(match.toSnapshot());

            assert.deepEqual(restored.toSnapshot(), match.toSnapshot());
        });

    });


});
