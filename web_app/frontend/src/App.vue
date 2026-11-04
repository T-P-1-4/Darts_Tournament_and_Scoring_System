<template>
  <router-view/>
</template>

<style>
/* App.vue */
#app {
  display: flex;
  flex-direction: column;
}

main {
  flex: 1;
  min-height: 0;
  display: flex;
}

html,
body,
#app {
    width: 100%;
    height: 100%;
    margin: 0;
    overflow: hidden;
}

#app {
    height: 100dvh;
}
</style>
