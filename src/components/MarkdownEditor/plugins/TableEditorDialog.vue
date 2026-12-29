<script setup lang="ts">
import type { Themes } from 'md-editor-v3'

import { Minus, Plus } from '@lucide/vue'
import { DialogContent, DialogPortal, DialogRoot, DialogTitle } from 'reka-ui'
import { ref } from 'vue'

import type { MarkdownEditorMessages } from '../utils/i18n'

import { dialogAttrs } from '../utils/appearance'
import { formatTable, parseTable } from '../utils/table'

const props = defineProps<{ theme: Themes, messages: MarkdownEditorMessages, source?: string }>()
const emit = defineEmits<{ insert: [markdown: string], close: [] }>()

const MIN_COLS = 1
const MAX_COLS = 20
const MIN_ROWS = 1
const MAX_ROWS = 200

const headers = ref<string[]>([])
const body = ref<string[][]>([])
/** Linha de alinhamento por coluna (`:---`, `---:`…), preservada ao editar uma tabela existente. */
const aligns = ref<string[]>([])

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value))

function reset() {
  const parsed = props.source ? parseTable(props.source) : null
  if (parsed) {
    headers.value = parsed.headers
    aligns.value = parsed.aligns
    body.value = parsed.rows
    return
  }
  headers.value = Array.from({ length: 3 }, (_, i) => `${props.messages.tableHeader} ${i + 1}`)
  body.value = Array.from({ length: 2 }, () => Array<string>(3).fill(''))
}

function resizeCols(delta: number) {
  const next = clamp(headers.value.length + delta, MIN_COLS, MAX_COLS)
  if (next > headers.value.length) {
    headers.value.push(`${props.messages.tableHeader} ${next}`)
    body.value.forEach(row => row.push(''))
  } else if (next < headers.value.length) {
    headers.value.pop()
    body.value.forEach(row => row.pop())
  }
}

function resizeRows(delta: number) {
  const next = clamp(body.value.length + delta, MIN_ROWS, MAX_ROWS)
  if (next > body.value.length) body.value.push(Array<string>(headers.value.length).fill(''))
  else if (next < body.value.length) body.value.pop()
}

function insert() {
  emit('insert', formatTable({ aligns: aligns.value, headers: headers.value, rows: body.value }))
  emit('close')
}

reset()
</script>

<template>
  <DialogRoot
    :open="true"
    @update:open="emit('close')"
  >
    <DialogPortal>
      <DialogContent
        class="mde-root mde-overlay"
        v-bind="dialogAttrs(props.theme)"
        :aria-describedby="undefined"
        @click.self="emit('close')"
      >
        <DialogTitle class="mde-sr-only">
          {{ props.messages.tableEditor }}
        </DialogTitle>
        <div class="mde-dialog">
          <div class="mde-dialog-header">
            <span class="mde-dialog-title">{{ props.messages.tableEditor }}</span>
            <div class="mde-counters">
              <div class="mde-counter">
                <span class="mde-label">{{ props.messages.tableColumns }}</span>
                <div class="mde-counter-controls">
                  <button
                    type="button"
                    class="mde-btn"
                    :title="props.messages.tableRemove"
                    :aria-label="`${props.messages.tableRemove} ${props.messages.tableColumns}`"
                    :disabled="headers.length <= MIN_COLS"
                    @click="resizeCols(-1)"
                  >
                    <Minus class="mde-icon" />
                  </button>
                  <span class="mde-counter-value">{{ headers.length }}</span>
                  <button
                    type="button"
                    class="mde-btn"
                    :title="props.messages.tableAdd"
                    :aria-label="`${props.messages.tableAdd} ${props.messages.tableColumns}`"
                    :disabled="headers.length >= MAX_COLS"
                    @click="resizeCols(1)"
                  >
                    <Plus class="mde-icon" />
                  </button>
                </div>
              </div>
              <div class="mde-counter">
                <span class="mde-label">{{ props.messages.tableRows }}</span>
                <div class="mde-counter-controls">
                  <button
                    type="button"
                    class="mde-btn"
                    :title="props.messages.tableRemove"
                    :aria-label="`${props.messages.tableRemove} ${props.messages.tableRows}`"
                    :disabled="body.length <= MIN_ROWS"
                    @click="resizeRows(-1)"
                  >
                    <Minus class="mde-icon" />
                  </button>
                  <span class="mde-counter-value">{{ body.length }}</span>
                  <button
                    type="button"
                    class="mde-btn"
                    :title="props.messages.tableAdd"
                    :aria-label="`${props.messages.tableAdd} ${props.messages.tableRows}`"
                    :disabled="body.length >= MAX_ROWS"
                    @click="resizeRows(1)"
                  >
                    <Plus class="mde-icon" />
                  </button>
                </div>
              </div>
            </div>
          </div>

          <div class="mde-dialog-body">
            <table class="mde-table-grid">
              <thead>
                <tr>
                  <th
                    v-for="(_, ci) in headers"
                    :key="ci"
                  >
                    <input
                      v-model="headers[ci]"
                      class="mde-cell mde-cell--header"
                      :placeholder="`${props.messages.tableHeader} ${ci + 1}`"
                    >
                  </th>
                </tr>
              </thead>
              <tbody>
                <tr
                  v-for="(row, ri) in body"
                  :key="ri"
                >
                  <td
                    v-for="(_, ci) in row"
                    :key="ci"
                  >
                    <input
                      v-model="body[ri]![ci]"
                      class="mde-cell"
                    >
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <div class="mde-dialog-footer">
            <button
              type="button"
              class="mde-btn mde-btn--outline"
              @click="emit('close')"
            >
              {{ props.messages.tableCancel }}
            </button>
            <button
              type="button"
              class="mde-btn mde-btn--primary"
              @click="insert"
            >
              {{ props.source ? props.messages.tableUpdate : props.messages.tableInsert }}
            </button>
          </div>
        </div>
      </DialogContent>
    </DialogPortal>
  </DialogRoot>
</template>
