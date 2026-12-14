<template>
  <div class="home-container">
    <main class="home">
        <TournamentCreationUnit :onCreation="true"/>
    </main>

    <AppFooter />
  </div>
</template>

<script>
import { defineComponent } from 'vue';
import TournamentCreationUnit from '@/components/templates/TournamentCreationUnit.vue'
import AppFooter from '@/components/atoms/AppFooter.vue';
import identificationController from '@/controllers/IdentityController';

export default defineComponent({
  name: 'TournamentCreationView',
  components: {
    AppFooter,
    TournamentCreationUnit
  },
    async mounted() {
    try {
      const session = await identificationController.getSession();
      if (!session.loggedIn) {
        this.$router.push('/login');
        return;
      } 
    } catch (error) {
      console.error('Tournament creation failed:', error);
    } 
  },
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

  overflow-y: auto;
  overflow-x: hidden;
}
</style>
