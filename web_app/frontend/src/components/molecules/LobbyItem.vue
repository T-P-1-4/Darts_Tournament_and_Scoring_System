<template>
    <div class="lobby-item">
        <div class="lobby-item__info">
            <span class="lobby-item__name">
                {{ displayName }}
            </span>

            <span class="lobby-item__average">
                (Ø{{ average }})
            </span>
        </div>

        <BaseButton text="Play" :active="false" @click="$emit('handle-click')"/>

        <div class="lobby-item__mode-container">
            <span class="lobby-item__mode">
                {{ parsedGameMode.sets }} {{ parsedGameMode.legs }} {{ parsedGameMode.mode }} - {{ parsedGameMode.count }}
            </span>
        </div>
    </div>
</template>

<script>
import BaseButton from '../atoms/BaseButton.vue';

export default {
    name: "LobbyItem",

    components: {
        BaseButton
    },

    props: {
        displayName: {
            type: String,
            default: "No Name"
        },
        average: {
            type: String,
            default: "0.00"
        },
        gameMode: {
            type: String,
            default: ""
        }
    },

    emits: ["handle-click"],

    computed: {
        parsedGameMode() {
            const parts = this.gameMode.replace("Sets","S")
            .replace("Legs","L").replace("I","I/").split("-");
            console.log(parts);
            return {
                sets: parts[0].replace("S","S -").replace("BO1 S -","").replace("BO", "Bo").trim(),
                legs: parts[1].replace("BO", "Bo").replace("L","L :").trim(),
                mode: parts[2].replace("I","i").replace("O","o").trim(),
                count: parts[3].trim()
            };

        },
    }
};
</script>

<style scoped>
.lobby-item {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(48px, 25%);
    grid-template-rows: auto auto;
    align-items: center;
    column-gap: 6px;
    row-gap: 8px;

    width: 100%;
    min-height: 66px;
    box-sizing: border-box;
    padding: 12px;

    background-color: var(--color-surface);
    border: 1px solid var(--color-border);
    border-radius: 0;

    color: var(--color-text);
}

.lobby-item__info {
    grid-column: 1;
    grid-row: 1;
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    column-gap: 6px;
    row-gap: 2px;
    min-width: 0;
}

.lobby-item__mode-container {
    grid-column: 1 / -1;
    grid-row: 2;
    width: 100%;
    min-width: 0;
}

.lobby-item__mode {
    display: block;
    width: 100%;

    font-size: 13px;
    font-weight: 500;
    line-height: 1.4;
    color: var(--color-text-secondary);

    text-align: center;
    text-wrap: balance;
}

.lobby-item :deep(button) {
    grid-column: 2;
    grid-row: 1;
    align-self: stretch;
    width: 100%;
    min-width: 0;
    max-width: 100%;

    box-sizing: border-box;
    white-space: nowrap;
    border-radius: 0;
}

.lobby-item__name {
    min-width: 0;
    overflow-wrap: anywhere;

    font-size: 15px;
    font-weight: 600;
    color: var(--color-text);
}

.lobby-item__average {
    flex-shrink: 0;

    font-size: 13px;
    font-weight: 500;
    color: var(--color-text-secondary);
}

.lobby-item :deep(button) {
    width: 100%;
    min-width: 0;
    max-width: 100%;

    box-sizing: border-box;
    white-space: nowrap;

    border-radius: 0;
}

.lobby-item :deep(button:focus-visible) {
    outline: 2px solid var(--color-focus-ring);
    outline-offset: 3px;
}
</style>