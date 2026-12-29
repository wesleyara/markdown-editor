<script setup lang="ts">
import type { Component } from 'vue'

import { computed, nextTick, onMounted, ref, useTemplateRef, watch } from 'vue'

import type { EditorRuntime } from '../core/runtime'
import type { ToolbarContext } from '../models/markdown-toolbar.models'

import { matchScore } from '../utils/actions'
import { visibleArea } from '../utils/visible-area'

export interface ResolvedSlashItem {
  key: string
  label: string
  description?: string
  group: string
  icon?: Component
  keywords?: string
  run: (ctx: ToolbarContext) => void
}

const props = defineProps<{
  runtime: EditorRuntime
  ctx: ToolbarContext
  items: ResolvedSlashItem[]
  root: HTMLElement | null
  /** Muda quando o editor rola ou se atualiza: hora de reposicionar. */
  tick: number
  emptyLabel: string
  title: string
}>()

const { slash } = props.runtime
const active = ref(0)
const list = useTemplateRef('list')
const position = ref<{ bottom?: string, left: string, maxHeight: string, top?: string } | null>(null)

const visible = computed(() =>
  props.items
    .map(item => ({ item, score: matchScore(slash.query, item.label, `${item.keywords ?? ''} ${item.group}`) }))
    .filter((r): r is { item: ResolvedSlashItem, score: number } => r.score !== null)
    // Sem busca, a ordem original (agrupada); com busca, os melhores primeiro.
    .sort((a, b) => a.score - b.score)
    .map(r => r.item)
)
const searching = computed(() => slash.query.trim() !== '')

const MENU_HEIGHT = 340
const MENU_WIDTH = 288

function place() {
  const view = props.ctx.getView()
  if (!slash.open || !view || !props.root) return
  const at = view.coordsAtPos(slash.from)
  if (!at) return
  const box = props.root.getBoundingClientRect()
  const area = visibleArea(props.root)
  const below = area.bottom - at.bottom - 16
  const above = at.top - area.top - 16
  const left = `${Math.max(4, Math.min(at.left - box.left, box.width - MENU_WIDTH - 4))}px`
  position.value = below >= Math.min(MENU_HEIGHT, 220) || below >= above
    ? { left, maxHeight: `${Math.min(MENU_HEIGHT, below)}px`, top: `${at.bottom - box.top + 6}px` }
    : { bottom: `${box.bottom - at.top + 6}px`, left, maxHeight: `${Math.min(MENU_HEIGHT, above)}px` }
}

function select(item: ResolvedSlashItem | undefined) {
  const view = props.ctx.getView()
  if (!item || !view) return
  const { from, to } = slash
  slash.open = false
  view.dispatch({ changes: { from, to }, userEvent: 'delete.slash' })
  item.run(props.ctx)
}

function onKey(key: string): boolean {
  if (key === 'Escape') {
    slash.open = false
    return true
  }
  // Sem resultado, Enter e setas voltam a ser do texto.
  if (!visible.value.length) {
    slash.open = false
    return false
  }
  if (key === 'Enter' || key === 'Tab') select(visible.value[active.value])
  else {
    const step = key === 'ArrowDown' ? 1 : -1
    active.value = (active.value + step + visible.value.length) % visible.value.length
    void nextTick(() => list.value?.querySelector('.is-active')?.scrollIntoView({ block: 'nearest' }))
  }
  return true
}

const { runtime } = props
onMounted(() => {
  runtime.onSlashKey = onKey
})
watch(() => [slash.open, slash.query], () => {
  active.value = 0
})
watch(() => [slash.open, slash.from, props.tick], () => {
  void nextTick(place)
})
</script>

<template>
  <div
    v-if="slash.open && position"
    class="mde-popover mde-slash"
    :style="position"
    @mousedown.prevent
  >
    <ul
      ref="list"
      class="mde-slash-list"
      role="listbox"
      :aria-label="props.title"
    >
      <template
        v-for="(item, i) in visible"
        :key="item.key"
      >
        <li
          v-if="!searching && item.group !== visible[i - 1]?.group"
          class="mde-slash-group"
          role="presentation"
        >
          {{ item.group }}
        </li>
        <li
          role="option"
          class="mde-slash-item"
          :class="{ 'is-active': i === active }"
          :aria-selected="i === active"
          @mousemove="active = i"
          @click="select(item)"
        >
          <span class="mde-slash-icon">
            <component
              :is="item.icon"
              v-if="item.icon"
              class="mde-icon"
            />
          </span>
          <span class="mde-slash-label">{{ item.label }}</span>
          <kbd
            v-if="item.description"
            class="mde-slash-description"
          >{{ item.description }}</kbd>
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
</template>
