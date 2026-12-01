<template>

    <MatchPopup :visible="showMatchPopup" :match-id="selectedMatchId" @close="closeMatchPopup" />

    <LoadingOverlay
        :visible="showWinnerOverlay"
        :loading="false"
        :question="true"
        :text="winnerQuestion"
        :question-button1="winnerButton1"
        :question-button2="winnerButton2"
        @question1="selectWinner(matchPlayerA)"
        @question2="selectWinner(matchPlayerB)"
    />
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
import LoadingOverlay from '../molecules/LoadingOverlay.vue';
import MatchPopup from '../molecules/MatchPopup.vue';

export default {
    name: "TournamentResultsUnit",

    components: {
        BaseTable,
        LoadingOverlay,
        MatchPopup
    },

    data() {
        return {
            showWinnerOverlay: false,
            selectedMatch: null,
            matchPlayerA: null,
            matchPlayerB: null,
            showMatchPopup: false,
            selectedMatchId: null
        };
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

        winnerQuestion() {
            return this.selectedMatch
                ? `Who won the match between ${this.matchPlayerA.name} and ${this.matchPlayerB.name}?`
                : '';
        },

        winnerButton1() {
            return this.matchPlayerA?.name || 'Player A';
        },

        winnerButton2() {
            return this.matchPlayerB?.name || 'Player B';
        },

        participantMap() { 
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

        closeMatchPopup() {
            this.showMatchPopup = false;
            this.selectedMatchId = null;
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
                const match = value.row;

                this.matchPlayerA = this.getParticipant(
                    match.playerIdA,
                    match.participantIdA
                );

                this.matchPlayerB = this.getParticipant(
                    match.playerIdB,
                    match.participantIdB
                );

                if (!this.matchPlayerA || !this.matchPlayerB) {
                    console.warn('Cannot select winner: participants are missing.');
                    return;
                }

                this.selectedMatch = match;
                this.showWinnerOverlay = true;
            } else {
                console.log("unknown event", value);
            }
        },

        selectWinner(winner) {
            if (!this.selectedMatch || !winner) return;

            this.$emit('match-action', {
                action: 'set-winner',
                stageType: this.selectedMatch.stageType,
                stageName: this.selectedMatch.stageName,
                match: this.selectedMatch,
                winner
            });

            this.closeWinnerOverlay();
        },

        closeWinnerOverlay() {
            this.showWinnerOverlay = false;
            this.selectedMatch = null;
            this.matchPlayerA = null;
            this.matchPlayerB = null;
        },

        handleRowClick(row) {
            console.log(row);
            if (row.done) {
                this.selectedMatchId = row.matchId;
                 this.showMatchPopup = true;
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