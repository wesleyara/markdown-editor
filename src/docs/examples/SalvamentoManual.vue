<script setup lang="ts">
import { computed, ref } from 'vue'

import { MarkdownEditor, type MarkdownEditorSaveContext } from '../../components/MarkdownEditor'

const props = withDefaults(defineProps<{ theme: 'dark' | 'light', locale?: 'pt-BR' | 'en-US' }>(), { locale: 'pt-BR' })

const editedContent = ref<string>()
const content = computed({
  get: () => editedContent.value ?? (props.locale === 'en-US'
    ? '# My note\n\nEdit this text and save.'
    : '# Minha nota\n\nAltere este texto e salve.'),
  set: (value: string) => { editedContent.value = value }
})
const saved = ref<{ markdown: string, reason: MarkdownEditorSaveContext['reason'] }>()

function save(markdown: string, { reason }: MarkdownEditorSaveContext) {
  saved.value = { markdown, reason }
}
</script>

<template>
  <MarkdownEditor
    v-model="content"
    :on-save="save"
    :theme="theme"
    :preferences-key="false"
    document-id="doc-exemplo-salvamento"
    :language="locale"
  />
  <details v-if="saved" class="disclosure">
    <summary>{{ locale === 'en-US' ? 'Last saved Markdown' : 'Último Markdown salvo' }} · {{ saved.reason }}</summary>
    <pre>{{ saved.markdown }}</pre>
  </details>
</template>
