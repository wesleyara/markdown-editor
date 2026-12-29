<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref, useTemplateRef, watch } from 'vue'

import type { EditorCommand, ToolbarContext } from '../models/markdown-toolbar.models'

import { localize } from '../utils/localize'

/** Barra flutuante sobre a seleção, no modo Notion. */
const props = defineProps<{
  ctx: ToolbarContext
  /** Um grupo por array, separados por divisória. */
  groups: EditorCommand[][]
  hint: (command: EditorCommand) => string
  root: HTMLElement | null
  tick: number
}>()

const position = ref<{ left: string, top: string } | null>(null)
const bar = useTemplateRef('bar')
let pointerDown = false

async function place() {
  const view = props.ctx.getView()
  const range = view?.state.selection.main
  if (!view || !props.root || !range || range.empty || pointerDown || !view.hasFocus || view.state.readOnly
    || !view.state.sliceDoc(range.from, range.to).trim()) {
    position.value = null
    return
  }
  const start = view.coordsAtPos(range.from, 1)
  const end = view.coordsAtPos(range.to, -1)
  if (!start || !end) {
    position.value = null
    return
  }
  // Primeiro passe para existir no DOM e poder ser medida.
  position.value ??= { left: '0px', top: '-9999px' }
  await nextTick()
  if (!bar.value || !props.root) return
  const box = props.root.getBoundingClientRect()
  const { height, width } = bar.value.getBoundingClientRect()
  const sameLine = Math.abs(start.top - end.top) < 4
  const center = sameLine ? (start.left + end.left) / 2 : start.left + width / 2
  const above = start.top - height - 8
  position.value = {
    left: `${Math.max(4, Math.min(center - width / 2 - box.left, box.width - width - 4))}px`,
    top: `${(above > 4 ? above : end.bottom + 8) - box.top}px`
  }
}

function onDown(event: PointerEvent) {
  if (bar.value?.contains(event.target as Node)) return
  pointerDown = true
}
function onUp() {
  if (!pointerDown) return
  pointerDown = false
  setTimeout(() => void place())
}

onMounted(() => {
  document.addEventListener('pointerdown', onDown, true)
  document.addEventListener('pointerup', onUp, true)
})
onBeforeUnmount(() => {
  document.removeEventListener('pointerdown', onDown, true)
  document.removeEventListener('pointerup', onUp, true)
})
watch(() => props.tick, () => void place(), { flush: 'post' })
</script>

<template>
  <div
    v-if="position"
    ref="bar"
    class="mde-popover mde-bubble"
    role="toolbar"
    :style="position"
    @mousedown.prevent
  >
    <template
      v-for="(group, i) in props.groups"
      :key="i"
    >
      <div
        v-if="i > 0"
        class="mde-divider"
      />
      <button
        v-for="command in group"
        :key="command.id"
        type="button"
        class="mde-btn"
        :data-tip="props.hint(command)"
        :aria-label="localize(command.title, props.ctx.getLanguage())"
        @click="command.run(props.ctx)"
      >
        <component
          :is="command.icon"
          class="mde-icon"
        />
      </button>
    </template>
  </div>
</template>
