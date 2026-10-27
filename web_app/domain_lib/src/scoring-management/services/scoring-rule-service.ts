import { MatchConfig } from "../../shared/index.js";

type StartMode = "SI" | "DI" | "MI";
type EndMode = "SO" | "DO" | "MO";


export class ScoringRuleService {
  static readonly startModes = ["SI", "DI", "MI"];
  static readonly endModes = ["SO", "DO", "MO"];

  private static readonly calculatedScores = this.calculateAllScores();

  static readonly allScores = this.calculatedScores.allScores;
  static readonly oneDartScores = this.calculatedScores.oneDartScores;
  static readonly twoDartScores = this.calculatedScores.twoDartScores;
  static readonly threeDartScores = this.calculatedScores.threeDartScores;

  private static readonly calculatedDoubleScores = this.calculateAllScoresWithDouble();

  static readonly allScoresWithDouble = this.calculatedDoubleScores.allScores;
  static readonly oneDartScoresWithDouble = this.calculatedDoubleScores.oneDartScores;
  static readonly twoDartScoresWithDouble = this.calculatedDoubleScores.twoDartScores;
  static readonly threeDartScoresWithDouble = this.calculatedDoubleScores.threeDartScores;

  private static readonly calculatedMasterScores = this.calculateAllScoresWithMaster();

  static readonly allScoresWithMaster = this.calculatedMasterScores.allScores;
  static readonly oneDartScoresWithMaster = this.calculatedMasterScores.oneDartScores;
  static readonly twoDartScoresWithMaster = this.calculatedMasterScores.twoDartScores;
  static readonly threeDartScoresWithMaster = this.calculatedMasterScores.threeDartScores;

  static readonly singleBogeyNumbers = this.calculateBogeyNumbers(this.threeDartScores);

  static readonly doubleBogeyNumbers = this.calculateBogeyNumbers(this.threeDartScoresWithDouble);

