<template>
  <footer class="footer">
    <hr class="divider" />
    <div class="footer-links">
      <router-link to="/" class="imprint-link">
        Home
      </router-link>
      <span>|</span>
      <router-link to="/imprint" class="imprint-link">
        Imprint
      </router-link>
    </div>
  </footer>
</template>

<script>
export default {
  name: "AppFooter",
}
</script>

<style scoped>
.footer {
  min-width: 0;
  padding: 0.25rem 0;
}

.divider {
  border: 0;
  border-top: 1px solid var(--color-border);
  margin: 0 0 0.5rem;
}

.footer-links {
  display: flex;
  justify-content: center;
  align-items: center;
  gap: 10px;
}

.imprint-link {
  color: var(--color-primary);
  text-decoration: underline;
}

.imprint-link:hover {
  color: var(--color-primary-hover);
}
</style>