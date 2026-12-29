<script setup lang="ts">
import { nextTick, onBeforeUnmount, ref, useTemplateRef, watch } from 'vue'

/** Dica única do editor: mostra o `data-tip` do elemento sob o mouse ou com foco de teclado. */
const props = defineProps<{ root: HTMLElement | null }>()

const DELAY = 350
const GAP = 6
const SHORTCUT = /^(.*) \(((?:Ctrl|Alt|Shift|F\d|[⌘⌥⇧⌃]).*)\)$/

const tip = ref<{ keys?: string, label: string } | null>(null)
const position = ref({ left: '0px', top: '0px' })
const bubble = useTemplateRef('bubble')
let target: HTMLElement | null = null
let timer: ReturnType<typeof setTimeout> | undefined
let hiddenAt = 0

function hide() {
  clearTimeout(timer)
  if (tip.value) hiddenAt = Date.now()
  target = null
  tip.value = null
}

async function show(el: HTMLElement) {
  const text = el.dataset.tip
  if (!text || !el.isConnected || !props.root) return
  const match = SHORTCUT.exec(text)
  tip.value = match ? { keys: match[2], label: match[1]! } : { label: text }
  await nextTick()
  if (!bubble.value || target !== el) return
  const box = props.root.getBoundingClientRect()
  const at = el.getBoundingClientRect()
  const { height, width } = bubble.value.getBoundingClientRect()
  // Na barra de status a dica sobe, para não sair da janela (nem de um modal).
  const above = el.closest('.mde-status, .mde-bubble') !== null
  position.value = {
    left: `${Math.max(4, Math.min(at.left + at.width / 2 - width / 2 - box.left, box.width - width - 4))}px`,
    top: `${(above ? at.top - height - GAP : at.bottom + GAP) - box.top}px`
  }
}

const tipOf = (event: Event) => (event.target as Element).closest?.<HTMLElement>('[data-tip]') ?? null

function onOver(event: PointerEvent) {
  if (event.pointerType === 'touch') return
  const el = tipOf(event)
  if (el === target) return
  hide()
  // Com o menu do botão aberto, a dica só taparia os itens.
  if (!el || el.getAttribute('aria-expanded') === 'true') return
  target = el
  // Passando de um botão para o vizinho, a dica seguinte aparece na hora.
  timer = setTimeout(() => void show(el), Date.now() - hiddenAt < 200 ? 0 : DELAY)
}

function onFocus(event: FocusEvent) {
  const el = tipOf(event)
  if (!el?.matches(':focus-visible')) return
  hide()
  target = el
  void show(el)
}

const EVENTS: [string, (event: never) => void][] = [
  ['pointerover', onOver], ['pointerleave', hide], ['pointerdown', hide], ['keydown', hide], ['focusin', onFocus], ['focusout', hide]
]

function toggle(el: HTMLElement | null | undefined, method: 'addEventListener' | 'removeEventListener') {
  for (const [name, handler] of EVENTS) el?.[method](name, handler as (event: Event) => void)
}

watch(() => props.root, (el, old) => {
  toggle(old, 'removeEventListener')
  toggle(el, 'addEventListener')
}, { immediate: true })
onBeforeUnmount(() => {
  hide()
  toggle(props.root, 'removeEventListener')
})
</script>

<template>
  <div
    v-if="tip"
    ref="bubble"
    class="mde-tooltip"
    role="tooltip"
    :style="position"
  >
    {{ tip.label }}<kbd v-if="tip.keys">{{ tip.keys }}</kbd>
  </div>
</template>
