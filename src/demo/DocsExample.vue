<script setup lang="ts">
import { computed } from 'vue'

import type { MarkdownEditorPreviewTheme } from '../components/MarkdownEditor'

import { MarkdownView } from '../components/MarkdownEditor'
import { docsExamples } from '../docs'
import { translate, type DemoLocale } from './locale'

const props = defineProps<{ name: string, locale: DemoLocale, theme: 'dark' | 'light', previewTheme: MarkdownEditorPreviewTheme }>()

const example = computed(() => docsExamples[props.name]!)
// Mostra o mesmo arquivo Vue que está rodando no exemplo.
const source = computed(() => '```vue\n' + example.value.source.trim() + '\n```')
</script>

<template>
  <figure class="example">
    <figcaption>{{ translate(locale, 'Resultado', 'Result') }}</figcaption>
    <div class="example-result">
      <component
        :is="example.component"
        :theme="theme"
        :locale="locale"
      />
    </div>
    <p class="example-source-label">{{ translate(locale, 'Código Vue', 'Vue code') }} · <code>{{ name }}.vue</code></p>
    <MarkdownView
      class="example-code"
      :model-value="source"
      :theme="theme"
      :preview-theme="previewTheme"
      :language="locale"
    />
  </figure>
</template>
