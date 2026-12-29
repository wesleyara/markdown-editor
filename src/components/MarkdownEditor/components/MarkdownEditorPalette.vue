<script setup lang="ts">
import type { Component } from 'vue'

import { computed, nextTick, onMounted, ref, useTemplateRef, watch } from 'vue'

import { matchScore } from '../utils/actions'

export interface PaletteItem { group: string, icon?: Component, key: string, keys: string[], label: string, run: () => void }

/** Paleta de comandos (Ctrl+Shift+P) e, com `mode="shortcuts"`, a ajuda de atalhos. */
const props = defineProps<{
  items: PaletteItem[]
  mode: 'commands' | 'shortcuts'
  title: string
  placeholder: string
  emptyLabel: string
}>()
const emit = defineEmits<{ close: [] }>()

const query = ref('')
const active = ref(0)
const input = useTemplateRef('input')
const list = useTemplateRef('list')

const visible = computed(() =>
  props.items
    .filter(item => props.mode === 'commands' || item.keys.length)
    .map(item => ({ item, score: matchScore(query.value, item.label, `${item.group} ${item.keys.join(' ')}`) }))
    .filter((r): r is { item: PaletteItem, score: number } => r.score !== null)
    .sort((a, b) => a.score - b.score)
    .map(r => r.item)
)

function run(item: PaletteItem | undefined) {
  if (!item) return
  emit('close')
  // Depois de fechar: a ação pode devolver o foco ao texto ou abrir outro diálogo.
  void nextTick(item.run)
}

function onKeydown(event: KeyboardEvent) {
  const total = visible.value.length
  if (event.key === 'Escape') emit('close')
  else if (event.key === 'Enter') run(visible.value[active.value])
  else if ((event.key === 'ArrowDown' || event.key === 'ArrowUp') && total) {
    active.value = (active.value + (event.key === 'ArrowDown' ? 1 : -1) + total) % total
    void nextTick(() => list.value?.querySelector('.is-active')?.scrollIntoView({ block: 'nearest' }))
  } else if (event.key !== 'Tab') {
    event.stopPropagation()
    return
  }
  // O Tab fica preso no campo; o Esc fecha só a paleta, não a tela cheia ou o modal por baixo.
  event.preventDefault()
  event.stopPropagation()
}

watch(query, () => {
  active.value = 0
})
onMounted(() => input.value?.focus())
</script>

<template>
  <div
    class="mde-palette-backdrop"
    @mousedown.self.prevent="emit('close')"
  >
    <div
      class="mde-popover mde-palette"
      role="dialog"
      aria-modal="true"
      :aria-label="props.title"
      @keydown="onKeydown"
    >
      <input
        ref="input"
        v-model="query"
        class="mde-palette-input"
        type="text"
        role="combobox"
        aria-expanded="true"
        :aria-label="props.title"
        :placeholder="props.placeholder"
        autocomplete="off"
        spellcheck="false"
      >
      <ul
        ref="list"
        class="mde-palette-list"
        role="listbox"
        :aria-label="props.title"
      >
        <template
          v-for="(item, i) in visible"
          :key="item.key"
        >
          <li
            v-if="!query && item.group !== visible[i - 1]?.group"
            class="mde-slash-group"
            role="presentation"
          >
            {{ item.group }}
          </li>
          <li
            class="mde-palette-item"
            :class="{ 'is-active': i === active }"
            role="option"
            :aria-selected="i === active"
            @mousedown.prevent
            @mousemove="active = i"
            @click="run(item)"
          >
            <component
              :is="item.icon"
              v-if="item.icon"
              class="mde-icon"
            />
            <span
              v-else
              class="mde-icon"
            />
            <span class="mde-palette-label">{{ item.label }}</span>
            <kbd
              v-for="key in item.keys"
              :key="key"
              class="mde-kbd"
            >{{ key }}</kbd>
          </li>
        </template>
        <li
          v-if="!visible.length"
          class="mde-slash-empty"
        >
          {{ props.emptyLabel }}
        </li>
      </ul>
    </div>
  </div>
</template>
