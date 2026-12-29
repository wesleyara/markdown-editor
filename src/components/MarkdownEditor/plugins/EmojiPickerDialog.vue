<script setup lang="ts">
import type { Themes } from 'md-editor-v3'

import { DialogContent, DialogPortal, DialogRoot, DialogTitle } from 'reka-ui'
import { computed, ref } from 'vue'

import { dialogAttrs } from '../utils/appearance'
import { emojiTabs } from './emoji-data'

const props = defineProps<{ theme: Themes }>()
const emit = defineEmits<{ pick: [emoji: string], close: [] }>()

const active = ref(emojiTabs[0]!.key)
const query = ref('')

const visible = computed(() => {
  const term = query.value.trim().toLowerCase()
  if (!term) return emojiTabs.find(tab => tab.key === active.value)!.emojis
  // com busca, procura em todas as abas (sem repetir o mesmo emoji)
  const seen = new Set<string>()
  return emojiTabs.flatMap(tab => tab.emojis).filter((item) => {
    if (seen.has(item.e) || !item.n.toLowerCase().includes(term)) return false
    seen.add(item.e)
    return true
  })
})

function pick(emoji: string) {
  emit('pick', emoji)
  emit('close')
}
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
          Emojis
        </DialogTitle>
        <div class="mde-dialog mde-emoji-dialog">
          <div class="mde-dialog-header">
            <span class="mde-dialog-title">Emojis</span>
            <input
              v-model="query"
              class="mde-cell mde-emoji-search"
              placeholder="Buscar…"
              autofocus
            >
          </div>
          <div
            class="mde-emoji-tabs"
            role="tablist"
          >
            <button
              v-for="tab in emojiTabs"
              :key="tab.key"
              type="button"
              role="tab"
              class="mde-emoji-tab"
              :class="{ 'is-active': !query && active === tab.key }"
              :aria-selected="!query && active === tab.key"
              @click="active = tab.key; query = ''"
            >
              <span aria-hidden="true">{{ tab.icon }}</span>
              {{ tab.label }}
            </button>
          </div>
          <div class="mde-dialog-body">
            <div
              v-if="visible.length"
              class="mde-emoji-grid"
            >
              <button
                v-for="item in visible"
                :key="item.e"
                type="button"
                class="mde-emoji-item"
                :title="item.n"
                :aria-label="item.n"
                @click="pick(item.e)"
              >
                {{ item.e }}
              </button>
            </div>
            <p
              v-else
              class="mde-emoji-empty"
            >
              Nenhum emoji encontrado.
            </p>
          </div>
        </div>
      </DialogContent>
    </DialogPortal>
  </DialogRoot>
</template>
