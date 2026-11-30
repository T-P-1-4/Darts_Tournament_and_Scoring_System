import { MatchConfig } from '../../shared/value-objects/match-config.js';

export type OutMode = 'S' | 'D' | 'M'; // Single, Double, Master Out

export interface GameRules {
  config: MatchConfig;
  startScore: number;
  outMode: OutMode;
}

export function readGameRules(gameMode: string): GameRules {
  const config = MatchConfig.create({ gameMode });
  const match = /-([SDM])I([SDM])O-(\d+)$/.exec(gameMode);
  if (!match) throw new Error(`Unsupported gameMode: ${gameMode}`);
  return {
    config,
    outMode: match[2] as OutMode,
    startScore: Number(match[3]),
  };
}