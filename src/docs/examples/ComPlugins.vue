<script setup lang="ts">
import { computed, ref } from 'vue'

import { allPlugins, MarkdownEditor } from '../../components/MarkdownEditor'

const props = withDefaults(defineProps<{ theme: 'dark' | 'light', locale?: 'pt-BR' | 'en-US' }>(), { locale: 'pt-BR' })

const plugins = allPlugins()
const editedContent = ref<string>()
const content = computed({
  get: () => editedContent.value ?? (props.locale === 'en-US'
    ? `## Planning

| Deliverable | Status |
| --- | --- |
| User guide | In review |
| Examples | Ready |
`
    : `## Planejamento

| Entrega | Estado |
| --- | --- |
| Guia de uso | Em revisão |
| Exemplos | Prontos |
`),
  set: (value: string) => { editedContent.value = value }
})
</script>

<template>
  <MarkdownEditor v-model="content" :plugins="plugins" :theme="theme" :preferences-key="false" :language="locale" />
</template>
