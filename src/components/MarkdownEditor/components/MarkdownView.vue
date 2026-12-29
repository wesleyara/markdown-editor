<script setup lang="ts">
import { MdPreview } from 'md-editor-v3'
import { onBeforeUnmount, useId, useTemplateRef, watch } from 'vue'

import type { MarkdownViewProps } from '../models/markdown-view.models'

import { createRuntime, getGlobalPlugins, removeRuntime } from '../core/runtime'
import { appearanceAttrs, nativePreviewTheme } from '../utils/appearance'
import { setupMarkdownEditor } from '../utils/setup'
import { vUniqueDiagramIds } from '../utils/unique-diagram-ids'
import MarkdownEditorImageLightbox from './MarkdownEditorImageLightbox.vue'

setupMarkdownEditor()

/** Renderização só-leitura com o mesmo pipeline e os mesmos temas do editor. */
const props = withDefaults(defineProps<MarkdownViewProps>(), {
  theme: 'light',
  previewTheme: 'editorial',
  accent: undefined,
  plugins: () => [],
  language: 'en-US',
  imageLightbox: true,
  echarts: false
})

const editorId = `mde-view-${useId()}`
const runtime = createRuntime(editorId, { language: props.language, plugins: [...getGlobalPlugins(), ...props.plugins] })
watch(() => props.language, (language) => {
  runtime.state.language = language
})
onBeforeUnmount(() => removeRuntime(editorId))

const lightbox = useTemplateRef('lightbox')

function onClick(event: MouseEvent) {
  const target = event.target as HTMLElement
  if (props.imageLightbox && target.tagName === 'IMG' && target.closest('.md-editor-preview')) {
    lightbox.value?.open((target as HTMLImageElement).src)
  }
}
</script>

<template>
  <div
    class="mde-view"
    v-bind="appearanceAttrs(props)"
    @click="onClick"
  >
    <MdPreview
      :code-foldable="false"
      v-unique-diagram-ids
      :editor-id="editorId"
      :model-value="props.modelValue"
      :language="props.language"
      :lang="props.language"
      :theme="props.theme"
      :preview-theme="nativePreviewTheme(props.previewTheme)"
      :no-img-zoom-in="true"
      :no-echarts="!props.echarts"
      :show-code-row-number="false"
    />
    <MarkdownEditorImageLightbox ref="lightbox" />
  </div>
</template>
