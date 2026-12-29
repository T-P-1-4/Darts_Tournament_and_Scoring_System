import { describe, test } from "node:test";
import assert from "node:assert/strict";

import {
    MatchId,
    BoardId,
    LegId,
    ChallengeId,
    ParticipantId,
    PlayerId,
    TournamentId,
    LegOutcome,
    MatchResult,
    MatchConfig

} from "../dist/shared/index.js";

describe("Shared Tests", () => {

    describe("ID Tests", () => {
        test("MatchId should generate unique IDs", () => {
            const id1 = MatchId.generate();
            const id2 = MatchId.generate();

            assert.ok(id1);
            assert.ok(id2);
            assert.notEqual(id1, id2);
        });

        test("BoardId should generate unique IDs", () => {
            const id1 = BoardId.generate();
            const id2 = BoardId.generate();

            assert.ok(id1);
            assert.ok(id2);
            assert.notEqual(id1, id2);
        });

        test("LegId should generate unique IDs", () => {
            const id1 = LegId.generate();
            const id2 = LegId.generate();

            assert.ok(id1);
            assert.ok(id2);
            assert.notEqual(id1, id2);
        });

        test("ChallengeId should generate unique IDs", () => {
            const id1 = ChallengeId.generate();
            const id2 = ChallengeId.generate();

            assert.ok(id1);
            assert.ok(id2);
            assert.notEqual(id1, id2);
        });

        test("ParticipantId should generate unique IDs", () => {
            const id1 = ParticipantId.generate();
            const id2 = ParticipantId.generate();

            assert.ok(id1);
            assert.ok(id2);
            assert.notEqual(id1, id2);
        });

        test("PlayerId should generate unique IDs", () => {
            const id1 = PlayerId.generate();
            const id2 = PlayerId.generate();

            assert.ok(id1);
            assert.ok(id2);
            assert.notEqual(id1, id2);
        });

        test("TournamentId should generate unique IDs", () => {
            const id1 = TournamentId.generate();
            const id2 = TournamentId.generate();

            assert.ok(id1);
            assert.ok(id2);
            assert.notEqual(id1, id2);
        });


    });

    describe("Leg Outcome Tests", () => {
        test("valid LegOutcome", () => {
            const winnerId = ParticipantId.generate();

            const outcome = LegOutcome.create({
                legNumber: 1,
                winnerId,
                checkoutScore: 100,
                usedDarts: 3
            });

            assert.equal(outcome.legNumber, 1);
            assert.equal(outcome.winnerId, winnerId);
            assert.equal(outcome.checkoutScore, 100);
            assert.equal(outcome.usedDarts, 3);
        });

        test("leg number less than 1", () => {
            assert.throws(
                () => LegOutcome.create({
                    legNumber: 0,
                    winnerId: ParticipantId.generate(),
                    checkoutScore: 100,
                    usedDarts: 3
                }),
                {
                    name: "Error"
                }
            );
        });

        test("non-integer leg number", () => {
            assert.throws(
                () => LegOutcome.create({
                    legNumber: 1.5,
                    winnerId: ParticipantId.generate(),
                    checkoutScore: 100,
                    usedDarts: 3
                }),
                {
                    name: "Error"
                }
            );
        });

        test("negative checkout score", () => {
            assert.throws(
                () => LegOutcome.create({
                    legNumber: 1,
                    winnerId: ParticipantId.generate(),
                    checkoutScore: -1,
                    usedDarts: 3
                }),
                {
                    name: "Error"
                }
            );
        });

        test("non-integer checkout score", () => {
            assert.throws(
                () => LegOutcome.create({
                    legNumber: 1,
                    winnerId: ParticipantId.generate(),
                    checkoutScore: 10.5,
                    usedDarts: 3
                }),
                {
                    name: "Error"
                }
            );
        });

        test("negative number of darts", () => {
            assert.throws(
                () => LegOutcome.create({
                    legNumber: 1,
                    winnerId: ParticipantId.generate(),
                    checkoutScore: 100,
                    usedDarts: -1
                }),
                {
                    name: "Error"
                }
            );
        });

        test("non-integer number of darts", () => {
            assert.throws(
                () => LegOutcome.create({
                    legNumber: 1,
                    winnerId: ParticipantId.generate(),
                    checkoutScore: 100,
                    usedDarts: 2.5
                }),
                {
                    name: "Error"
                }
            );
        });

        test("should accept a checkout score of 1", () => {
            const outcome = LegOutcome.create({
                legNumber: 1,
                winnerId: ParticipantId.generate(),
                checkoutScore: 1,
                usedDarts: 3
            });

            assert.equal(outcome.checkoutScore, 1);
        });

        test("should accept 1 used darts", () => {
            const outcome = LegOutcome.create({
                legNumber: 1,
                winnerId: ParticipantId.generate(),
                checkoutScore: 100,
                usedDarts: 1
            });

            assert.equal(outcome.usedDarts, 1);
        });
    });

    describe("Match Result Tests", () => {
        test("valid MatchResult", () => {
            const winner = ParticipantId.generate();

            const matchResult = MatchResult.create({
                winner,
                result: "3:1-(12:5)"
            });

            assert.equal(matchResult.winner, winner);
            assert.equal(matchResult.result, "3:1-(12:5)");
        });

        test("trim whitespace from the result", () => {
            const matchResult = MatchResult.create({
                winner: ParticipantId.generate(),
                result: "  3:1  "
            });

            assert.equal(matchResult.result, "3:1");
        });

        test("reject an empty result", () => {
            assert.throws(
                () => MatchResult.create({
                    winner: ParticipantId.generate(),
                    result: ""
                }),
                {
                    name: "Error"
                }
            );
        });

        test("reject a result containing only whitespace", () => {
            assert.throws(
                () => MatchResult.create({
                    winner: ParticipantId.generate(),
                    result: "   "
                }),
                {
                    name: "Error"
                }
            );
        });

        test("return true for equal results", () => {
            const winner = ParticipantId.generate();

            const resultA = MatchResult.create({
                winner,
                result: "3:1"
            });

            const resultB = MatchResult.create({
                winner,
                result: "3:1"
            });

            assert.equal(resultA.equals(resultB), true);
        });

        test("return false for different winners", () => {
            const resultA = MatchResult.create({
                winner: ParticipantId.generate(),
                result: "3:1"
            });

            const resultB = MatchResult.create({
                winner: ParticipantId.generate(),
                result: "3:1"
            });

            assert.equal(resultA.equals(resultB), false);
        });

        test("return false for different result strings", () => {
            const winner = ParticipantId.generate();

            const resultA = MatchResult.create({
                winner,
                result: "3:1"
            });

            const resultB = MatchResult.create({
                winner,
                result: "3:2"
            });

            assert.equal(resultA.equals(resultB), false);
        });

    });

    describe("Match Config Tests", () => {
        test("create a valid MatchConfig", () => {
            const config = MatchConfig.create({
                gameMode: "BO5 Sets-BO3 Legs-SIDO-501"
            });

            assert.equal(config.gameMode, "BO5 Sets-BO3 Legs-SIDO-501");
            assert.equal(config.legsToWin, 2);
            assert.equal(config.setsToWin, 3);
        });

        test("calculate legsToWin", () => {
            const config = MatchConfig.create({
                gameMode: "BO5 Sets-BO3 Legs-SIDO-501"
            });

            assert.equal(config.legsToWin, 2);
        });

        test("calculate setsToWin", () => {
            const config = MatchConfig.create({
                gameMode: "BO5 Sets-BO3 Legs-SIDO-501"
            });

            assert.equal(config.setsToWin, 3);
        });

        test("accept a game mode without (only 1) sets", () => {
            const config = MatchConfig.create({
                gameMode: "BO1 Sets-BO3 Legs-SIDO-501"
            });

            assert.equal(config.legsToWin, 2);
            assert.equal(config.setsToWin, 1);
        });

        test("reject an empty game mode", () => {
            assert.throws(
                () => MatchConfig.create({
                    gameMode: ""
                }),
                {
                    name: "Error"
                }
            );
        });

        test("reject a game mode with invalid legs", () => {
            assert.throws(
                () => MatchConfig.create({
                    gameMode: "BO5 Sets-BO0 Legs-SIDO-501"
                }),
                {
                    name: "Error"
                }
            );
        });

        test("reject a game mode with invalid sets", () => {
            assert.throws(
                () => MatchConfig.create({
                    gameMode: "BO0 Sets-BO3 Legs-SIDO-501"
                }),
                {
                    name: "Error"
                }
            );
        });

        test("return true for equal configurations", () => {
            const configA = MatchConfig.create({
                gameMode: "BO5 Sets-BO3 Legs-SIDO-501"
            });

            const configB = MatchConfig.create({
                gameMode: "BO5 Sets-BO3 Legs-SIDO-501"
            });

            assert.equal(configA.equals(configB), true);
        });

        test("return false for different game modes", () => {
            const configA = MatchConfig.create({
                gameMode: "BO5 Sets-BO3 Legs-SIDO-501"
            });

            const configB = MatchConfig.create({
                gameMode: "BO3 Sets-BO5 Legs-SIDO-501"
            });

            assert.equal(configA.equals(configB), false);
        });
    });

});