<template>
    <div class="game-config">

        <h4>Game Rules</h4>

        <div class="config-row">
            <div>
                <label>Start Mode</label>
                <BaseDropdown
                    :options="['SI', 'DI', 'MI']"
                    :selected-index="startModeIndex"
                    name="startMode"
                    @change="onDropdownChange"
                />
            </div>

            <div>
                <label>End Mode</label>
                <BaseDropdown
                    :options="['SO', 'DO', 'MO']"
                    :selected-index="endModeIndex"
                    name="endMode"
                    @change="onDropdownChange"
                />
            </div>
        </div>

        <p class="description">
            {{ gameRulesDescription }}
        </p>

        <label>Starting Score</label>
        <BaseDropdown
            :options="scoreOptions"
            :selected-index="scoreIndex"
            name="startScore"
            @change="onDropdownChange"
        />

        <label>Best Of</label>
        <div class="config-row">
            <NumberSelector
                :min="1"
                :step="2"
                name="Sets"
                :value="modelValue.sets"
                @change="updateNumber('sets', $event)"
            />

            <NumberSelector
                :min="1"
                :step="2"
                name="Legs"
                :value="modelValue.legs"
                @change="updateNumber('legs', $event)"
            />
        </div>

    </div>
</template>

<script>
import BaseDropdown from '../atoms/BaseDropdown.vue';
import NumberSelector from '../molecules/NumberSelector.vue';

export default {
    name: 'GameConfigEditor',

    components: {
        BaseDropdown,
        NumberSelector
    },

    props: {
        modelValue: {
            type: Object,
            required: true
        }
    },

    emits: ['update:modelValue'],

    data() {
        return {
            scoreOptions: [
                '201', '301', '401', '501', '601',
                '701', '801', '901', '1001'
            ],
            startModes: ['SI', 'DI', 'MI'],
            endModes: ['SO', 'DO', 'MO']
        };
    },

    computed: {
        startModeIndex() {
            return this.startModes.indexOf(this.modelValue.startMode);
        },

        endModeIndex() {
            return this.endModes.indexOf(this.modelValue.endMode);
        },

        scoreIndex() {
            return this.scoreOptions.indexOf(
                String(this.modelValue.startScore)
            );
        },

        gameRulesDescription() {
            const start = {
                SI: 'Single In',
                DI: 'Double In',
                MI: 'Master In'
            };

            const end = {
                SO: 'Single Out',
                DO: 'Double Out',
                MO: 'Master Out'
            };

            return `${start[this.modelValue.startMode]} - ${end[this.modelValue.endMode]}`;
        }
    },

    methods: {
        onDropdownChange({ name, selectedIndex }) {
            const options = {
                startMode: this.startModes,
                endMode: this.endModes,
                startScore: this.scoreOptions
            };

            const selectedValue = options[name]?.[selectedIndex];

            if (selectedValue === undefined) return;

            this.updateConfig({
                [name]: name === 'startScore'
                    ? Number(selectedValue)
                    : selectedValue
            });
        },

        updateNumber(name, value) {
            this.updateConfig({
                [name]: Number(value)
            });
        },

        updateConfig(changes) {
            this.$emit('update:modelValue', {
                ...this.modelValue,
                ...changes
            });
        }
    }
};
</script>

<style scoped>
.game-config {
    display: flex;
    flex-direction: column;
    gap: 12px;
    width: 100%;
}

.config-row {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 12px;
}

.config-row > div {
    min-width: 0;
}

label {
    display: block;
    margin-bottom: 6px;
}

.description {
    margin: 0;
    font-size: 0.85rem;
    opacity: 0.75;
}
</style>