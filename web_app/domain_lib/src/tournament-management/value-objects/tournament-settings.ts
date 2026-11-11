import { MatchConfig } from '../../shared/value-objects/match-config.js';
import type { TournamentSettingsSnapshot } from '../contracts/tournament-snapshot.js';

// Host creates the settings, group size and match lengt 
// TODO add custom configs for late stages in KO e.g. BO7 semifinal and BO9 final
export class TournamentSettings {
    private constructor(
        readonly groupSize: number,
        readonly groupMatchConfig: MatchConfig,
        readonly koMatchConfig: MatchConfig,
    ) { }

    static create(input: {
        groupSize: number;
        groupMatchConfig: MatchConfig;
        koMatchConfig: MatchConfig;
    }): TournamentSettings {
        if (!Number.isInteger(input.groupSize) || input.groupSize < 2) {
            throw new Error('groupSize must be an integer >= 2');
        }
        return new TournamentSettings(input.groupSize, input.groupMatchConfig, input.koMatchConfig);
    }

    static default(): TournamentSettings {
        return TournamentSettings.create({
            groupSize: 4,
            groupMatchConfig: MatchConfig.create({ gameMode: 'BO1 Sets-BO3 Legs-SIDO-501' }),
            koMatchConfig: MatchConfig.create({ gameMode: 'BO1 Sets-BO5 Legs-SIDO-501' }),
        });
    }

    static restore(s: TournamentSettingsSnapshot): TournamentSettings {
        return TournamentSettings.create({
            groupSize: s.groupSize,
            groupMatchConfig: MatchConfig.create({ gameMode: s.groupGameMode }),
            koMatchConfig: MatchConfig.create({ gameMode: s.koGameMode }),
        });
    }

    toSnapshot(): TournamentSettingsSnapshot {
        return {
            groupSize: this.groupSize,
            groupGameMode: this.groupMatchConfig.gameMode,
            koGameMode: this.koMatchConfig.gameMode,
        };
    }
}