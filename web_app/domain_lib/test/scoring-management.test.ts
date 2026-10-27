import { describe, test } from "node:test";
import assert from "node:assert/strict";

import {
    Leg,
    ScoringRuleService,
    MatchConfig,
    MatchId,
    ParticipantId,
    LegStatus,
    Visit


} from "../dist/index.js";



const SISO = "BO5 Sets-BO3 Legs-SISO-501";
const SIDO = "BO5 Sets-BO3 Legs-SIDO-501";
const SIMO = "BO5 Sets-BO3 Legs-SIMO-501";

describe("Scoring-Management Tests", () => {
    const createConfig = (gameMode: string): MatchConfig =>
        MatchConfig.create({ gameMode });

    describe("ScoringRuleService Test", () => {

        describe("Possible scores", () => {
            test("SI/SO score config", () => {
                const scores = ScoringRuleService.allScores;

                assert(scores.has(0));
                assert(scores.has(177));
                assert(!scores.has(178));
                assert(scores.has(180));
            });

            test("DI/DO score config", () => {
                const scores = ScoringRuleService.allScoresWithDouble;

                assert(scores.has(2));
                assert(scores.has(50));
                assert(scores.has(170));
                assert(!scores.has(171));
                assert(!scores.has(180));
            });

            test("MI/MO score config", () => {
                const scores = ScoringRuleService.allScoresWithMaster;

                assert(scores.has(180));
                assert(scores.has(177));
                assert(scores.has(171));
                assert(!scores.has(179));
            });
        });

        describe("calculateRemainingScore", () => {
            test("returns remaining score for a valid normal throw", () => {
                const config = createConfig("BO5 Sets-BO3 Legs-SISO-501");

                const result = ScoringRuleService.calculateRemainingScore(
                    config,
                    60,
                    501,
                    3
                );

                assert.equal(result, 441);
            });

            test("returns remaining score for a zero score", () => {
                const config = createConfig("BO5 Sets-BO3 Legs-SISO-501");

                const result = ScoringRuleService.calculateRemainingScore(
                    config,
                    0,
                    501,
                    3
                );

                assert.equal(result, 501);
            });

            test("returns null for an impossible score", () => {
                const config = createConfig("BO5 Sets-BO3 Legs-SISO-501");

                const result = ScoringRuleService.calculateRemainingScore(
                    config,
                    178,
                    501,
                    3
                );

                assert.equal(result, null);
            });

            test("returns null when score exceeds remaining score", () => {
                const config = createConfig("BO5 Sets-BO3 Legs-SISO-501");

                const result = ScoringRuleService.calculateRemainingScore(
                    config,
                    60,
                    40,
                    3
                );

                assert.equal(result, null);
            });

            test("returns null for a negative score", () => {
                const config = createConfig("BO5 Sets-BO3 Legs-SISO-501");

                const result = ScoringRuleService.calculateRemainingScore(
                    config,
                    -1,
                    501,
                    3
                );

                assert.equal(result, null);
            });

            test("returns null for a score above 180", () => {
                const config = createConfig("BO5 Sets-BO3 Legs-SISO-501");

                const result = ScoringRuleService.calculateRemainingScore(
                    config,
                    181,
                    501,
                    3
                );

                assert.equal(result, null);
            });

            test("returns null for a non-integer score", () => {
                const config = createConfig("BO5 Sets-BO3 Legs-SISO-501");

                const result = ScoringRuleService.calculateRemainingScore(
                    config,
                    20.5,
                    501,
                    3
                );

                assert.equal(result, null);
            });

            test("uses the remaining score when isRest is true", () => {
                const config = createConfig("BO5 Sets-BO3 Legs-SISO-501");

                const result = ScoringRuleService.calculateRemainingScore(
                    config,
                    441,
                    501,
                    3,
                    true
                );

                assert.equal(result, 441);
            });

            test("remaining score when isRest is true and rest score is bigger then start score", () => {
                const config = createConfig("BO5 Sets-BO3 Legs-SISO-501");

                const result = ScoringRuleService.calculateRemainingScore(
                    config,
                    551,
                    501,
                    3,
                    true
                );

                assert.equal(result, null);
            });

            test("remaining score when isRest is true and rest score is less then 0", () => {
                const config = createConfig("BO5 Sets-BO3 Legs-SISO-501");

                const result = ScoringRuleService.calculateRemainingScore(
                    config,
                    -10,
                    30,
                    3,
                    true
                );

                assert.equal(result, null);
            });

            test("mid-leg scores", () => {
                assert.equal(ScoringRuleService.calculateRemainingScore(createConfig(SISO), 60, 200, 3), 140);
                assert.equal(ScoringRuleService.calculateRemainingScore(createConfig(SISO), 0, 100, 3), 100);
                assert.equal(ScoringRuleService.calculateRemainingScore(createConfig(SISO), 179, 300, 3), null);
            });

            test("leaving 1 is only allowed with single out", () => {
                assert.equal(ScoringRuleService.calculateRemainingScore(createConfig(SISO), 40, 41, 3), 1);
                assert.equal(ScoringRuleService.calculateRemainingScore(createConfig(SIDO), 40, 41, 3), null);
                assert.equal(ScoringRuleService.calculateRemainingScore(createConfig(SIMO), 40, 41, 3), null);
                assert.equal(ScoringRuleService.calculateRemainingScore(createConfig(SIDO), 39, 41, 3), 2);
            });

            test("isRest: impossible resulting score", () => {
                // 501 - 322 = 179 thrown
                assert.equal(ScoringRuleService.calculateRemainingScore(createConfig(SISO), 322, 501, 3, true), null);
            });

            test("isRest: rest 0 is validated as a checkout", () => {
                assert.equal(ScoringRuleService.calculateRemainingScore(createConfig(SIDO), 0, 60, 1, true), null);
                assert.equal(ScoringRuleService.calculateRemainingScore(createConfig(SIDO), 0, 60, 2, true), 0);
            });
        });

        describe("Start mode validation", () => {
            test("accepts a valid SI start score", () => {
                const config = createConfig("BO5 Sets-BO3 Legs-SISO-501");

                const result = ScoringRuleService.calculateRemainingScore(
                    config,
                    60,
                    501,
                    3
                );

                assert.equal(result, 441);
            });

            test("accepts a valid DI start score", () => {
                const config = createConfig("BO5 Sets-BO3 Legs-DIDO-501");

                const result = ScoringRuleService.calculateRemainingScore(
                    config,
                    40,
                    501,
                    3
                );

                assert.equal(result, 461);
            });

            test("rejects an invalid DI start score", () => {
                const config = createConfig("BO5 Sets-BO3 Legs-DIDO-501");

                const result = ScoringRuleService.calculateRemainingScore(
                    config,
                    1,
                    501,
                    3
                );

                assert.equal(result, null);
            });

            test("accepts a valid MI start score", () => {
                const config = createConfig("BO5 Sets-BO3 Legs-MIMO-501");

                const result = ScoringRuleService.calculateRemainingScore(
                    config,
                    60,
                    501,
                    3
                );

                assert.equal(result, 441);
            });

            test("rejects an invalid MI start score", () => {
                const config = createConfig("BO5 Sets-BO3 Legs-MIMO-501");

                const result = ScoringRuleService.calculateRemainingScore(
                    config,
                    1,
                    501,
                    3
                );

                assert.equal(result, null);
            });
        });

        describe("Checkout validation", () => {
            test("accepts a valid SO checkout", () => {
                const config = createConfig("BO5 Sets-BO3 Legs-SISO-40");

                const result = ScoringRuleService.calculateRemainingScore(
                    config,
                    40,
                    40,
                    3
                );

                assert.equal(result, 0);
            });

            test("accepts a valid DO checkout", () => {
                const config = createConfig("BO5 Sets-BO3 Legs-SIDO-40");

                const result = ScoringRuleService.calculateRemainingScore(
                    config,
                    40,
                    40,
                    3
                );

                assert.equal(result, 0);
            });

            test("rejects an invalid DO checkout rest", () => {
                const config = createConfig("BO5 Sets-BO3 Legs-SIDO-41");

                const result = ScoringRuleService.calculateRemainingScore(
                    config,
                    40,
                    41,
                    3
                );

                assert.equal(result, null);
            });

            test("accepts a valid MO checkout", () => {
                const config = createConfig("BO5 Sets-BO3 Legs-SIMO-60");

                const result = ScoringRuleService.calculateRemainingScore(
                    config,
                    60,
                    60,
                    3
                );

                assert.equal(result, 0);
            });

            test("rejects an invalid MO checkout rest", () => {
                const config = createConfig("BO5 Sets-BO3 Legs-SIMO-41");

                const result = ScoringRuleService.calculateRemainingScore(
                    config,
                    40,
                    41,
                    3
                );

                assert.equal(result, null);
            });
        });


        const isSubset = (a: Set<number>, b: Set<number>): boolean =>
            [...a].every(value => b.has(value));

        describe("Score sets", () => {
            test("SI/SO: impossible 3-dart scores", () => {
                for (const score of [163, 166, 169, 172, 173, 175, 176, 178, 179]) {
                    assert(!ScoringRuleService.allScores.has(score), `${score} should be impossible`);
                }
            });

            test("one-dart scores per mode", () => {
                const S = ScoringRuleService;

                assert(S.oneDartScores.has(25) && !S.oneDartScores.has(61));
                assert(S.oneDartScoresWithDouble.has(40) && S.oneDartScoresWithDouble.has(50));
                assert(!S.oneDartScoresWithDouble.has(60));
                assert(S.oneDartScoresWithMaster.has(60) && !S.oneDartScoresWithMaster.has(25));
            });

            test("DI/DO two-dart maximum is 110", () => {
                assert(ScoringRuleService.twoDartScoresWithDouble.has(110));
                assert(!ScoringRuleService.twoDartScoresWithDouble.has(111));
            });

            test("set relations hold in every mode", () => {
                const S = ScoringRuleService;

                assert(isSubset(S.oneDartScores, S.twoDartScores));
                assert(isSubset(S.twoDartScores, S.threeDartScores));
                assert(isSubset(S.oneDartScoresWithDouble, S.twoDartScoresWithDouble));
                assert(isSubset(S.twoDartScoresWithDouble, S.threeDartScoresWithDouble));
                assert(isSubset(S.oneDartScoresWithMaster, S.twoDartScoresWithMaster));
                assert(isSubset(S.twoDartScoresWithMaster, S.threeDartScoresWithMaster));
                assert(isSubset(S.allScoresWithDouble, S.allScoresWithMaster));
                assert(isSubset(S.allScoresWithMaster, S.allScores));
                assert.deepEqual(S.allScores, S.threeDartScores);
            });
        });

        describe("Checkout validation with usedDarts", () => {
            test("SO checkout depends on used darts", () => {
                const config = createConfig(SISO);

                assert.equal(ScoringRuleService.calculateRemainingScore(config, 61, 61, 1), null);
                assert.equal(ScoringRuleService.calculateRemainingScore(config, 61, 61, 2), 0);
            });

            test("DO checkout needs a double and depends on used darts", () => {
                const config = createConfig(SIDO);

                assert.equal(ScoringRuleService.calculateRemainingScore(config, 40, 40, 1), 0);
                assert.equal(ScoringRuleService.calculateRemainingScore(config, 60, 60, 1), null);
                assert.equal(ScoringRuleService.calculateRemainingScore(config, 60, 60, 2), 0);
                assert.equal(ScoringRuleService.calculateRemainingScore(config, 170, 170, 2), null);
                assert.equal(ScoringRuleService.calculateRemainingScore(config, 170, 170, 3), 0);
                assert.equal(ScoringRuleService.calculateRemainingScore(config, 171, 171, 3), null);
            });

            test("MO checkout needs a double, triple or bull", () => {
                const config = createConfig(SIMO);

                assert.equal(ScoringRuleService.calculateRemainingScore(config, 60, 60, 1), 0);
                assert.equal(ScoringRuleService.calculateRemainingScore(config, 25, 25, 1), null);
                assert.equal(ScoringRuleService.calculateRemainingScore(config, 179, 179, 3), null);
            });

            test("returns null for an invalid number of used darts", () => {
                assert.equal(ScoringRuleService.calculateRemainingScore(createConfig(SISO), 40, 40, 0), null);
                assert.equal(ScoringRuleService.calculateRemainingScore(createConfig(SISO), 40, 40, 4), null);
            });


        });

        describe("checkableIn", () => {
            test("SO", () => {
                const config = createConfig(SISO);

                assert.equal(ScoringRuleService.checkableIn(60, config), 1);
                assert.equal(ScoringRuleService.checkableIn(61, config), 2);
                assert.equal(ScoringRuleService.checkableIn(121, config), 3);
                assert.equal(ScoringRuleService.checkableIn(179, config), -1);
            });

            test("DO", () => {
                const config = createConfig(SIDO);

                assert.equal(ScoringRuleService.checkableIn(40, config), 1);
                assert.equal(ScoringRuleService.checkableIn(60, config), 2);
                assert.equal(ScoringRuleService.checkableIn(110, config), 2);
                assert.equal(ScoringRuleService.checkableIn(170, config), 3);
                assert.equal(ScoringRuleService.checkableIn(159, config), -1);
                assert.equal(ScoringRuleService.checkableIn(171, config), -1);
            });

            test("MO", () => {
                const config = createConfig(SIMO);

                assert.equal(ScoringRuleService.checkableIn(60, config), 1);
                assert.equal(ScoringRuleService.checkableIn(120, config), 2);
                assert.equal(ScoringRuleService.checkableIn(180, config), 3);
                assert.equal(ScoringRuleService.checkableIn(179, config), -1);
            });
        });

        describe("Bogey numbers", () => {
            test("SO: exactly the impossible 3-dart scores", () => {
                assert.deepEqual(
                    ScoringRuleService.singleBogeyNumbers,
                    new Set([163, 166, 169, 172, 173, 175, 176, 178, 179])
                );
            });

            test("DO: isBogey", () => {
                const config = createConfig(SIDO);

                for (const score of [1, 159, 162, 163, 165, 166, 168, 169, 171, 180]) {
                    assert(ScoringRuleService.isBogey(score, config), `${score} should be a bogey`);
                }
                for (const score of [2, 40, 160, 161, 164, 167, 170]) {
                    assert(!ScoringRuleService.isBogey(score, config), `${score} should not be a bogey`);
                }
            });

            test("MO: isBogey", () => {
                const config = createConfig(SIMO);

                assert(ScoringRuleService.isBogey(1, config));
                assert(ScoringRuleService.isBogey(179, config));
                assert(!ScoringRuleService.isBogey(171, config));
                assert(!ScoringRuleService.isBogey(180, config));
            });

            test("a bogey is never checkable", () => {
                for (const mode of [SISO, SIDO, SIMO]) {
                    const config = createConfig(mode);

                    for (let score = 1; score <= 180; score++) {
                        assert.equal(
                            ScoringRuleService.isBogey(score, config),
                            ScoringRuleService.checkableIn(score, config) === -1,
                            `${mode}: mismatch at ${score}`
                        );
                    }
                }
            });
        });
    });

    describe("Leg", () => {
        const participantA = "participant-A" as ParticipantId;
        const participantB = "participant-B" as ParticipantId;
        const matchId = "match-1" as MatchId;
        const config = createConfig(SISO);

        const rules = {
            evaluateVisit: () => "OK" as const
        };

        function createLeg() {
            return Leg.create({
                matchId,
                legNumber: 1,
                matchConfig: config,
                startingParticipant: participantA,
                participantA,
                participantB,
                rules
            });
        }

        test("creates a leg with the correct initial state", () => {
            const leg = createLeg();

            assert.equal(leg.matchId, matchId);
            assert.equal(leg.legNumber, 1);
            assert.equal(leg._legStatus, LegStatus.RUNNING);
            assert.equal(leg._outcome, null);
            assert.deepEqual(leg._visits, []);
            assert.equal(leg._currentParticipant, participantA);
        });

        test("rejects an invalid leg number", () => {
            assert.throws(
                () => Leg.create({
                    matchId,
                    legNumber: 0,
                    matchConfig: config,
                    startingParticipant: participantA,
                    participantA,
                    participantB,
                    rules
                }),
                { name: "Error" }
            );
        });

        test("rejects a starting participant who is not part of the leg", () => {
            assert.throws(
                () => Leg.create({
                    matchId,
                    legNumber: 1,
                    matchConfig: config,
                    startingParticipant: "participant-C" as ParticipantId,
                    participantA,
                    participantB,
                    rules
                }),
                {
                    name: "Error"
                }
            );
        });

        test("changes the starting participant", () => {
            const leg = createLeg();

            leg.changeStartingParticipant();

            assert.equal(leg.startingParticipant, participantB);

            leg.changeStartingParticipant();

            assert.equal(leg.startingParticipant, participantA);
        });

        test("alternates the current participant after each visit", () => {
            const leg = createLeg();

            assert.equal(leg._currentParticipant, participantA);

            leg.recordVisit({ score: 20 });

            assert.equal(leg._currentParticipant, participantB);

            leg.recordVisit({ score: 20 });

            assert.equal(leg._currentParticipant, participantA);
        });

        test("records a visit and updates the remaining score", () => {
            const leg = createLeg();
            const startScore = Leg.calcStartScore(config);

            leg.recordVisit({ score: 20 });

            assert.equal(leg._visits.length, 1);
            assert.equal(leg._visits[0].participantId, participantA);
            assert.equal(leg._visits[0].score, 20);
            assert.equal(leg.remainingFor(participantA), startScore - 20);
            assert.equal(leg.remainingFor(participantB), startScore);
        });

        test("emits a VisitRecorded event", () => {
            const leg = createLeg();

            leg.recordVisit({ score: 20 });

            const events = leg.pullDomainEvents();

            assert.equal(events.length, 1);
            assert.equal(events[0].type, "VisitRecorded");
        });

        test("clears domain events after pulling them", () => {
            const leg = createLeg();

            leg.recordVisit({ score: 20 });

            leg.pullDomainEvents();

            assert.deepEqual(leg.pullDomainEvents(), []);
        });

        test("finishes the leg after a checkout", () => {
            const leg = createLeg();
            const startScore = Leg.calcStartScore(config);

            leg.recordVisit({ score: 180, dartsUsed: 3 }); //p1
            leg.recordVisit({ score: 180, dartsUsed: 3 });
            leg.recordVisit({ score: 180, dartsUsed: 3 }); //p1
            leg.recordVisit({ score: 180, dartsUsed: 3 });
            leg.recordVisit({ score: 141, dartsUsed: 3 }); //p1

            assert.equal(leg._legStatus, LegStatus.FINISHED);
            assert.equal(leg._outcome?.winnerId, participantA);
        });

        test("emits a LegFinished event after a checkout", () => {
            const leg = createLeg();
            const startScore = Leg.calcStartScore(config);


            leg.recordVisit({ score: 180, dartsUsed: 3 }); //p1
            leg.recordVisit({ score: 180, dartsUsed: 3 });
            leg.recordVisit({ score: 180, dartsUsed: 3 }); //p1
            leg.recordVisit({ score: 180, dartsUsed: 3 });
            leg.recordVisit({ score: 141, dartsUsed: 3 }); //p1

            const events = leg.pullDomainEvents();

            assert.deepEqual(
                events.map(event => event.type),
                ["VisitRecorded", "VisitRecorded", "VisitRecorded", "VisitRecorded", "VisitRecorded", "LegFinished"]
            );
        });

        test("does not allow visits after the leg has finished", () => {
            const leg = createLeg();
            const startScore = Leg.calcStartScore(config);

            leg.recordVisit({ score: 180, dartsUsed: 3 }); //p1
            leg.recordVisit({ score: 180, dartsUsed: 3 });
            leg.recordVisit({ score: 180, dartsUsed: 3 }); //p1
            leg.recordVisit({ score: 180, dartsUsed: 3 });
            leg.recordVisit({ score: 141, dartsUsed: 3 }); //p1

            assert.throws(
                () => leg.recordVisit({ score: 20 }),
                {
                    name: "Error"
                }
            );
        });
    });



    describe("Visit", () => {
        const participantId = "participant-A" as ParticipantId;

        test("creates a visit with the correct properties", () => {
            const visit = Visit.create({
                visitNumber: 1,
                participantId,
                score: 60,
                remainingScore: 441,
                bust: false
            });

            assert.equal(visit.visitNumber, 1);
            assert.equal(visit.participantId, participantId);
            assert.equal(visit.score, 60);
            assert.equal(visit.remainingScore, 441);
            assert.equal(visit.bust, false);
        });

        test("rejects an invalid visit number", () => {
            assert.throws(
                () => Visit.create({
                    visitNumber: 0,
                    participantId,
                    score: 60,
                    remainingScore: 441,
                    bust: false
                }),
                { name: "Error" }
            );
        });

        test("rejects a negative remaining score", () => {
            assert.throws(
                () => Visit.create({
                    visitNumber: 1,
                    participantId,
                    score: 60,
                    remainingScore: -1,
                    bust: false
                }),
                { name: "Error" }
            );
        });
    });
})