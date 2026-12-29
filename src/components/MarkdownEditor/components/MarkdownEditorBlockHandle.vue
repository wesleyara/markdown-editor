<script setup lang="ts">
import {
  ArrowDown, ArrowUp, Copy, GripVertical, Heading1, Heading2, Heading3, List, ListOrdered, ListTodo, Pilcrow, Plus, Quote, Repeat2, Trash2
} from '@lucide/vue'
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'

import type { EditorBlock } from '../core/blocks'
import type { BlockType } from '../core/formatting'
import type { MarkdownEditorDropdownItem } from '../models/markdown-editor-dropdown-menu.models'
import type { ToolbarContext } from '../models/markdown-toolbar.models'
import type { MarkdownEditorMessages } from '../utils/i18n'

import { blockAt, deleteBlockSpec, dropTargets, duplicateBlockSpec, moveBlockSpec } from '../core/blocks'
import { setBlockType } from '../core/formatting'
import MarkdownEditorDropdownMenu from './MarkdownEditorDropdownMenu.vue'

/** Alça à esquerda do bloco sob o mouse: `+` adiciona abaixo, `⋮⋮` arrasta ou abre as opções. */
const props = defineProps<{
  ctx: ToolbarContext
  messages: MarkdownEditorMessages
  root: HTMLElement | null
  surface: HTMLElement | null
  tick: number
}>()

const block = ref<EditorBlock | null>(null)
const position = ref<{ left: string, top: string } | null>(null)
const indicator = ref<{ left: string, top: string, width: string } | null>(null)
const dragging = ref(false)
const menuOpen = ref(false)
let target: null | number = null
let suppressClick = false
/** Botão pressionado na alça: o bloco agarrado não muda mais, mesmo antes de o arraste começar. */
let grabbed = false

const HANDLE_WIDTH = 48

function lineTop(pos: number) {
  const view = props.ctx.getView()!
  return view.lineBlockAt(pos).top + view.documentTop
}

function place() {
  const view = props.ctx.getView()
  if (!view || !block.value || !props.root || !props.surface) return
  if (block.value.to > view.state.doc.length) {
    hide()
    return
  }
  const box = props.root.getBoundingClientRect()
  const area = props.surface.getBoundingClientRect()
  const content = view.contentDOM.getBoundingClientRect()
  const padding = Number.parseFloat(getComputedStyle(view.contentDOM).paddingLeft) || 0
  const text = view.coordsAtPos(block.value.from, 1)
  const top = lineTop(block.value.from)
  // Centraliza na primeira linha de texto; blocos renderizados usam o topo deles.
  const middle = text && text.bottom - text.top < 60 ? (text.top + text.bottom) / 2 : top + 20
  if (middle < area.top || middle > area.bottom - 8) {
    position.value = null
    return
  }
  position.value = {
    left: `${Math.max(2, content.left + padding - HANDLE_WIDTH - 6 - box.left)}px`,
    top: `${middle - 12 - box.top}px`
  }
}

function hide() {
  block.value = null
  position.value = null
}

function onMove(event: PointerEvent) {
  const view = props.ctx.getView()
  if (!view || grabbed || menuOpen.value || event.pointerType === 'touch' || view.state.readOnly) return
  if ((event.target as HTMLElement).closest('.mde-handle')) return
  const info = view.lineBlockAtHeight(event.clientY - view.documentTop)
  const next = blockAt(view.state, info.from)
  if (!next || next.kind === 'Frontmatter') {
    hide()
    return
  }
  if (next.from === block.value?.from && next.to === block.value.to && position.value) return
  block.value = next
  place()
}

function onLeave(event: PointerEvent) {
  if (grabbed || menuOpen.value) return
  if (props.root?.contains(event.relatedTarget as Node | null)) return
  hide()
}

function dispatch(spec: ReturnType<typeof moveBlockSpec>) {
  const view = props.ctx.getView()
  if (!view || !spec) return
  view.dispatch(spec)
  view.focus()
  hide()
}

function addBelow() {
  const view = props.ctx.getView()
  const current = block.value
  if (!view || !current) return
  const lead = current.kind === 'ListItem' ? '\n' : '\n\n'
  const next = current.to < view.state.doc.length && current.kind === 'ListItem' ? '\n' : ''
  // Como se fosse digitado: o menu `/` abre junto.
  view.dispatch({
    changes: { from: current.to, insert: `${current.kind === 'ListItem' ? '\n' : ''}${lead}/${next}` },
    selection: { anchor: current.to + lead.length + (current.kind === 'ListItem' ? 2 : 1) },
    scrollIntoView: true,
    userEvent: 'input.type'
  })
  view.focus()
  hide()
}

/** Sobe ou desce um bloco inteiro, pulando o vizinho. */
function shift(direction: -1 | 1) {
  const view = props.ctx.getView()
  const current = block.value
  if (!view || !current) return
  const targets = dropTargets(view.state)
  const to = direction < 0
    ? targets.filter(t => t < current.from).at(-1)
    : targets.filter(t => t > current.to)[1] ?? view.state.doc.length
  if (to !== undefined) dispatch(moveBlockSpec(view.state, current, to))
}

function turnInto(type: BlockType) {
  const view = props.ctx.getView()
  if (!view || !block.value) return
  view.dispatch({ selection: { anchor: block.value.from, head: block.value.to } })
  setBlockType(view, type, false)
  view.dispatch({ selection: { anchor: view.state.selection.main.to } })
  hide()
}

const convertible = computed(() => /Paragraph|Heading|ListItem|Blockquote/.test(block.value?.kind ?? ''))

