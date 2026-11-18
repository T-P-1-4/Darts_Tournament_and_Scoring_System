<template>
    <div class="address-input">

        <div class="address-row">
            <BaseInput
                :model-value="modelValue.street"
                placeholder="Street and house number"
                @update:model-value="updateField('street', $event)"
            />
        </div>

        <div class="address-row address-city">
            <BaseInput
                :model-value="modelValue.postalCode"
                placeholder="Postal Code"
                @update:model-value="updateField('postalCode', $event)"
            />

            <BaseInput
                :model-value="modelValue.city"
                placeholder="City"
                @update:model-value="updateField('city', $event)"
            />
        </div>

    </div>
</template>

<script>
import BaseInput from '../atoms/BaseInput.vue';

export default {
    name: 'AddressInput',

    components: {
        BaseInput
    },

    props: {
        modelValue: {
            type: Object,
            default: () => ({
                street: '',
                addressLine2: '',
                postalCode: '',
                city: ''
            })
        }
    },

    emits: ['update:modelValue'],

    methods: {
        updateField(field, value) {
            this.$emit('update:modelValue', {
                ...this.modelValue,
                [field]: value
            });
        }
    }
};
</script>

<style scoped>
.address-input {
    width: 100%;
    display: flex;
    flex-direction: column;
    gap: 8px;
    box-sizing: border-box;
}

.address-row {
    width: 100%;
    min-width: 0;
}

.address-city {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 2fr);
    gap: 8px;
}

.address-row :deep(input) {
    width: 100%;
    box-sizing: border-box;
}

</style>