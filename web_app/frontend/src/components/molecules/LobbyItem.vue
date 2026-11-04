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

        <BaseButton text="Play" :active="false" />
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
        }
    }
};
</script>

<style scoped>
.lobby-item {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(48px, 25%);
    align-items: center;
    gap: 6px;

    width: 100%;
    min-height: 66px;
    box-sizing: border-box;

    padding: 12px 12px 12px 12px;

    background-color: var(--color-surface);
    border: 1px solid var(--color-border);
    border-radius: 0;

    color: var(--color-text);

    transition:
        background-color 0.2s ease,
        border-color 0.2s ease;
}

.lobby-item:hover {
    background-color: var(--color-surface-hover);
    border-color: var(--color-primary-muted);
}

.lobby-item__info {
    display: flex;
    align-items: baseline;
    gap: 6px;

    min-width: 0;
    overflow: hidden;
}

.lobby-item__name {
    flex: 0 1 auto;
    min-width: 0;

    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;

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