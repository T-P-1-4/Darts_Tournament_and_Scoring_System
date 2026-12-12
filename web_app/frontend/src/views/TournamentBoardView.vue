<template>
  <LoadingOverlay
    :visible="loading"
    text="Requesting device..."
    :loading="true"
  />

  <MatchPopup
    :visible="finishedPopupVisible"
    :match-id="finishedMatchId"
    :board-mode="true"
    @next-game="startNextGame"
  />

  <div class="home-container">
    <main class="home">

      <template v-if="!boardAssigned">
        <BaseInput
          v-model="boardNumber"
          placeholder="Set Boardnumber for Tournament"
          type="number"
        />

        <BaseButton
          text="Request new Device"
          :disabled="loading || waitingForApproval || !boardNumber"
          @click="requestBoard"
        />

        <p v-if="waitingForApproval" class="message">
          Waiting for the host to accept board {{ boardNumber }} ...
        </p>
      </template>

      <template v-else>
        <div class="board-status">
          <h2>Board {{ assignedBoardNumber }}</h2>

          <p>
            Your board has been assigned.
          </p>

          <p>
            Waiting for a match assignment...
          </p>

          <div class="waiting-indicator">
            <span class="dot"></span>
            Waiting for match
          </div>
        </div>
      </template>

      <p v-if="message" class="message">
        {{ message }}
      </p>

    </main>

    <AppFooter />
  </div>
</template>

<script>
import { defineComponent } from 'vue';

import AppFooter from '@/components/atoms/AppFooter.vue';
import BaseButton from '@/components/atoms/BaseButton.vue';
import BaseInput from '@/components/atoms/BaseInput.vue';
import LoadingOverlay from '@/components/molecules/LoadingOverlay.vue';

import TournamentController from '@/controllers/TournamentController';
import { BoardId } from 'domain-lib';
import MatchPopup from '@/components/molecules/MatchPopup.vue';

const APPROVAL_POLL_MS = 30 * 1000;
const APPROVAL_TIMEOUT_MS = 5 * 60 * 1000;
const MATCH_POLL_MS = 60 * 1000;

// Keep boardId and board number per tournament on this device.
const storageKey = (tournamentId) =>
  `tournament-board:${tournamentId}`;

