//used in Match and Tournament-Management
export class MatchConfig {
  private constructor(
    public readonly gameMode: string,
    public readonly legsToWin: number,
    public readonly setsToWin: number
  ) {}

  /**
   * Creates a new Match Configuration out of a String 
   * @params String requireed form 'BO5 Sets-BO3 Legs-SIDO-501',
   */
  static create(params: {
    gameMode: string;
  }): MatchConfig {
    if (params.gameMode === "" || params.gameMode.length === 0) {
      throw new Error(
        "GameMode cant be empty."
      );
    } 
    
    const legsToWin = this.readValueLegsToWin(params.gameMode);
    const setsToWin = this.readValueSetsToWin(params.gameMode);

    if (
      !Number.isInteger(legsToWin) ||
      legsToWin < 1
    ) {
      throw new Error(
        "legsToWin has to be a positive integer."
      );
    }

    if (
      !Number.isInteger(setsToWin) ||
      setsToWin < 1
    ) {
      throw new Error(
        "setsToWin has to be a positive integer."
      );
    }

    return new MatchConfig(
      params.gameMode,
      legsToWin,
      setsToWin
    );
  }

  static readValueLegsToWin(gameMode : String ): number{
    // exmample game mode: 'BO5 Sets-BO3 Legs-SIDO-501';
    var info = gameMode.split("-")[1];
    info = info.replace("Legs", "").replace("BO", "").replace(" ", "").replace("-","");
    return Math.ceil(Number(info) / 2);
  
  }

  static readValueSetsToWin(gameMode : String ): number{
    // exmample game mode: 'BO5 Sets-BO3 Legs-SIDO-501';
    var info = gameMode.split("-")[0];
    info = info.replace("Sets", "").replace("BO", "").replace(" ", "").replace("-","");
    return Math.ceil(Number(info) / 2);
  }

  equals(other: MatchConfig): boolean {
    return (
      this.gameMode === other.gameMode &&
      this.legsToWin === other.legsToWin &&
      this.setsToWin === other.setsToWin
    );
  }
}