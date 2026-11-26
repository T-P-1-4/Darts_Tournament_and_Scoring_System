<template>
  <div class="wrapper">
    <BaseTable
      :columns="tableData.columns"
      :rows="boards"
      @row-action="handleRowAction"
    />
  </div>
</template>

<script>
import BaseTable from '../atoms/BaseTable.vue';

export default {
  name: "TournamentBoardUnit",

  components: {
    BaseTable,
  },

  props: {
    tableData: {
      type: Object,
      required: true,
      default: () => ({
        columns: [
          { key: "number", label: "Board #" },
          { key: "id", label: "Board-id" },
          { key: "status", label: "Boardstatus" },
          {
            key: "delete",
            label: "Delete",
            type: "button",
            buttonText: "Delete",
            danger: true,
            action: "delete"
          },
          {
            key: "accept",
            label: "Accept",
            type: "button",
            buttonText: "Accept",
            danger: false,
            active: true,
            action: "accept"
          }
        ],
        rows: [
          { key: "1", label: "1", status: "requested" }
        ] // TODO: delete example data
      })
    }
  },

  emits: ["action"],

  data() {
    return {
      boards: this.normalizeBoards(
        this.tableData?.rows
      ),
    };
  },

  watch: {
    "tableData.rows": {
      handler(rows) {
        this.boards = this.normalizeBoards(rows);
      },
      deep: true
    }
  },

  methods: {
    normalizeBoards(rows = []) {
      if (!Array.isArray(rows)) {
        return [];
      }

      return rows.map((row) => ({
        ...row,
        status: row.status ?? "requested"
      }));
    },

    async handleAcceptBoard(board) {
      if (!board || board.status === "connected") {
        return;
      }

      this.$emit("action", {
        action: "accept",
        row: board
      });
    },

    async handleDeleteBoard(board) {
      if (!board) {
        return;
      }

      this.$emit("action", {
        action: "delete",
        row: board
      });
    },

    async handleRowAction(value) {
      if (!value || !value.action) {
        return;
      }

      const board = value.row;

      switch (value.action) {
        case "delete":
          await this.handleDeleteBoard(board);
          break;

        case "accept":
          await this.handleAcceptBoard(board);
          break;

        default:
          console.warn(
            "Unknown board action:",
            value.action
          );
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
</style>
