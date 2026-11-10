<template>
    <section class="stats-chart">
        <div class="stats-chart__keys">
            <div v-for="key in inlineKeys" :key="key" class="stats-chart__key">
                <BaseButton :text="key" :active="inlineSel.active.value.includes(key)" @click="inlineSel.toggle(key)" />
            </div>
            <div class="stats-chart__key">
                <BaseButton text="Zoom" @click="open = true" />
            </div>
        </div>

        <div ref="inlineEl" class="stats-chart__body">
            <AreaChart v-if="isValid && inlineHeight > 0" :data="inlineView.points" :categories="inlineView.categories"
                :height="inlineHeight" :x-formatter="xFormatter" :y-domain="inlineView.domain"
                :curve-type="CurveType.MonotoneX" :hide-legend="true" :y-grid-line="true" />
        </div>

        <Teleport to="body">
            <div v-if="open" class="stats-modal" @click.self="open = false">
                <div class="stats-modal__dialog" role="dialog" aria-modal="true">
                    <div class="stats-chart__keys">
                        <div v-for="key in keys" :key="key" class="stats-chart__key">
                            <BaseButton :text="key" :active="modalSel.active.value.includes(key)"
                                @click="modalSel.toggle(key)" />
                        </div>
                        <div class="stats-chart__key">
                            <BaseButton text="Close" :danger="true" @click="open = false" />
                        </div>
                    </div>

                    <AreaChart v-if="isValid" :data="modalView.points" :categories="modalView.categories"
                        :height="modalHeight" :x-formatter="xFormatter" :y-domain="modalView.domain"
                        :curve-type="CurveType.MonotoneX" :hide-legend="false" :y-grid-line="true" />
                </div>
            </div>
        </Teleport>
    </section>
</template>

<script>
import { computed, ref, watch, onBeforeUnmount } from 'vue'
import { AreaChart, CurveType } from 'vue-chrts'
import BaseButton from '../atoms/BaseButton.vue'

const MAX_POINTS = 20
const MAX_SERIES = 5
const INLINE_BUTTONS = 2
const COLORS = ['#6366f1', '#14b8a6', '#f472b6', '#f59e0b', '#8b5cf6']

function useElementWidth(elRef) {
    const width = ref(0)
    let observer
    let frame = 0

    watch(
        elRef,
        el => {
            observer?.disconnect()
            if (!el) {
                width.value = 0
                return
            }
            observer = new ResizeObserver(([entry]) => {
                const next = Math.floor(entry.contentRect.width)
                cancelAnimationFrame(frame)
                frame = requestAnimationFrame(() => {
                    if (next !== width.value) width.value = next
                })
            })
            observer.observe(el)
        },
        { flush: 'post' }
    )

    onBeforeUnmount(() => {
        observer?.disconnect()
        cancelAnimationFrame(frame)
    })

    return width
}

function useSelection(availableKeys) {
    const active = ref([])

    watch(
        availableKeys,
        current => {
            const stillValid = active.value.filter(key => current.includes(key))
            active.value = stillValid.length ? stillValid : current.slice(0, 1)
        },
        { immediate: true }
    )

    const toggle = key => {
        if (!active.value.includes(key)) {
            active.value = [...active.value, key]
        } else if (active.value.length > 1) {
            active.value = active.value.filter(k => k !== key)
        }
    }

    return { active, toggle }
}

