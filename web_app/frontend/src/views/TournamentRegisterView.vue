<template>
  <div class="container">
    <div class="home">
      <div class="textbox">
        <h1>Register</h1>

        <p v-if="isLoggedIn">
          Register your account for this tournament.
        </p>

        <p v-else>
          Enter your player name to join the tournament.
        </p>
      </div>

      <div class="actions">
        <BaseInput
          v-if="!isLoggedIn"
          :model-value="name"
          placeholder="Your Player name"
          @update:model-value="name = $event"
        />

        <p v-if="errorMessage" class="error-message">
          {{ errorMessage }}
        </p>

        <div class="start-button">
          <BaseButton
            text="Register"
            :active="canRegister"
            @click="addPlayer"
          />
        </div>
      </div>
    </div>

    <AppFooter />
  </div>
</template>

<script>
import AppFooter from '@/components/atoms/AppFooter.vue';
import BaseButton from '@/components/atoms/BaseButton.vue';
import BaseInput from '@/components/atoms/BaseInput.vue';
import identificationController from '@/controllers/IdentityController';
import TournamentController from '@/controllers/TournamentController';

export default {
  name: 'TournamentRegisterView',

  components: {
    AppFooter,
    BaseButton,
    BaseInput
  },

  data() {
    return {
      tournamentId: null,
      name: '',
      isLoggedIn: false,
      playerId: null,
      isRegistering: false,
      errorMessage: ''
    };
  },

  computed: {
    canRegister() {
      if (this.isRegistering || !this.tournamentId) {
        return false;
      }

      // Logged-in players register their account.
      if (this.isLoggedIn) {
        return true;
      }

      // Guests need to enter a player name.
      return this.name.trim().length > 0;
    }
  },

  async mounted() {
    // support uri param as also query params
    this.tournamentId =
      this.$route.params.tournamentId ||
      this.$route.query['tournament-id'] ||
      null;

    if (!this.tournamentId) {
      this.errorMessage = 'Tournament ID is missing.';
      return;
    }

    try {
      const session = await identificationController.getSession();

      this.isLoggedIn = !!session.loggedIn;

      if (this.isLoggedIn) {
        this.playerId = session.playerId;
      }
    } catch (error) {
      console.error('Registration initialization failed:', error);
      this.errorMessage = 'Could not load your session.';
    }
  },

  methods: {
    async addPlayer() {
      if (!this.canRegister) {
        return;
      }

      this.isRegistering = true;
      this.errorMessage = '';

      try {
        if (this.isLoggedIn) {
          // Register the logged-in player
          await TournamentController.register(this.tournamentId);
        } else {
          // Register a guest player 
          await TournamentController.register(
            this.tournamentId,
            this.name.trim()
          );
        }

        // Redirect after successful registration
        this.$router.push(`/tournament/${this.tournamentId}`);

      } catch (error) {
        console.error('Tournament registration failed:', error);

        this.errorMessage =
          error?.response?.data?.message ||
          error?.message ||
          'Registration failed. Please try again.';

      } finally {
        this.isRegistering = false;
      }
    }
  }
};
</script>

<style scoped>
.container {
    box-sizing: border-box;
    min-height: 95dvh;
    display: flex;
    flex-direction: column;
}

.home {
    box-sizing: border-box;
    flex: 1;
    min-height: 0;
    padding: 12px 20px;

    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
}

.textbox {
    width: 100%;
    max-width: 400px;
    margin: 0 0 8px;

    display: flex;
    flex-direction: column;
    align-items: center;
    text-align: center;
}

.textbox h1 {
    margin: 0;
    font-size: 1.8rem;
    line-height: 1.2;
    color: var(--color-primary);
}

.textbox p {
    margin: 4px 0;
    font-size: 0.8rem;
    line-height: 1.2;
    color: var(--color-text);
    text-align: center;
}

.actions {
    width: 100%;
    max-width: 400px;

    display: flex;
    flex-direction: column;
    gap: 6px;
}

.start-button {
    margin-top: 12px;
}

.error-message {
    margin: 4px 0;
    font-size: 0.8rem;
    line-height: 1.2;
    color: var(--color-danger, #d32f2f);
    text-align: center;
}

@media (max-height: 700px) {
    .home {
        justify-content: flex-start;
        padding-top: 8px;
        padding-bottom: 8px;
    }

    .textbox {
        margin-bottom: 4px;
    }

    .start-button {
        margin-top: 8px;
    }
}
</style>