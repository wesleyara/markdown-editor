<script setup lang="ts">
import { computed } from 'vue'

import { MarkdownView } from '../../components/MarkdownEditor'

const props = withDefaults(defineProps<{ theme: 'dark' | 'light', locale?: 'pt-BR' | 'en-US' }>(), { locale: 'pt-BR' })
const content = computed(() => props.locale === 'en-US'
  ? '### Review complete\n\n- [x] Check the structure\n- [x] Review the links\n\nSee the **formatted** content.'
  : '### Revisão concluída\n\n- [x] Conferir a estrutura\n- [x] Revisar os links\n\nVeja o conteúdo com **formatação**.')
</script>

<template>
  <MarkdownView :model-value="content" :theme="theme" :language="locale" />
</template>
