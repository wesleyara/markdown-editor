<script setup lang="ts">
import { MdPreview } from 'md-editor-v3'

import type { RuntimeState } from '../core/runtime'

import { appearanceAttrs, nativePreviewTheme } from '../utils/appearance'
import { vUniqueDiagramIds } from '../utils/unique-diagram-ids'

/** Um bloco renderizado dentro da área de edição, com o mesmo pipeline do preview. */
const props = defineProps<{ editorId: string, state: RuntimeState, content: { source: string } }>()
</script>

<template>
  <div
    class="mde-view mde-block-preview"
    v-bind="appearanceAttrs(props.state)"
  >
    <MdPreview
      :code-foldable="false"
      v-unique-diagram-ids
      :editor-id="props.editorId"
      :model-value="props.content.source"
      :language="props.state.language"
      :theme="props.state.theme"
      :preview-theme="nativePreviewTheme(props.state.previewTheme)"
      :no-img-zoom-in="true"
      :no-echarts="true"
      :show-code-row-number="false"
    />
  </div>
</template>
