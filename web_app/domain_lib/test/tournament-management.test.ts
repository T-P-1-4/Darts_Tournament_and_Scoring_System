
import { describe, test } from "node:test";
import assert from 'node:assert/strict';

import {
    MatchId,
    ParticipantId,
    MatchConfig,
    PlayerId,
    BoardId,
    Group,
    Round,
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


    describe("Group", () => {
        test("Create round robin matches", () => {
            const participants = Array.from({ length: 4 }, () =>
                ParticipantId.generate()
            );

            const group = Group.create(1, participants, config());

            assert.equal(group.matches.length, 6);
            assert.deepEqual(group.participantIds, participants);
            assert.equal(group.isFinished(), false);
        });

        test("Requires at least two participants", () => {
            assert.throws(() => Group.create(1, [], config()));
            assert.throws(() =>
                Group.draw([ParticipantId.generate()], 2, config())
            );
        });

        test("Draw groups with balanced sizes", () => {
            const participants = Array.from({ length: 6 }, () =>
                ParticipantId.generate()
            );

            const groups = Group.draw(participants, 3, config());

            assert.equal(groups.length, 2);
            assert.deepEqual(
                groups.map((group) => group.participantIds.length).sort(),
                [3, 3]
            );
            assert.ok(groups.every((group) => group.matches.length === 3));
        });

        test("Create return round", () => {
            const participants = Array.from({ length: 3 }, () =>
                ParticipantId.generate()
            );

            const group = Group.create(1, participants, config(), true);

            assert.equal(group.matches.length, 6);

            for (let i = 0; i < 3; i++) {
                const firstMatch = group.matches[i]!;
                const returnMatch = group.matches[i + 3]!;

                assert.equal(returnMatch.participantA, firstMatch.participantB);
                assert.equal(returnMatch.participantB, firstMatch.participantA);
            }
        });

        test("Calculate table and placements", () => {
            const [a, b, c] = Array.from({ length: 3 }, () =>
                ParticipantId.generate()
            );

            const group = Group.create(1, [a!, b!, c!], config());
            const snapshot = group.toSnapshot();
            // use restore to not check tournement function within group tests
            snapshot.matches[0]!.status = TournamentMatchStatus.CLOSED;
            snapshot.matches[0]!.result = {
                winner: a!,
                result: "2:0-(6:4)",
            };

            snapshot.matches[1]!.status = TournamentMatchStatus.CLOSED;
            snapshot.matches[1]!.result = {
                winner: a!,
                result: "2:1-(6:5)",
            };

            snapshot.matches[2]!.status = TournamentMatchStatus.CLOSED;
            snapshot.matches[2]!.result = {
                winner: b!,
                result: "2:0-(6:2)",
            };

            const completedGroup = Group.restore(snapshot);

            const names = new Map([
                [a!, "Anna"],
                [b!, "Ben"],
                [c!, "Chris"],
            ]);

            const table = completedGroup.table(names);

            assert.deepEqual(
                table.map((entry) => entry.playerName),
                ["Anna", "Ben", "Chris"]
            );

            assert.deepEqual(
                table.map((entry) => entry.wins),
                [2, 1, 0]
            );

            assert.deepEqual(
                table.map((entry) => entry.played),
                [2, 2, 2]
            );

            assert.deepEqual(completedGroup.ranking(names), [a!, b!, c!]);
        });

        test("Find match and restore", () => {
            const participants = Array.from({ length: 3 }, () =>
                ParticipantId.generate()
            );

            const group = Group.create(1, participants, config());
            const match = group.matches[0]!;

            assert.equal(group.findMatch(match.matchId), match);
            assert.equal(group.findMatch(MatchId.generate()), undefined);

            const restored = Group.restore(group.toSnapshot());

            assert.deepEqual(restored.toSnapshot(), group.toSnapshot());
        });
    });


    describe("Round", () => {
        test("Draw from participants with byes", () => {
            const participants = Array.from({ length: 6 }, () =>
                ParticipantId.generate()
            );

            const round = Round.drawFromParticipants(1, participants, config());

            assert.equal(round.roundNumber, 1);
            assert.equal(round.matches.length, 2);
            assert.equal(round.byes.length, 2);
            assert.equal(
                round.matches.length * 2 + round.byes.length,
                participants.length
            );
        });

        test("Requires at least two participants", () => {
            assert.throws(() =>
                Round.drawFromParticipants(1, [ParticipantId.generate()], config())
            );
        });

        test("Draw from finished groups", () => {
            const groups = Array.from({ length: 2 }, (_, index) =>
                Group.create(
                    index + 1,
                    [ParticipantId.generate(), ParticipantId.generate()],
                    config()
                )
            );

            const names = new Map(
                groups.flatMap((group) =>
                    group.participantIds.map((id, index) => [
                        id,
                        `Player ${index + 1}`,
                    ] as const)
                )
            );

            assert.throws(() =>
                Round.drawFromGroups(1, groups, 2, config(), names)
            );

            for (const group of groups) {
                const match = group.matches[0]!;
                match.assignBoard(BoardId.generate());
                match.start();
                match.setResult(result(match.participantA));
            }

            const round = Round.drawFromGroups(1, groups, 2, config(), names);

            assert.equal(round.roundNumber, 1);
            assert.equal(round.matches.length, 1);
            assert.equal(round.byes.length, 0);
        });

        test("Draw from groups with byes", () => {
            const groups = Array.from({ length: 3 }, (_, index) =>
                Group.create(
                    index + 1,
                    [ParticipantId.generate(), ParticipantId.generate()],
                    config()
                )
            );

            const names = new Map(
                groups.flatMap((group, groupIndex) =>
                    group.participantIds.map((id, index) => [
                        id,
                        `Player ${groupIndex}-${index}`,
                    ] as const)
                )
            );

            for (const group of groups) {
                const match = group.matches[0]!;
                match.assignBoard(BoardId.generate());
                match.start();
                match.setResult(result(match.participantA));
            }

            // Three group winners advance. The best gets a bye.
            const round = Round.drawFromGroups(1, groups, 3, config(), names);

            assert.equal(round.matches.length, 1);
            assert.equal(round.byes.length, 1);
        });

        test("Draw next round from finished round", () => {
            const participants = Array.from({ length: 4 }, () =>
                ParticipantId.generate()
            );

            const previous = Round.drawFromParticipants(1, participants, config());

            for (const match of previous.matches) {
                match.assignBoard(BoardId.generate());
                match.start();
                match.setResult(result(match.participantA));
            }

            const next = Round.drawNextRound(previous, config());

            assert.equal(next.roundNumber, 2);
            assert.equal(next.matches.length, 1);
            assert.equal(next.byes.length, 0);
        });

        test("Draw next round with previous byes", () => {
            const participants = Array.from({ length: 6 }, () =>
                ParticipantId.generate()
            );

            const previous = Round.drawFromParticipants(1, participants, config());

            for (const match of previous.matches) {
                match.assignBoard(BoardId.generate());
                match.start();
                match.setResult(result(match.participantA));
            }

            const next = Round.drawNextRound(previous, config());

            assert.equal(next.roundNumber, 2);
            assert.equal(next.matches.length, 2);
            assert.equal(next.byes.length, 0);
        });

        test("Cannot draw next round before previous round is finished", () => {
            const participants = Array.from({ length: 4 }, () =>
                ParticipantId.generate()
            );

            const round = Round.drawFromParticipants(1, participants, config());

            assert.throws(() => Round.drawNextRound(round, config()));
        });

        test("Cannot draw next round after final", () => {
            const participants = [
                ParticipantId.generate(),
                ParticipantId.generate(),
            ];

            const round = Round.drawFromParticipants(1, participants, config());
            const match = round.matches[0]!;

            match.assignBoard(BoardId.generate());
            match.start();
            match.setResult(result(match.participantA));

            assert.throws(() => Round.drawNextRound(round, config()));
        });

        test("Find match and restore", () => {
            const participants = Array.from({ length: 4 }, () =>
                ParticipantId.generate()
            );

            const round = Round.drawFromParticipants(1, participants, config());
            const match = round.matches[0]!;

            assert.equal(round.findMatch(match.matchId), match);
            assert.equal(round.findMatch(MatchId.generate()), undefined);

            const restored = Round.restore(round.toSnapshot());

            assert.deepEqual(restored.toSnapshot(), round.toSnapshot());
        });
    });


});
