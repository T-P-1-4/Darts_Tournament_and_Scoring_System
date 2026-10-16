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
          :key="row.id ?? rowIndex"
        >
          <td
            v-for="column in displayedColumns"
            :key="column.key"
          >
            {{ formatValue(row[column.key]) }}
          </td>
        </tr>
      </tbody>
    </table>

    <div v-else class="base-table__empty">
      Keine Daten vorhanden
    </div>
  </div>
</template>

<script>
export default {
  name: "BaseTable",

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
    }
  },

  computed: {
    displayedColumns() {
      return this.reverse
        ? [...this.columns].reverse()
        : this.columns;
    }
  },

  methods: {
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