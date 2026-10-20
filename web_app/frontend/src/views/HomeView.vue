<template>
  <div class="home">
    <img alt="Vue logo" src="../assets/logo.png">
    <HelloWorld msg="Welcome to Your Vue.js App"/>
  </div>
  <AppFooter/>
</template>

<script>
// @ is an alias to /src
import HelloWorld from '@/components/HelloWorld.vue'
import AppFooter from '@/components/atoms/AppFooter.vue';
export default {
  name: 'HomeView',
  components: {
    HelloWorld,
    AppFooter
  }
}
</script>
