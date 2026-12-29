<script setup lang="ts">
import { Check } from '@lucide/vue'
import { computed, nextTick, ref, useTemplateRef, watch } from 'vue'

import type { EditorRuntime } from '../core/runtime'
import type { ToolbarContext } from '../models/markdown-toolbar.models'
import type { MarkdownEditorMessages } from '../utils/i18n'

import { setCodeLanguage } from '../core/code-block'
import { matchScore } from '../utils/actions'
import { CODE_LANGUAGES, findCodeLanguage, isPlainText } from '../utils/code-languages'
import { visibleArea } from '../utils/visible-area'

/** Lista com busca para trocar a linguagem do bloco de código cujo cabeçalho foi clicado. */
const props = defineProps<{
  runtime: EditorRuntime
  ctx: ToolbarContext
  root: HTMLElement | null
  /** Muda quando o editor rola ou se atualiza: hora de reposicionar. */
  tick: number
  messages: MarkdownEditorMessages
}>()

interface Option { label: string, value: string }

const WIDTH = 220
const HEIGHT = 300

const { codeMenu } = props.runtime
const query = ref('')
const active = ref(0)
const position = ref<Record<string, string> | null>(null)
const menu = useTemplateRef('menu')
const input = useTemplateRef('input')

const current = computed(() => isPlainText(codeMenu.language) ? '' : findCodeLanguage(codeMenu.language)?.value ?? codeMenu.language)
const options = computed<Option[]>(() => {
  const typed = query.value.trim()
  const exact = typed && findCodeLanguage(typed)?.value
  const found = [{ aliases: 'text txt texto plain', label: props.messages.plainText, value: '' }, ...CODE_LANGUAGES]
    .map(l => ({ l, score: matchScore(typed, l.label, `${l.value} ${l.aliases ?? ''}`) }))
    .filter((r): r is { l: Option & { aliases: string }, score: number } => r.score !== null)
    // O apelido exato vem primeiro: `ts` é TypeScript, não TSX.
    .sort((a, b) => Number(b.l.value === exact) - Number(a.l.value === exact) || a.score - b.score)
    .map(({ l }): Option => ({ label: l.label, value: l.value }))
  // Linguagem fora da lista: vale o que foi digitado.
  if (!found.length && /^[^\s`]+$/.test(typed)) return [{ label: typed, value: typed }]
  return found
})

function scrollToActive() {
  void nextTick(() => menu.value?.querySelector('.is-active')?.scrollIntoView({ block: 'nearest' }))
}

function close(focus = true) {
  codeMenu.anchor = null
  if (focus) props.ctx.focus()
}

function place() {
  const { anchor } = codeMenu
  if (!anchor || !props.root) return
  // O cabeçalho saiu da tela (rolagem) ou foi refeito.
  if (!anchor.isConnected) return close(false)
  const box = props.root.getBoundingClientRect()
  const at = anchor.getBoundingClientRect()
  const area = visibleArea(props.root)
  const below = area.bottom - at.bottom - 12
  const above = at.top - area.top - 12
  const left = `${Math.max(4, Math.min(at.left - box.left, box.width - WIDTH - 4))}px`
  position.value = below >= Math.min(HEIGHT, 200) || below >= above
    ? { left, maxHeight: `${Math.min(HEIGHT, below)}px`, top: `${at.bottom - box.top + 4}px` }
    : { bottom: `${box.bottom - at.top + 4}px`, left, maxHeight: `${Math.min(HEIGHT, above)}px` }
}

function select(option: Option | undefined) {
  const view = props.ctx.getView()
  if (!option || !view) return
  setCodeLanguage(view, codeMenu.from, option.value)
  close()
}

function onKeydown(event: KeyboardEvent) {
  event.stopPropagation()
  const total = options.value.length
  if (event.key === 'Escape') close()
  else if (event.key === 'Enter') select(options.value[active.value])
  else if ((event.key === 'ArrowDown' || event.key === 'ArrowUp') && total) {
    active.value = (active.value + (event.key === 'ArrowDown' ? 1 : -1) + total) % total
    scrollToActive()
  } else if (event.key !== 'Tab') return
  event.preventDefault()
}

function onFocusout(event: FocusEvent) {
  if (!menu.value?.contains(event.relatedTarget as Node | null)) close(false)
}

watch(() => codeMenu.anchor, async (anchor) => {
  position.value = null
  if (!anchor) return
  query.value = ''
  place()
  await nextTick()
  active.value = Math.max(0, options.value.findIndex(o => o.value === current.value))
  input.value?.focus({ preventScroll: true })
  scrollToActive()
})
watch(query, () => {
  active.value = 0
})
watch(() => props.tick, () => void nextTick(place))
</script>

<template>
  <div
    v-if="codeMenu.anchor && position"
    ref="menu"
    class="mde-popover mde-language"
    role="dialog"
    :aria-label="props.messages.codeLanguage"
    :style="position"
    @keydown="onKeydown"
    @focusout="onFocusout"
  >
    <input
      ref="input"
      v-model="query"
      class="mde-palette-input"
      type="text"
      role="combobox"
      aria-expanded="true"
      :aria-label="props.messages.codeLanguage"
      :placeholder="props.messages.codeLanguageSearch"
      autocomplete="off"
      spellcheck="false"
    >
    <ul
      class="mde-palette-list"
      role="listbox"
      :aria-label="props.messages.codeLanguage"
      @mousedown.prevent
    >
      <li
        v-for="(option, i) in options"
        :key="option.value"
        class="mde-palette-item"
        :class="{ 'is-active': i === active }"
        role="option"
        :aria-selected="option.value === current"
        @mousemove="active = i"
        @click="select(option)"
      >
        <span class="mde-palette-label">{{ option.label }}</span>
        <Check
          v-if="option.value === current"
          class="mde-icon"
        />
      </li>
      <li
        v-if="!options.length"
        class="mde-slash-empty"
      >
        {{ props.messages.paletteEmpty }}
      </li>
    </ul>
  </div>
</template>
