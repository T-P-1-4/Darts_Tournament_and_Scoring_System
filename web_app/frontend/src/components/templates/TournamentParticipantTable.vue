<template>
    <div class="wrapper">

        <h3 class="table-title" v-if="standings">Tournament Standings</h3>
        <h3 class="table-title" v-else-if="statistics">Tournament Statistics</h3>
        <h3 class="table-title" v-else-if="highlights">Tournament Highlights</h3>
        <h3 class="table-title" v-else>Tournament Participants ({{ participants.length }})</h3>

        <BaseTable
            :columns="tableData.columns"
            :rows="participants"
            :row-click="rowClick"
            @row-click="handleParticipantClick"
        />

    </div>
</template>

<script>
import BaseTable from '../atoms/BaseTable.vue';

export default {
    name: "TournamentParticipantTable",

    components: {
        BaseTable
    },

    props: {
        standings: {
            type: Boolean,
            default: false,
        },
        statistics: {
            type: Boolean,
            default: false,
        },
        highlights: {
            type: Boolean,
            default: false,
        },
        rowClick: {
            type: Boolean,
            default: false,
        },
        tableData: {
            type: Object,
            required: true,
            default: () => ({
                columns: [
                    { key: "number", label: "#" },
                    { key: "name", label: "Participant" }
                ],

                rows: [
                    { playerId: 1, number: 1, name: "eins" },
                    { playerId: 2, number: 2, name: "zwei" },
                    { playerId: 3, number: 3, name: "drei" },
                    { playerId: 4, number: 4, name: "vier" },
                    { playerId: 5, number: 5, name: "fünf" },
                    { playerId: 6, number: 6, name: "sechs" },
                    { playerId: 7, number: 7, name: "sieben" },
                    { playerId: 8, number: 8, name: "acht" }
                ]
            })
        }
    },

    data() {
        return {
            participants: [...this.tableData.rows]
        };
    },

    methods: {
        handleParticipantClick(value) {
            console.log("Selected participant:", value.playerId);

            // TODO open own page of upcoming matches and results of tournament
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
    margin-bottom: 12px;
}

</style>