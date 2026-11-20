
<template>
    <div class="wrapper">

        <template v-if="stageData.groupStage">

            <h3 class="table-title">
                Group Stage
            </h3>

            <div
                v-for="(matches, groupName) in stageData.groupStage"
                :key="groupName"
                class="stage-section"
            >
                <h4 class="stage-title">
                    {{ formatStageName(groupName) }}
                </h4>

                <BaseTable
                    :columns="matchColumns"
                    :rows="getMatchRows(matches, 'groupStage', groupName)"
                    @row-action="handleMatchAction"
                />

            </div>

        </template>

        <template v-if="stageData.KOStage">

            <h3 class="table-title">
                Knockout Stage
            </h3>

            <div
                v-for="(matches, roundName) in stageData.KOStage"
                :key="roundName"
                class="stage-section"
            >
                <h4 class="stage-title">
                    {{ formatStageName(roundName) }}
                </h4>

                <BaseTable
                    :columns="matchColumns"
                    :rows="getMatchRows(matches, 'KOStage', roundName)"
                    @row-action="handleMatchAction"
                />

            </div>

        </template>

    </div>
</template>

<script>
import BaseTable from '../atoms/BaseTable.vue';

export default {
    name: "TournamentResultsUnit",

    components: {
        BaseTable
    },

    props: {
        // Complete tournament stage data
        stageData: {
            type: Object,
            required: true,
            default: () => ({
                groupStage: {
                    group1: [
                        {
                            playerIdA: 1,
                            participantIdA: 101,
                            avgA: 34.2,
                            playerIdB: 2,
                            participantIdB: 102,
                            avgB: 45.3,
                            result: "3:1",
                            done: true,
                            winner: 1
                        },
                        {
                            playerIdA: 3,
                            participantIdA: 103,
                            avgA: "",
                            playerIdB: 4,
                            participantIdB: 104,
                            avgB: "",
                            result: "",
                            done: false,
                            winner: null
                        }
                    ],

                    group2: [
                        {
                            playerIdA: 5,
                            participantIdA: 105,
                            avgA: 34.2,
                            playerIdB: 6,
                            participantIdB: 106,
                            avgB: 55.2,
                            result: "2:3",
                            done: true,
                            winner: 6
                        }
                    ]
                },

                KOStage: {
                    quarterfinal: [
                        {
                            playerIdA: 1,
                            participantIdA: 101,
                            avgA: 34.2,
                            playerIdB: 5,
                            participantIdB: 105,
                            avgB: 34.2,
                            result: "3:2",
                            done: true,
                            winner: 1
                        }
                    ],

                    semifinal: [],
                    final: []
                }
            })
        },

        // All tournament participants
        participants: {
            type: Array,
            required: true,
            default: () => [
                { playerId: 1, participantId: 101, name: "Player 1" },
                { playerId: 2, participantId: 102, name: "Player 2" },
                { playerId: 3, participantId: 103, name: "Player 3" },
                { playerId: 4, participantId: 104, name: "Player 4" },
                { playerId: 5, participantId: 105, name: "Player 5" },
                { playerId: 6, participantId: 106, name: "Player 6" }
            ]
        },

        // Enable match actions
        showActions: {
            type: Boolean,
            default: false
        }

    },

    emits: ['match-action'],

    computed: {

        participantMap() { //TODO use real data from backend, lookup for participant or player 
            return new Map(
                this.participants.map(participant => [
                    participant.playerId,
                    participant
                ])
            );
        },

        matchColumns() {

            const columns = [
                { key: "playerA", label: "Player A" },
                { key: "result", label: "Result" },
                { key: "playerB", label: "Player B" },
                
            ];

            if (this.showActions) {
                columns.push({ 
                    key: "status", 
                    label: "Status" 
                });
                columns.push({
                    key: "actions",
                    label: "Actions",
                    type: "button",
                    buttonText: "Edit Result",
                    action: "edit"
                });
            }

            return columns;
        }

    },

    methods: {

        getMatchRows(matches, stageType, stageName) {

            return matches.map((match, index) => {

                const playerA = this.getParticipant(
                    match.playerIdA,
                    match.participantIdA
                );

                const playerB = this.getParticipant(
                    match.playerIdB,
                    match.participantIdB
                );

                return {
                    ...match,

                    matchIndex: index,
                    stageType,
                    stageName,

                    playerA: playerA
                        ? playerA.name + " (Ø" + match.avgA + ")"
                        : 'TBD',

                    playerB: playerB
                        ? playerB.name + " (Ø" + match.avgB + ")"
                        : 'TBD',

                    result: match.result || '-',

                    status: match.done
                        ? 'Finished'
                        : 'Not finished',

                    winnerName: match.winner != null
                        ? this.participantMap.get(match.winner)?.name || 'Unknown'
                        : null
                };

            });

        },

        getParticipant(playerId, participantId) {

            // Prefer participantId, fallback to playerId
            return this.participants.find(participant =>
                participantId != null &&
                participant.participantId === participantId
            ) || this.participantMap.get(playerId) || null;

        },

        formatStageName(name) {

            const names = {
                group1: 'Group 1',
                group2: 'Group 2',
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

            }

        }

    }

};
</script>

<style scoped>

.wrapper {
    width: 100%;
    max-width: 600px;
    margin: 0 auto;
    display: flex;
    flex-direction: column;
    box-sizing: border-box;
}

.table-title {
    margin-bottom: 16px;
}

.stage-section {
    width: 100%;
    margin-bottom: 24px;
}

.stage-title {
    margin-bottom: 12px;
}

</style>
