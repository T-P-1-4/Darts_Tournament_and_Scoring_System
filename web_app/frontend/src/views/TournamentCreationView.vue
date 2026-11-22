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

// TODO if user not logged in rout to login

export default defineComponent({
  name: 'TournamentCreationView',
  components: {
    AppFooter,
    TournamentCreationUnit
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