export default defineComponent({
  name: 'TournamentBoardView',

  components: {
    AppFooter,
    BaseButton,
    BaseInput,
    LoadingOverlay,
    MatchPopup
  },

  data() {
    return {
      tournamentId: null,
      boardNumber: '',
      boardId: null,

      loading: false,
      waitingForApproval: false,
      boardAssigned: false,
      assignedBoardNumber: null,

      finishedMatchId: null,

      pollingInterval: null,
      approvalTimeout: null,

      finishedPopupVisible: false,

      message: ''
    };
  },

  async mounted() {
    this.tournamentId = this.$route.params.tournamentId;

    // Coming back from a game, wait until the tournament processes the result
    this.finishedMatchId = this.$route.query.finished ?? null;
    this.finishedPopupVisible = !!this.finishedMatchId;

    // Restore this device's board for the current tournament
    const saved = this.readSaved();

    if (!saved) return;

    this.boardId = saved.boardId;
    this.boardNumber = String(saved.number);
    this.waitingForApproval = true;

    await this.checkBoardStatus();

    if (this.waitingForApproval) {
      this.startApprovalPolling();
    }
  },

  beforeUnmount() {
    this.stopPolling();
  },

  methods: {
    readSaved() {
      try {
        const saved = JSON.parse(
          localStorage.getItem(storageKey(this.tournamentId))
        );

        return saved?.boardId && saved?.number
          ? saved
          : null;
      } catch {
        return null;
      }
    },

    save() {
      localStorage.setItem(
        storageKey(this.tournamentId),
        JSON.stringify({
          boardId: this.boardId,
          number: Number(this.boardNumber)
        })
      );
    },

    // Board was declined, removed, expired, or tournament ended
    forget() {
      localStorage.removeItem(storageKey(this.tournamentId));

      this.boardId = null;
      this.boardAssigned = false;
      this.waitingForApproval = false;
      this.assignedBoardNumber = null;
    },
    async startNextGame() {
      this.finishedPopupVisible = false;

      // quick lookup for new game
      await this.checkBoardStatus();
    },

    async requestBoard() {
      const number = Number(this.boardNumber);

      if (!this.tournamentId) {
        this.message = 'Tournament is missing.';
        return;
      }

      if (!Number.isInteger(number) || number <= 0) {
        this.message = 'Please enter a valid board number.';
        return;
      }

      this.loading = true;
      this.message = '';

      try {
        if (!this.boardId) {
          this.boardId = BoardId.generate();
        }

        await TournamentController.requestBoard(
          this.tournamentId,
          this.boardId,
          number
        );

        this.save();

        this.waitingForApproval = true;

        this.message = 'Board request sent.';

        // Host devices may already be accepted
        await this.checkBoardStatus();

        if (this.waitingForApproval) {
          this.startApprovalPolling();
        }

      } catch (error) {
        console.error('Error requesting board:', error);

        this.message =
          error?.message ||
          'Could not send board request. Please try again.';

        if (!this.readSaved()) {
          this.boardId = null;
        }
      } finally {
        this.loading = false;
      }
    },

    // Wait for host approval
    startApprovalPolling() {
      this.stopPolling();

      this.pollingInterval = setInterval(async () => {
        await this.checkBoardStatus();
      }, APPROVAL_POLL_MS);

      this.approvalTimeout = setTimeout(async () => {
        await this.handleApprovalTimeout();
      }, APPROVAL_TIMEOUT_MS);
    },

    // Board accepted, look for matches every minute
    startMatchPolling() {
      this.stopPolling();

      this.pollingInterval = setInterval(async () => {
        await this.checkBoardStatus();
      }, MATCH_POLL_MS);
    },

    stopPolling() {
      if (this.pollingInterval) {
        clearInterval(this.pollingInterval);
        this.pollingInterval = null;
      }

      if (this.approvalTimeout) {
        clearTimeout(this.approvalTimeout);
        this.approvalTimeout = null;
      }
    },

    async handleApprovalTimeout() {
      if (!this.waitingForApproval) return;

      this.stopPolling();

      try {
        await TournamentController.removeBoard(
          this.tournamentId,
          this.boardId
        );

        this.message = 'Request expired. Board was removed.';
      } catch (error) {
        console.error('Error removing board:', error);

        this.message =
          'Request expired. Could not remove board.';
      } finally {
        this.forget();
      }
    },

    async checkBoardStatus() {
      if (!this.boardId) return;

      try {
        const board = await TournamentController.getBoard(
          this.tournamentId,
          this.boardId
        );

        if (!this.boardId) return;

        if (
          board.tournamentStatus === 'CLOSED' ||
          board.tournamentStatus === 'CANCELLED'
        ) {
          this.stopPolling();
          this.forget();

          this.message = 'The tournament is over.';
          return;
        }

        if (!board.accepted) return;

        if (!this.boardAssigned) {
          this.boardAssigned = true;
          this.waitingForApproval = false;
          this.assignedBoardNumber = board.number;

          this.startMatchPolling();
        }

        const match = board.match;

        if (!match) {
          this.finishedMatchId = null;
          return;
        }

        if (match.matchId === this.finishedMatchId) {
          return;
        }

        this.stopPolling();

        await this.$router.push({
          path: '/game',
          query: {
            mode: 'tournament',
            matchId: match.matchId,
            boardId: this.boardId,
            tournamentId: this.tournamentId,
            boardNumber: board.number,
            referee: match.referee
          }
        });

      } catch (error) {
        // Board was declined, removed, or tournament is gone
        if (/not found/i.test(error?.message ?? '')) {
          this.stopPolling();
          this.forget();

          this.message =
            'The board was removed. Please request a new device.';

          return;
        }

        console.error('Error checking board status:', error);
      }
    }
  }
});
</script>

<style scoped>
.home-container {
  box-sizing: border-box;
  height: 95dvh;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.home {
  box-sizing: border-box;
  flex: 1;
  min-height: 0;
  padding: 24px 20px;

  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: flex-start;
  gap: 16px;

  overflow-y: auto;
  overflow-x: hidden;
}

.message {
  text-align: center;
}

.board-status {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  gap: 12px;

  padding: 32px;
  width: 100%;
  max-width: 400px;

  border: 1px solid var(--color-border);
  background: var(--color-surface-raised);
}

.board-status h2 {
  font-size: 2rem;
  color: var(--color-primary);
  margin: 0;
}

.board-status p {
  margin: 0;
}

.waiting-indicator {
  display: flex;
  align-items: center;
  gap: 8px;
  color: var(--color-text-muted);
}

.dot {
  width: 9px;
  height: 9px;
  border-radius: 50%;
  background: #e5a000;
  animation: pulse 1.5s infinite;
}

@keyframes pulse {
  0%, 100% {
    opacity: 1;
  }
  50% {
    opacity: 0.3;
  }
}
</style>