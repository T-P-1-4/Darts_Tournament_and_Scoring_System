<template>
    <LoadingOverlay
      :visible="loading"
      text="Asking for Device ussage."
      :loading="true"
    />

  <div class="home-container">
    <main class="home">
      <BaseInput
        v-model="boardNumber"
        placeholder="Set Boardnumber for Tournament"
        type="number"
      />

      <BaseButton
        text="Request new Device"
        :disabled="loading || !boardNumber"
        @click="requestBoard"
      />

      <p v-if="message" class="message">
        {{ message }}
      </p>
    </main>

    <AppFooter />
  </div>
</template>

<script>
import { defineComponent } from 'vue';
import { useRoute } from 'vue-router';

import AppFooter from '@/components/atoms/AppFooter.vue';
import BaseButton from '@/components/atoms/BaseButton.vue';
import BaseInput from '@/components/atoms/BaseInput.vue';

import TournamentController from '@/controllers/TournamentController';
import { BoardId } from 'domain-lib';

export default defineComponent({
  name: 'TournamentBoardView',

  components: {
    AppFooter,
    BaseButton,
    BaseInput
  },

  data() {
    return {
      tournamentId: null,
      boardNumber: '',
      boardId: null,
      loading: false,
      message: ''
    };
  },

  mounted() {
    const route = useRoute();

    this.tournamentId = route.params.tournamentId;
    this.boardId = BoardId.generate();

    if (!this.boardId) {
      this.boardId = crypto.randomUUID();
      localStorage.setItem('boardId', this.boardId);
    }
  },

  methods: {
    async requestBoard() {
      const number = Number(this.boardNumber);

      if (!this.tournamentId || !this.boardId) {
        this.message = 'Tournament or device ID is missing.';
        return;
      }

      if (!Number.isInteger(number) || number <= 0) {
        this.message = 'Please enter a valid board number.';
        return;
      }

      this.loading = true;
      this.message = '';

      try {
        await TournamentController.requestBoard(
          this.tournamentId,
          this.boardId,
          number
        );

        this.message = 'Board request sent. Waiting for host approval.';
      } catch (error) {
        console.error('Error requesting board:', error);
        this.message = 'Could not send board request. Please try again.';
      } finally {
        this.loading = false;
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
</style>