<template>
  <div class="base-table">
    <table v-if="columns.length && rows.length">
      <thead>
        <tr>
          <th
            v-for="column in displayedColumns"
            :key="column.key"
          >
            {{ column.label }}
          </th>
        </tr>
      </thead>

      <tbody>
        <tr
          v-for="(row, rowIndex) in rows"
          :key="row.player_id ?? rowIndex"
          :class="{ 'clickable-row': rowClick }"
          @click="handleRowClick(row)"
        >
          <td
            v-for="column in displayedColumns"
            :key="column.key"
          >

            <BaseButton
              v-if="column.type === 'button'"
              :text="column.buttonText"
              :danger="column.danger"
              @click.stop="handleAction(column, row)"
            />

            <template v-else>
              {{ formatValue(row[column.key]) }}
            </template>

          </td>
        </tr>
      </tbody>
    </table>

    <div v-else class="base-table__empty">
      Waiting for Data
    </div>
  </div>
</template>

<script>
import BaseButton from './BaseButton.vue';

export default {
  name: "BaseTable",

  components: {
    BaseButton
  },

  props: {
    columns: {
      type: Array,
      default: () => []
    },

    rows: {
      type: Array,
      default: () => []
    },

    reverse: {
      type: Boolean,
      default: false
    },

    rowClick: {
      type: Boolean,
      default: false
    }
  },

  emits: ['row-action', 'row-click'],

  computed: {
    displayedColumns() {
      return this.reverse
        ? [...this.columns].reverse()
        : this.columns;
    }
  },

  methods: {
    handleAction(column, row) {
      this.$emit('row-action', {
        action: column.action,
        row
      });
    },

    handleRowClick(row) {
      if (!this.rowClick) return;

      this.$emit('row-click', row);
    },

    formatValue(value) {
      if (value === null || value === undefined || value === "") {
        return "–";
      }

      if (typeof value === "object") {
        return JSON.stringify(value);
      }

      return value;
    }
  }
};
</script>

<style scoped>
.base-table {
  width: 100%;
  min-width: 0;
  overflow-x: auto;
  box-sizing: border-box;

  background-color: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: 0;
}

.base-table table {
  width: 100%;
  border-collapse: collapse;
  text-align: left;
  font: inherit;
}

.base-table th {
  padding: 10px 12px;

  background-color: var(--color-surface-raised);
  color: var(--color-primary);

  font-size: 0.85rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.04em;

  border-bottom: 1px solid var(--color-primary);
  white-space: nowrap;
}

.base-table td {
  padding: 9px 12px;
  color: var(--color-text);

  border-bottom: 1px solid var(--color-border-subtle);
  overflow-wrap: anywhere;
}

.base-table tbody tr:last-child td {
  border-bottom: none;
}

.base-table tbody tr:nth-child(even) {
  background-color: var(--color-surface-raised);
}

.base-table tbody tr.clickable-row {
  cursor: pointer;
}

@media (hover: hover) and (pointer: fine) {
  .base-table tbody tr:hover {
    background-color: var(--color-surface-hover);
  }
}

.base-table__empty {
  padding: 16px;
  color: var(--color-text-muted, #8A918A);
  text-align: center;
}
</style>