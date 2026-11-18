<script setup lang="ts">
import { chartScale } from '../utils/stats'

const props = defineProps<{
  points: { date: string, value: number }[]
  label: string
}>()

const W = 640
const H = 220
const PAD = { left: 40, right: 14, top: 12, bottom: 26 }

const scale = computed(() => chartScale(Math.max(0, ...props.points.map(p => p.value))))

function x(i: number) {
  const n = props.points.length
  return PAD.left + (n <= 1 ? 0 : (i * (W - PAD.left - PAD.right)) / (n - 1))
}
function y(v: number) {
  return PAD.top + (1 - v / scale.value.top) * (H - PAD.top - PAD.bottom)
}

const line = computed(() => props.points.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(p.value).toFixed(1)}`).join(' '))
const area = computed(() => {
  const n = props.points.length
  return n ? `${line.value} L${x(n - 1).toFixed(1)} ${y(0).toFixed(1)} L${x(0).toFixed(1)} ${y(0).toFixed(1)} Z` : ''
})
const last = computed(() => props.points.at(-1))

function shortDate(iso: string) {
  const [, month, day] = iso.split('-')
  return `${day}/${month}`
}
const xLabels = computed(() => {
  const n = props.points.length
  if (!n) {
    return []
  }
  const indexes = [...new Set([0, Math.floor((n - 1) / 2), n - 1])]
  return indexes.map((i, k) => ({
    i,
    text: shortDate(props.points[i].date),
    anchor: k === 0 ? 'start' : k === indexes.length - 1 ? 'end' : 'middle',
  }))
})
const total = computed(() => props.points.reduce((sum, p) => sum + p.value, 0))
</script>

<template>
  <svg :viewBox="`0 0 ${W} ${H}`" class="w-full h-auto" role="img" :aria-label="`${label} : ${total} sur ${points.length} jours`">
    <g v-for="t in scale.ticks" :key="t">
      <line :x1="PAD.left" :x2="W - PAD.right" :y1="y(t)" :y2="y(t)" class="stroke-border" stroke-width="1" />
      <text :x="PAD.left - 6" :y="y(t) + 4" text-anchor="end" font-size="11" class="fill-muted-foreground">{{ t }}</text>
    </g>
    <text v-for="l in xLabels" :key="l.i" :x="x(l.i)" :y="H - 6" :text-anchor="l.anchor" font-size="11" class="fill-muted-foreground">{{ l.text }}</text>
    <path v-if="area" :d="area" class="fill-primary" opacity="0.1" />
    <path v-if="line" :d="line" fill="none" class="stroke-primary" stroke-width="2.4" stroke-linejoin="round" />
    <circle v-if="last" :cx="x(points.length - 1)" :cy="y(last.value)" r="4" class="fill-primary" />
  </svg>
</template>
