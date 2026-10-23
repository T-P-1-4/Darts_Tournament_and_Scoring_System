import { describe, test } from "node:test";
import assert from "node:assert/strict";

import {  
  Leg,
  ScoringRuleService,
  MatchConfig


 } from "../dist/index.js";

describe("Scoring-Management Tests", () => {

   describe("ScoringRuleService Test", () => {
    const createConfig = (gameMode: string): MatchConfig =>
        MatchConfig.create({ gameMode });

        describe("Possible scores", () => {
            test("SI/SO score config", () => {
                const scores = ScoringRuleService.allScores;

                assert(scores.has(0));
                assert(scores.has(177));
                assert(!scores.has(178));
                assert(scores.has(180));
            });

            test("DI/DO score config", () => {
                const scores = ScoringRuleService.doubleScores;

                assert(scores.has(2));
                assert(scores.has(50));
                assert(scores.has(170));
                assert(!scores.has(171));
                assert(!scores.has(180));
            });

            test("MI/MO score config", () => {
                const scores = ScoringRuleService.masterScores;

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
                    501
                );

                assert.equal(result, 441);
            });

            test("returns remaining score for a zero score", () => {
                const config = createConfig("BO5 Sets-BO3 Legs-SISO-501");

                const result = ScoringRuleService.calculateRemainingScore(
                    config,
                    0,
                    501
                );

                assert.equal(result, 501);
            });

            test("returns null for an impossible score", () => {
                const config = createConfig("BO5 Sets-BO3 Legs-SISO-501");

                const result = ScoringRuleService.calculateRemainingScore(
                    config,
                    178,
                    501
                );

                assert.equal(result, null);
            });

            test("returns null when score exceeds remaining score", () => {
                const config = createConfig("BO5 Sets-BO3 Legs-SISO-501");

                const result = ScoringRuleService.calculateRemainingScore(
                    config,
                    60,
                    40
                );

                assert.equal(result, null);
            });

            test("returns null for a negative score", () => {
                const config = createConfig("BO5 Sets-BO3 Legs-SISO-501");

                const result = ScoringRuleService.calculateRemainingScore(
                    config,
                    -1,
                    501
                );

                assert.equal(result, null);
            });

            test("returns null for a score above 180", () => {
                const config = createConfig("BO5 Sets-BO3 Legs-SISO-501");

                const result = ScoringRuleService.calculateRemainingScore(
                    config,
                    181,
                    501
                );

                assert.equal(result, null);
            });

            test("returns null for a non-integer score", () => {
                const config = createConfig("BO5 Sets-BO3 Legs-SISO-501");

                const result = ScoringRuleService.calculateRemainingScore(
                    config,
                    20.5,
                    501
                );

                assert.equal(result, null);
            });

            test("uses the remaining score when isRest is true", () => {
                const config = createConfig("BO5 Sets-BO3 Legs-SISO-501");

                const result = ScoringRuleService.calculateRemainingScore(
                    config,
                    441,
                    501,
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
                    true
                );

                assert.equal(result, null);
            });
        });

        describe("Start mode validation", () => {
            test("accepts a valid SI start score", () => {
                const config = createConfig("BO5 Sets-BO3 Legs-SISO-501");

                const result = ScoringRuleService.calculateRemainingScore(
                    config,
                    60,
                    501
                );

                assert.equal(result, 441);
            });

            test("accepts a valid DI start score", () => {
                const config = createConfig("BO5 Sets-BO3 Legs-DIDO-501");

                const result = ScoringRuleService.calculateRemainingScore(
                    config,
                    40,
                    501
                );

                assert.equal(result, 461);
            });

            test("rejects an invalid DI start score", () => {
                const config = createConfig("BO5 Sets-BO3 Legs-DIDO-501");

                const result = ScoringRuleService.calculateRemainingScore(
                    config,
                    1,
                    501
                );

                assert.equal(result, null);
            });

            test("accepts a valid MI start score", () => {
                const config = createConfig("BO5 Sets-BO3 Legs-MIMO-501");

                const result = ScoringRuleService.calculateRemainingScore(
                    config,
                    60,
                    501
                );

                assert.equal(result, 441);
            });

            test("rejects an invalid MI start score", () => {
                const config = createConfig("BO5 Sets-BO3 Legs-MIMO-501");

                const result = ScoringRuleService.calculateRemainingScore(
                    config,
                    1,
                    501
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
                    40
                );

                assert.equal(result, 0);
            });

            test("accepts a valid DO checkout", () => {
                const config = createConfig("BO5 Sets-BO3 Legs-SIDO-40");

                const result = ScoringRuleService.calculateRemainingScore(
                    config,
                    40,
                    40
                );

                assert.equal(result, 0);
            });

            test("rejects an invalid DO checkout rest", () => {
                const config = createConfig("BO5 Sets-BO3 Legs-SIDO-41");

                const result = ScoringRuleService.calculateRemainingScore(
                    config,
                    40,
                    41
                );

                assert.equal(result, null);
            });

            test("accepts a valid MO checkout", () => {
                const config = createConfig("BO5 Sets-BO3 Legs-SIMO-60");

                const result = ScoringRuleService.calculateRemainingScore(
                    config,
                    60,
                    60
                );

                assert.equal(result, 0);
            });

            test("rejects an invalid MO checkout rest", () => {
                const config = createConfig("BO5 Sets-BO3 Legs-SIMO-41");

                const result = ScoringRuleService.calculateRemainingScore(
                    config,
                    40,
                    41
                );

                assert.equal(result, null);
            });
        });

        
    
    });
})