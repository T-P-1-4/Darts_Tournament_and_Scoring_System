<template>
    <div class="wrapper">

        <h1>Coming Soon.</h1>

    </div>
</template>

<script>
export default {
    name: "TournamentLiveUnit",

    components: {
    },

    props: {
        tournamentId: {
            type: String,
            required: true,
        }
    },

    // TODO use websockets for live broadcast from Insight worker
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

h1 {
    margin: 0;
    font-size: 1.8rem;
    line-height: 1.2;
    color: var(--color-primary);
}


</style>