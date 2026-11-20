
<template>
    <div class="wrapper">

        <template v-if="stageData.groupStage">

            <h3 class="table-title" v-if="showActions">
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
                    :row-click="clickableRows"
                    @row-action="handleMatchAction"
                    @row-click="handleRowClick"
                />

            </div>

        </template>

        <template v-if="stageData.KOStage">

            <h3 class="table-title" v-if="showActions">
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
                    :row-click="clickableRows"
                    @row-action="handleMatchAction"
                    @row-click="handleRowClick"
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
        stageData: {
            type: Object,
            required: true,
            default: () => ({
                groupStage: {},
                KOStage: {}
            })
        },

        participants: {
            type: Array,
            required: true,
            default: () => []
        },

        showActions: {
            type: Boolean,
            default: false
        },

        clickableRows: {
            type: Boolean,
            default: false,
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
                    matchId: match.matchId,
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
            else{
                console.log("unknowen event", value);
            }

        },

        handleRowClick(row) {
            console.log(row);
            if (row.done) {
                // TODO forward to stats page of game
                console.log("Rout to match with Id ", row.matchId);
            }
            else {
                console.log("match not done yet, no routing to stats");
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
