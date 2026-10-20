
<template>
    <h1 style="color: var(--color-primary)">Impressum</h1>

    <h2>Angaben gemäß § 5 DDG</h2>
    <p>
      {{ imprintName }}<br />
      {{ imprintAddress }}<br />
      {{ imprintCity }}
    </p>

    <h2>Kontakt</h2>
    <p>
      E-Mail:
      <a style="color: var(--color-primary)" 
         href="mailto:${imprintEmail}">
         {{ imprintEmail }}
      </a>
    </p>

    <h2>Gesetzliche Grundlage</h2>
    <p>
      <a style="color: var(--color-primary)"
        href="https://www.gesetze-im-internet.de/ddg/__5.html"
        target="_blank"
        rel="noopener noreferrer"
      >
        § 5 Digitale-Dienste-Gesetz (DDG)
      </a>
    </p>
</template>

<script>
export default {
  name: 'ImprintView',
  data() {
      return {
        imprintName: process.env.IMPRINT_NAME || '',
        imprintAddress: process.env.IMPRINT_ADDRESS || '',
        imprintCity: process.env.IMPRINT_CITY || '',
        imprintEmail: process.env.IMPRINT_MAIL || ''
      }
    }
    //TODO use env or hardcode credentials
}
</script>

<style scoped>
</style>