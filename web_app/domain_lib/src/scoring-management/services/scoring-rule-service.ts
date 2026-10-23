import { MatchConfig } from "../../shared/index.js";

type StartMode = "SI" | "DI" | "MI";
type EndMode = "SO" | "DO" | "MO";


export class ScoringRuleService{
    static readonly startModes = ["SI" , "DI" , "MI"];
    static readonly endModes = ["SO" , "DO" , "MO"];
    static readonly allScores = this.calculateAllScores();
    static readonly doubleScores = this.calculateAllScoresWithDouble();
    static readonly masterScores = this.calculateAllScoresWithMaster();

    /**
     * Calculates remainingScore after a score was hit
     * returns null if not valid
     *
     * @param config 
     * @param score score or rest score if isRest is true
     * @param currentRest current rest of player
     * @param isRest true if rest mode is on
     */
    public static calculateRemainingScore(
        config: MatchConfig,
        score: number,
        currentRest: number,
        isRest = false
    ): number | null {
        const thrownScore = isRest
            ? currentRest - score
            : score;

        if (!this.isScoreValid(config, thrownScore, currentRest)) {
            return null;
        }
        
        if ((currentRest - thrownScore < 0) ||
            ((currentRest - thrownScore  === 1 ) &&
            (!config.gameMode.includes("SO"))
            )
        ){
            return null;
        }
        const remainingScore = currentRest - thrownScore;

        return remainingScore;
    }

    /**
     * checks if Score is Valid
     */
    private static isScoreValid(
    config: MatchConfig,
    score: number,
    currentRest: number,
  ): boolean {
    const parts = config.gameMode.split("-");

    if (parts.length < 4) {
      throw new Error("Invalid game mode configuration.");
    }

    // example BO5 Sets-BO3 Legs-SIDO-501
    const info = parts[2];
    const startScore = Number(parts[3]);

    const startMode = info.slice(0, 2) as StartMode;
    const endMode = info.slice(2, 4) as EndMode;

    if (
      !this.startModes.includes(startMode) ||
      !this.endModes.includes(endMode)
    ) {
      throw new Error("Leg rules don't match, can't compute.");
    }

    if (
      !Number.isInteger(score) ||
      score < 0 ||
      score > 180
    ) {
      return false;
    }

    if (
      !Number.isInteger(currentRest) ||
      currentRest < 0
    ) {
      return false;
    }

    // start of Leg
    if (currentRest === startScore) {
      return this.isValidStartScore(
        score,
        startMode
      );
    }

    // Checkout
    if (score === currentRest) {
      return this.isValidCheckout(
        score,
        endMode
      );
    }

    // normal scoring
    return this.allScores.has(score);
  }

  private static isValidStartScore(
    score: number,
    mode: StartMode
  ): boolean {
    switch (mode) {
      case "SI":
        return this.allScores.has(score);

      case "DI":
        return this.doubleScores.has(score);

      case "MI":
        return this.masterScores.has(score);

      default:
        return false;
    }
  }

  private static isValidCheckout(
    score: number,
    mode: EndMode
  ): boolean {
    switch (mode) {
      case "SO":
        return this.allScores.has(score);

      case "DO":
        return this.doubleScores.has(score);

      case "MO":
        return this.masterScores.has(score);

      default:
        return false;
    }
  }

    private static calculateAllScores(): Set<number> {
        const dartScores = new Set<number>([0, 25, 50]);

        for (let segment = 1; segment <= 20; segment++) {
            dartScores.add(segment);       // Single
            dartScores.add(segment * 2);   // Double
            dartScores.add(segment * 3);   // Triple
        }

        const scores = new Set<number>();

        for (const dart1 of dartScores) {
            for (const dart2 of dartScores) {
                for (const dart3 of dartScores) {
                    const score = dart1 + dart2 + dart3;
                    if (score <= 180) {
                        scores.add(score);
                    }
                }
            }
        }
        return scores;
    }

    private static calculateAllScoresWithDouble(): Set<number> {
        const dartScores = new Set<number>([0, 25, 50]);

        for (let segment = 1; segment <= 20; segment++) {
            dartScores.add(segment);       // Single
            dartScores.add(segment * 2);   // Double
            dartScores.add(segment * 3);   // Triple
        }

        const doubleScores = new Set<number>([50]);

        for (let segment = 1; segment <= 20; segment++) {
            doubleScores.add(segment * 2);
        }

        const scores = new Set<number>();

        for (const dart1 of dartScores) {
            for (const dart2 of dartScores) {
                for (const dart3 of dartScores) {
                    //  hit leagal Double 
                    const hasDoubleOut =
                        doubleScores.has(dart1) ||
                        doubleScores.has(dart2) ||
                        doubleScores.has(dart3);

                    if (!hasDoubleOut) {
                        continue;
                    }

                    const score = dart1 + dart2 + dart3;

                    if (score <= 180) {
                        scores.add(score);
                    }
                }
            }
        }
        return scores;
    }

    private static calculateAllScoresWithMaster(): Set<number> {
        const dartScores = new Set<number>([0, 25, 50]);

        for (let segment = 1; segment <= 20; segment++) {
            dartScores.add(segment);       // Single
            dartScores.add(segment * 2);   // Double
            dartScores.add(segment * 3);   // Triple
        }

        // legal Master segments: Double, Triple, Bullseye
        const masterOutScores = new Set<number>([50]);

        for (let segment = 1; segment <= 20; segment++) {
            masterOutScores.add(segment * 2);
            masterOutScores.add(segment * 3);
        }

        const scores = new Set<number>();

        for (const dart1 of dartScores) {
            for (const dart2 of dartScores) {
                for (const dart3 of dartScores) {
                    const hasMasterOut =
                        masterOutScores.has(dart1) ||
                        masterOutScores.has(dart2) ||
                        masterOutScores.has(dart3);

                    if (!hasMasterOut) {
                        continue;
                    }

                    const score = dart1 + dart2 + dart3;

                    if (score <= 180) {
                        scores.add(score);
                    }
                }
            }
        }

        return scores;
    }


}

