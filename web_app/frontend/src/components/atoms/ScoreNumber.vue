<template>
  <div
    class="scoring-number"
    :class="{
      'is-on': on,
      'is-bogey': bogey,
      'is-chackable': chackable !== -1
    }"
  >
    <p>{{ score }}</p>
  </div>
</template>

<script>
export default {
  name: "ScoreNumber",
  props: {
    score: {
        type: [String, Number],
        default: 501
    },
    on: {
        type: Boolean,
        default: false
    },
    bogey: {
        type: Boolean,
        default: false
    },
    chackable: {
      type: Number,
      default: -1
    }
  }
}
</script>

<style scoped>
/*normal*/
.scoring-number {
  max-width: 100%;
  max-height: 100%;
  min-width: 0;
  min-height: 100px;
  box-sizing: border-box;
  height: auto;

  border: 4px solid var(--color-border);
  border-radius: 0px;

    background-color: color-mix(
        in srgb,
        var(--color-primary-active) 10%,
        transparent
    );

  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
}

.scoring-number p {
  margin: 0;
  color: var(--color-primary);
  font-size: 12vw; /**TODO scale for other devices or dynamically */
  line-height: 1;
  font-weight: 800;
}

/*active*/
.scoring-number.is-on {
  border-color: var(--color-primary);
  background-color: color-mix(
    in srgb,
    var(--color-primary-active) 10%,
    transparent
  );
}

.scoring-number.is-on  p{
  color: var(--color-primary-active);
  -webkit-text-stroke-color: var(--color-primary);
}

/*bogey*/
.scoring-number.is-bogey {
  background-color: color-mix(
    in srgb,
    var(--color-warning) 15%,
    transparent
  );
}

.scoring-number.is-bogey p {
  color: var(--color-danger);
}

.scoring-number.is-bogey.is-on {
    border-color: var(--color-danger);
}

/*checkable*/
.scoring-number.is-chackable {
  background-color: color-mix(
    in srgb,
    var(--color-success) 15%,
    transparent
  );
  
}

.scoring-number.is-chackable.is-on {
    border-color: var(--color-success);
}

.scoring-number.is-chackable p {
  color: var(--color-success);
}
</style>