export default {
    name: 'StatsChart',
    components: { AreaChart, BaseButton },

    props: {
        chartData: { type: Object, required: true },
        columns: { type: Array, default: () => [] },
        aspectRatio: { type: Number, default: 2 }
    },

    setup(props) {
        const open = ref(false)
        const inlineEl = ref(null)
        const inlineWidth = useElementWidth(inlineEl)

        const inlineHeight = computed(() =>
            inlineWidth.value ? Math.round(inlineWidth.value / props.aspectRatio) : 0
        )

        // Popup
        const viewport = ref({ w: window.innerWidth, h: window.innerHeight })
        const onResize = () => {
            viewport.value = { w: window.innerWidth, h: window.innerHeight }
        }
        window.addEventListener('resize', onResize)

        const modalHeight = computed(() => {
            const inner = Math.min(1100, viewport.value.w - 48) - 34
            const byRatio = Math.round(inner / props.aspectRatio)
            return Math.max(200, Math.min(byRatio, Math.round(viewport.value.h * 0.6)))
        })

        // Popup close
        const onKeydown = e => {
            if (e.key === 'Escape') open.value = false
        }
        watch(open, isOpen => {
            document.body.style.overflow = isOpen ? 'hidden' : ''
            if (isOpen) window.addEventListener('keydown', onKeydown)
            else window.removeEventListener('keydown', onKeydown)
        })
        onBeforeUnmount(() => {
            window.removeEventListener('resize', onResize)
            window.removeEventListener('keydown', onKeydown)
            document.body.style.overflow = ''
        })

        const keys = computed(() => {
            const available = Object.keys(props.chartData)
            const requested = props.columns.length ? props.columns : available
            return requested.filter(key => available.includes(key)).slice(0, MAX_SERIES)
        })
        const inlineKeys = computed(() => keys.value.slice(0, INLINE_BUTTONS))

        const inlineSel = useSelection(inlineKeys)
        const modalSel = useSelection(keys)

        const isValid = computed(() => {
            if (!keys.value.length) return false
            const arrays = keys.value.map(key => props.chartData[key])
            if (!arrays.every(Array.isArray)) return false
            const length = arrays[0].length
            return (
                length > 0 &&
                length <= MAX_POINTS &&
                arrays.every(a => a.length === length && a.every(Number.isFinite))
            )
        })

        const buildView = selection =>
            computed(() => {
                if (!isValid.value) return { points: [], categories: {}, domain: undefined }

                const active = selection.active.value
                const length = props.chartData[keys.value[0]].length

                const points = Array.from({ length }, (_, index) => ({
                    index,
                    ...Object.fromEntries(
                        active.map(key => [key, props.chartData[key][index]])
                    )
                }))

                const categories = Object.fromEntries(
                    active.map(key => [
                        key,
                        { name: key, color: COLORS[keys.value.indexOf(key) % COLORS.length] }
                    ])
                )

                const values = active.flatMap(key => props.chartData[key])
                const min = Math.floor(Math.min(...values) / 10) * 10
                let max = Math.ceil(Math.max(...values) / 10) * 10
                if (max === min) max += 10

                return { points, categories, domain: [min, max] }
            })

        const inlineView = buildView(inlineSel)
        const modalView = buildView(modalSel)

        const xFormatter = index => String(index)

        return {
            open,
            inlineEl,
            inlineHeight,
            modalHeight,
            keys,
            inlineKeys,
            inlineSel,
            modalSel,
            inlineView,
            modalView,
            isValid,
            xFormatter,
            CurveType,
            MAX_POINTS
        }
    }
}
</script>

<style scoped>
.stats-chart {
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
    width: 100%;
    min-width: 0;
}

.stats-chart__keys {
    display: flex;
    flex-direction: row;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.4rem;
}

.stats-chart__key {
    flex: 0 0 auto;
    width: max-content;
}

.stats-chart__key :deep(*) {
    width: auto;
    white-space: nowrap;
}

.stats-chart__body {
    width: 100%;
    min-width: 0;
    overflow: hidden;
}

.stats-chart__empty {
    margin: 0;
    padding: 2rem 0;
    text-align: center;
    color: var(--color-text-muted, #777);
}

.stats-modal {
    position: fixed;
    inset: 0;
    z-index: 9999;

    display: grid;
    place-items: center;
    padding: 1.5rem;
    box-sizing: border-box;

    background: rgba(0, 0, 0, 0.6);
}

.stats-modal__dialog {
    display: flex;
    flex-direction: column;
    gap: 0.75rem;

    width: min(1100px, 100%);
    padding: 1rem;
    box-sizing: border-box;

    background: var(--color-surface, #fff);
    border: 1px solid var(--color-primary, #6366f1);
}

@media (min-width: 1200px) {
    .stats-chart {
        width: 50%;
        max-width: 900px;
        margin: 0 auto;
    }
}
</style>