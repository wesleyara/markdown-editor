<script setup lang="ts">
import { computed, ref } from 'vue'
import { MarkdownEditor } from '../../components/MarkdownEditor'

const props = withDefaults(defineProps<{ theme: 'dark' | 'light', locale?: 'pt-BR' | 'en-US' }>(), { locale: 'pt-BR' })
const editedContent = ref<string>()
const content = computed({
  get: () => editedContent.value ?? (props.locale === 'en-US'
    ? '# Hello\n\nType here to try the editor.'
    : '# Olá\n\nDigite aqui para experimentar.'),
  set: (value: string) => { editedContent.value = value }
})
</script>

<template>
  <MarkdownEditor v-model="content" :theme="theme" :language="locale" :preferences-key="false" />
</template>