const items = computed<MarkdownEditorDropdownItem[]>(() => {
  const t = props.messages
  const turn = (key: BlockType, label: string, icon: MarkdownEditorDropdownItem['icon']) =>
    ({ key, label, icon, onSelect: () => turnInto(key) })
  return [
    ...(convertible.value
      ? [{
          key: 'turn',
          label: t.turnInto,
          icon: Repeat2,
          children: [
            turn('paragraph', t.paragraph, Pilcrow), turn('h1', `${t.heading} 1`, Heading1), turn('h2', `${t.heading} 2`, Heading2),
            turn('h3', `${t.heading} 3`, Heading3), turn('bulletList', t.unorderedList, List), turn('orderedList', t.orderedList, ListOrdered),
            turn('task', t.task, ListTodo), turn('quote', t.quote, Quote)
          ]
        }]
      : []),
    { key: 'duplicate', label: t.duplicate, icon: Copy, onSelect: () => act(duplicateBlockSpec) },
    { key: 'up', label: t.moveUp, icon: ArrowUp, onSelect: () => shift(-1) },
    { key: 'down', label: t.moveDown, icon: ArrowDown, onSelect: () => shift(1) },
    { key: 'delete', label: t.remove, icon: Trash2, onSelect: () => act(deleteBlockSpec) }
  ]
})

function act(spec: typeof deleteBlockSpec) {
  const view = props.ctx.getView()
  if (view && block.value) dispatch(spec(view.state, block.value))
}

// ---------- arrastar ----------

function onGrab(event: PointerEvent) {
  if (event.button !== 0 || !block.value) return
  const start = { x: event.clientX, y: event.clientY }
  const view = props.ctx.getView()!
  const targets = dropTargets(view.state)
  suppressClick = false
  grabbed = true

  const move = (e: PointerEvent) => {
    if (!dragging.value && Math.hypot(e.clientX - start.x, e.clientY - start.y) < 5) return
    e.preventDefault()
    dragging.value = true
    const area = props.surface!.getBoundingClientRect()
    if (e.clientY < area.top + 32) view.scrollDOM.scrollTop -= 12
    else if (e.clientY > area.bottom - 32) view.scrollDOM.scrollTop += 12

    let best = Number.POSITIVE_INFINITY
    let y = 0
    for (const t of targets) {
      const info = view.lineBlockAt(t)
      const at = (t === view.state.doc.length ? info.bottom : info.top) + view.documentTop
      if (Math.abs(at - e.clientY) < best) {
        best = Math.abs(at - e.clientY)
        target = t
        y = at
      }
    }
    const box = props.root!.getBoundingClientRect()
    const content = view.contentDOM.getBoundingClientRect()
    const style = getComputedStyle(view.contentDOM)
    const left = Number.parseFloat(style.paddingLeft) || 0
    const right = Number.parseFloat(style.paddingRight) || 0
    indicator.value = {
      left: `${content.left + left - box.left}px`,
      top: `${Math.max(area.top, Math.min(y, area.bottom)) - box.top - 1}px`,
      width: `${content.width - left - right}px`
    }
  }
  const stop = (drop: boolean) => {
    grabbed = false
    window.removeEventListener('pointermove', move)
    window.removeEventListener('pointerup', up)
    window.removeEventListener('pointercancel', cancel)
    window.removeEventListener('keydown', key, true)
    suppressClick = dragging.value
    if (drop && dragging.value && target !== null && block.value) dispatch(moveBlockSpec(view.state, block.value, target))
    dragging.value = false
    indicator.value = null
    target = null
  }
  const up = () => stop(true)
  const cancel = () => stop(false)
  const key = (e: KeyboardEvent) => {
    if (e.key !== 'Escape') return
    e.preventDefault()
    e.stopPropagation()
    stop(false)
  }
  window.addEventListener('pointermove', move)
  window.addEventListener('pointerup', up)
  window.addEventListener('pointercancel', cancel)
  window.addEventListener('keydown', key, true)
}

function onClick(toggle: () => void) {
  if (suppressClick) suppressClick = false
  else toggle()
}

onMounted(() => {
  props.surface?.addEventListener('pointermove', onMove)
  props.root?.addEventListener('pointerleave', onLeave)
})
onBeforeUnmount(() => {
  props.surface?.removeEventListener('pointermove', onMove)
  props.root?.removeEventListener('pointerleave', onLeave)
})
watch(() => props.tick, () => {
  if (block.value && !dragging.value && !menuOpen.value) place()
}, { flush: 'post' })
</script>

<template>
  <div
    v-if="position"
    class="mde-handle"
    :class="{ 'is-dragging': dragging }"
    :style="position"
  >
    <button
      type="button"
      class="mde-handle-btn"
      :data-tip="props.messages.blockAdd"
      :aria-label="props.messages.blockAdd"
      @mousedown.prevent
      @click="addBelow"
    >
      <Plus class="mde-icon" />
    </button>
    <MarkdownEditorDropdownMenu
      :items="items"
      @update:open="menuOpen = $event"
    >
      <template #default="{ toggle, open }">
        <button
          type="button"
          class="mde-handle-btn mde-handle-grip"
          :data-tip="props.messages.blockMenu"
          :aria-label="props.messages.blockMenu"
          aria-haspopup="menu"
          :aria-expanded="open"
          @pointerdown="onGrab"
          @click="onClick(toggle)"
        >
          <GripVertical class="mde-icon" />
        </button>
      </template>
    </MarkdownEditorDropdownMenu>
  </div>
  <div
    v-if="indicator"
    class="mde-drop-indicator"
    :style="indicator"
  />
</template>
