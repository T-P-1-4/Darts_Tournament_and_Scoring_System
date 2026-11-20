<template>
    <div class="wrapper">

        <h3 class="title">
            Knockout Overview
        </h3>

        <BaseDropdown
            v-if="roundOptions.length > 0"
            :options="roundOptions"
            :selected-index="selectedRoundIndex"
            name="round"
            @change="handleRoundChange"
        />

        <TournamentResultsUnit
            v-if="selectedKOData"
            :stage-data="selectedKOData"
            :participants="participants"
            :show-actions="false"
            :clickable-rows="clickableRows"
            @match-action="handleMatchAction"
        />

        <p v-else class="empty-message">
            No knockout rounds available.
        </p>

    </div>
</template>

<script>
import BaseDropdown from '../atoms/BaseDropdown.vue';
import TournamentResultsUnit from './TournamentResultsUnit.vue';

export default {
    name: "TournamentKOOverview",

    components: {
        BaseDropdown,
        TournamentResultsUnit
    },

    props: {

        stageData: {
            type: Object,
            required: true,
            default: () => ({
                KOStage: {}
            })
        },

        participants: {
            type: Array,
            required: true,
            default: () => []
        },

        clickableRows: {
            type: Boolean,
            default: false
        }

    },

    emits: ['match-action'],

    data() {
        return {
            // 0 all rounds
            // 1-n each round
            selectedRoundIndex: 0
        };
    },

    computed: {

        roundEntries() {
            return Object.entries(
                this.stageData?.KOStage || {}
            );
        },

        roundOptions() {
            return [
                'All Knockout Rounds',
                ...this.roundEntries.map(([roundName]) =>
                    this.formatRoundName(roundName)
                )
            ];
        },

        selectedKOData() {
            if (this.selectedRoundIndex === 0) {
                if (this.roundEntries.length === 0) {
                    return null;
                }

                return {
                    KOStage: this.stageData.KOStage
                };
            }

            const selectedRound = this.roundEntries[
                this.selectedRoundIndex - 1
            ];

            if (!selectedRound) {
                return null;
            }

            const [roundName, matches] = selectedRound;

            return {
                KOStage: {
                    [roundName]: matches
                }
            };
        }

    },

    watch: {
        roundEntries() {
            if (this.selectedRoundIndex > this.roundEntries.length) {
                this.selectedRoundIndex = 0;
            }
        }
    },

    methods: {

        handleRoundChange(value) {
            this.selectedRoundIndex = value.selectedIndex;
        },

        formatRoundName(name) {

            const names = {
                roundOf1024: 'Round of 1024',
                roundOf512: 'Round of 512',
                roundOf256: 'Round of 256',
                roundOf128: 'Round of 128',
                roundOf64: 'Round of 64',
                roundOf32: 'Round of 32',
                roundOf16: 'Round of 16',
                quarterfinal: 'Quarterfinals',
                semifinal: 'Semifinals',
                final: 'Final'
            };

            return names[name] || name
                .replace(/([A-Z])/g, ' $1')
                .replace(/^./, char => char.toUpperCase());
        },

        handleMatchAction(value) {

            if (value.action === 'edit') {

                this.$emit('match-action', {
                    action: 'edit',
                    stageType: value.row.stageType,
                    stageName: value.row.stageName,
                    match: value.row
                });

            } else {
                console.log("unknown event", value);
            }

        }

    }

};
</script>

<style scoped>

.wrapper {
    width: 100%;
    display: flex;
    flex-direction: column;
    box-sizing: border-box;
    gap: 16px;
}

.title {
    margin-bottom: 4px;
}

.empty-message {
    text-align: center;
    opacity: 0.7;
}

</style>