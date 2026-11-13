import { MatchConfig } from '../../shared/value-objects/match-config.js';
import type { TournamentSettingsSnapshot } from '../contracts/tournament-snapshot.js';
import { TournamentFormat } from './tournament-format.js';

// Host creates the settings, group size and match lengt 
// TODO add custom configs for late stages in KO e.g. BO7 semifinal and BO9 final
export class TournamentSettings {
    private constructor(
        readonly format: TournamentFormat,
        readonly groupSize: number,
        readonly groupMatchConfig: MatchConfig,
        // true: everybody plays everybody twice in the group stage (return round)
        readonly groupReturnRound: boolean,
        // players advancing from the group stage into the KO stage (only GROUP_KNOCKOUT)
        readonly advancingCount: number,
        readonly koMatchConfig: MatchConfig,
        // true: every match of the tournament has a referee
        readonly useReferee: boolean,
    ) { }

    static create(input: {
        format?: TournamentFormat;
        groupSize: number;
        groupMatchConfig: MatchConfig;
        groupReturnRound?: boolean;
        advancingCount?: number;
        koMatchConfig: MatchConfig;
        useReferee?: boolean;
    }): TournamentSettings {
        if (!Number.isInteger(input.groupSize) || input.groupSize < 2) {
            throw new Error('groupSize must be an integer >= 2');
        }
        const advancingCount = input.advancingCount ?? 4;
        if (!Number.isInteger(advancingCount) || advancingCount < 2) {
            throw new Error('advancingCount must be an integer >= 2');
        }
        return new TournamentSettings(
            input.format ?? TournamentFormat.GROUP_KNOCKOUT,
            input.groupSize,
            input.groupMatchConfig,
            input.groupReturnRound ?? false,
            advancingCount,
            input.koMatchConfig,
            input.useReferee ?? true,
        );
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
            format: s.format,
            groupSize: s.groupSize,
            groupMatchConfig: MatchConfig.create({ gameMode: s.groupGameMode }),
            groupReturnRound: s.groupReturnRound,
            advancingCount: s.advancingCount,
            koMatchConfig: MatchConfig.create({ gameMode: s.koGameMode }),
            useReferee: s.useReferee,
        });
    }

    toSnapshot(): TournamentSettingsSnapshot {
        return {
            format: this.format,
            groupSize: this.groupSize,
            groupGameMode: this.groupMatchConfig.gameMode,
            groupReturnRound: this.groupReturnRound,
            advancingCount: this.advancingCount,
            koGameMode: this.koMatchConfig.gameMode,
            useReferee: this.useReferee,
        };
    }
}