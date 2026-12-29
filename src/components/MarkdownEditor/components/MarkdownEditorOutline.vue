<script setup lang="ts">
import { computed } from 'vue'

import type { OutlineItem } from '../utils/document-stats'

const props = defineProps<{ items: OutlineItem[], title: string, emptyLabel: string, activeLine: number }>()
const emit = defineEmits<{ select: [item: OutlineItem, index: number] }>()

const base = computed(() => Math.min(6, ...props.items.map(i => i.level)))
/** Seção onde o cursor está: o último título antes dele. */
const current = computed(() => props.items.filter(i => i.line <= props.activeLine).length - 1)
</script>

<template>
  <nav
    class="mde-outline"
    :aria-label="props.title"
  >
    <span class="mde-label">{{ props.title }}</span>
    <button
      v-for="(item, i) in props.items"
      :key="item.line"
      type="button"
      class="mde-outline-item"
      :class="{ 'is-active': i === current }"
      :style="{ paddingLeft: `${10 + (item.level - base) * 12}px` }"
      :title="item.text"
      @click="emit('select', item, i)"
    >
      {{ item.text }}
    </button>
    <p
      v-if="!props.items.length"
      class="mde-outline-empty"
    >
      {{ props.emptyLabel }}
    </p>
  </nav>
</template>