  static readonly masterBogeyNumbers = this.calculateBogeyNumbers(this.threeDartScoresWithMaster);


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
    usedDarts: number,
    isRest = false
  ): number | null {
    const thrownScore = isRest
      ? currentRest - score
      : score;

    if (!this.isScoreValid(config, thrownScore, currentRest, usedDarts)) {
      return null;
    }

    if ((currentRest - thrownScore < 0) ||
      ((currentRest - thrownScore === 1) &&
        (!config.gameMode.includes("SO"))
      )
    ) {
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
    usedDarts: number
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

    // Checkout
    if (score === currentRest) {
      return this.isValidCheckout(
        score,
        endMode,
        usedDarts
      );
    }

    // start of Leg
    if (currentRest === startScore) {
      return this.isValidStartScore(
        score,
        startMode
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
        return this.allScoresWithDouble.has(score);

      case "MI":
        return this.allScoresWithMaster.has(score);

      default:
        return false;
    }
  }

  private static isValidCheckout(
    score: number,
    mode: EndMode,
    usedDarts: number
  ): boolean {
    switch (mode) {
      case "SO":
        switch (usedDarts) {
          case 1: return this.oneDartScores.has(score);
          case 2: return this.twoDartScores.has(score);
          case 3: return this.threeDartScores.has(score);
        }
        

      case "DO":
        switch (usedDarts) {
          case 1: return this.oneDartScoresWithDouble.has(score);
          case 2: return this.twoDartScoresWithDouble.has(score);
          case 3: return this.threeDartScoresWithDouble.has(score);
        }

      case "MO":
        switch (usedDarts) {
          case 1: return this.oneDartScoresWithMaster.has(score);
          case 2: return this.twoDartScoresWithMaster.has(score);
          case 3: return this.threeDartScoresWithMaster.has(score);
        }

      default:
        return false;
    }
  }

  static checkableIn(score: number, config: MatchConfig): number {
    const parts = config.gameMode.split("-");

    if (parts.length < 4) {
      throw new Error("Invalid game mode configuration.");
    }

    // example BO5 Sets-BO3 Legs-SIDO-501
    const info = parts[2];
    const endMode = info.slice(2, 4) as EndMode;
    switch (endMode) {
      case "SO":
        if (this.oneDartScores.has(score)) {
          return 1;
        } else if (this.twoDartScores.has(score)) {
          return 2;
        } else if (this.threeDartScores.has(score)) {
          return 3;
        }
        return -1;

      case "DO":
        if (this.oneDartScoresWithDouble.has(score)) {
          return 1;
        } else if (this.twoDartScoresWithDouble.has(score)) {
          return 2;
        } else if (this.threeDartScoresWithDouble.has(score)) {
          return 3;
        }
        return -1;

      case "MO":
        if (this.oneDartScoresWithMaster.has(score)) {
          return 1;
        } else if (this.twoDartScoresWithMaster.has(score)) {
          return 2;
        } else if (this.threeDartScoresWithMaster.has(score)) {
          return 3;
        }
        return -1;

      default:
        return -1;
    }

  }

  static isBogey(score: number, config: MatchConfig): boolean {
    const parts = config.gameMode.split("-");

    if (parts.length < 4) {
      throw new Error("Invalid game mode configuration.");
    }

    // example BO5 Sets-BO3 Legs-SIDO-501
    const info = parts[2];
    const endMode = info.slice(2, 4) as EndMode;
    switch (endMode) {
      case "SO":
        return this.singleBogeyNumbers.has(score);
      case "DO":
        return this.doubleBogeyNumbers.has(score);
      case "MO":
        return this.masterBogeyNumbers.has(score);
      default:
        return false;
    }
  }

  private static calculateAllScores(): {
    allScores: Set<number>;
    oneDartScores: Set<number>;
    twoDartScores: Set<number>;
    threeDartScores: Set<number>;
  } {
    const dartScores = new Set<number>([0, 25, 50]);

    for (let segment = 1; segment <= 20; segment++) {
      dartScores.add(segment);       // Single
      dartScores.add(segment * 2);   // Double
      dartScores.add(segment * 3);   // Triple
    }

    const oneDartScores = new Set<number>();
    const twoDartScores = new Set<number>();
    const threeDartScores = new Set<number>();
    const allScores = new Set<number>();

    // 1 Dart
    for (const dart1 of dartScores) {
      if (dart1 <= 180) {
        oneDartScores.add(dart1);
        allScores.add(dart1);
      }
    }

    // 2 Darts
    for (const dart1 of dartScores) {
      for (const dart2 of dartScores) {
        const score = dart1 + dart2;

        if (score <= 180) {
          twoDartScores.add(score);
          allScores.add(score);
        }
      }
    }

    // 3 Darts
    for (const dart1 of dartScores) {
      for (const dart2 of dartScores) {
        for (const dart3 of dartScores) {
          const score = dart1 + dart2 + dart3;

          if (score <= 180) {
            threeDartScores.add(score);
            allScores.add(score);
          }
        }
      }
    }

    return {
      allScores,
      oneDartScores,
      twoDartScores,
      threeDartScores,
    };
  }

  private static calculateAllScoresWithDouble(): {
    allScores: Set<number>;
    oneDartScores: Set<number>;
    twoDartScores: Set<number>;
    threeDartScores: Set<number>;
  } {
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

    const oneDartScores = new Set<number>();
    const twoDartScores = new Set<number>();
    const threeDartScores = new Set<number>();
    const allScores = new Set<number>();

    const hasDouble = (...darts: number[]) =>
      darts.some(dart => doubleScores.has(dart));

    // 1 Dart
    for (const dart1 of dartScores) {
      if (dart1 <= 180 && hasDouble(dart1)) {
        oneDartScores.add(dart1);
        allScores.add(dart1);
      }
    }

    // 2 Darts
    for (const dart1 of dartScores) {
      for (const dart2 of dartScores) {
        const score = dart1 + dart2;

        if (score <= 180 && hasDouble(dart1, dart2)) {
          twoDartScores.add(score);
          allScores.add(score);
        }
      }
    }

    // 3 Darts
    for (const dart1 of dartScores) {
      for (const dart2 of dartScores) {
        for (const dart3 of dartScores) {
          const score = dart1 + dart2 + dart3;

          if (score <= 180 && hasDouble(dart1, dart2, dart3)) {
            threeDartScores.add(score);
            allScores.add(score);
          }
        }
      }
    }

    return {
      allScores,
      oneDartScores,
      twoDartScores,
      threeDartScores,
    };
  }

  private static calculateAllScoresWithMaster(): {
    allScores: Set<number>;
    oneDartScores: Set<number>;
    twoDartScores: Set<number>;
    threeDartScores: Set<number>;
  } {
    const dartScores = new Set<number>([0, 25, 50]);

    for (let segment = 1; segment <= 20; segment++) {
      dartScores.add(segment);       // Single
      dartScores.add(segment * 2);   // Double
      dartScores.add(segment * 3);   // Triple
    }

    // Legal Master segments: Double, Triple, Bullseye
    const masterScores = new Set<number>([50]);

    for (let segment = 1; segment <= 20; segment++) {
      masterScores.add(segment * 2);
      masterScores.add(segment * 3);
    }

    const oneDartScores = new Set<number>();
    const twoDartScores = new Set<number>();
    const threeDartScores = new Set<number>();
    const allScores = new Set<number>();

    const hasMaster = (...darts: number[]) =>
      darts.some(dart => masterScores.has(dart));

    // 1 Dart
    for (const dart1 of dartScores) {
      if (dart1 <= 180 && hasMaster(dart1)) {
        oneDartScores.add(dart1);
        allScores.add(dart1);
      }
    }

    // 2 Darts
    for (const dart1 of dartScores) {
      for (const dart2 of dartScores) {
        const score = dart1 + dart2;

        if (score <= 180 && hasMaster(dart1, dart2)) {
          twoDartScores.add(score);
          allScores.add(score);
        }
      }
    }

    // 3 Darts
    for (const dart1 of dartScores) {
      for (const dart2 of dartScores) {
        for (const dart3 of dartScores) {
          const score = dart1 + dart2 + dart3;

          if (score <= 180 && hasMaster(dart1, dart2, dart3)) {
            threeDartScores.add(score);
            allScores.add(score);
          }
        }
      }
    }

    return {
      allScores,
      oneDartScores,
      twoDartScores,
      threeDartScores,
    };
  }

  private static calculateBogeyNumbers(
    possibleScores: Set<number>
  ): Set<number> {
    const bogeyNumbers = new Set<number>();

    for (let score = 1; score <= 180; score++) {
      if (!possibleScores.has(score)) {
        bogeyNumbers.add(score);
      }
    }

    return bogeyNumbers;
  }

}

