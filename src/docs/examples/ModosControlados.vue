<script setup lang="ts">
import { computed, ref } from 'vue'

import { MarkdownEditor, type MarkdownEditorViewMode } from '../../components/MarkdownEditor'

const props = withDefaults(defineProps<{ theme: 'dark' | 'light', locale?: 'pt-BR' | 'en-US' }>(), { locale: 'pt-BR' })

const modes: MarkdownEditorViewMode[] = ['editor', 'notion', 'preview']
const mode = ref<MarkdownEditorViewMode>('notion')
const editedContent = ref<string>()
const content = computed({
  get: () => editedContent.value ?? (props.locale === 'en-US'
    ? '# Editing modes\n\nThe same Markdown appears in all three modes.'
    : '# Modos de edição\n\nO mesmo Markdown aparece nos três modos.'),
  set: (value: string) => { editedContent.value = value }
})
</script>

<template>
  <div class="example-actions">
    <button v-for="item in modes" :key="item" type="button" :aria-pressed="mode === item" @click="mode = item">
      {{ item }}
    </button>
    <output>{{ locale === 'en-US' ? 'Current mode' : 'Modo atual' }} · {{ mode }}</output>
  </div>
  <MarkdownEditor
    v-model="content"
    v-model:mode="mode"
    :modes="modes"
    :theme="theme"
    :preferences-key="false"
    :language="locale"
  />
</template>
