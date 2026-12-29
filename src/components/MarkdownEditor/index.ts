import 'md-editor-v3/lib/style.css'

import './styles/fonts.css'
import './styles/themes.css'
import './styles/markdown-editor.css'
import './styles/live-preview.css'
import type { App, Plugin } from 'vue'

import MarkdownEditor from './components/MarkdownEditor.vue'
import MarkdownEditorImageLightbox from './components/MarkdownEditorImageLightbox.vue'
import MarkdownView from './components/MarkdownView.vue'
import { setupMarkdownEditor } from './utils/setup'

export { MarkdownEditor, MarkdownView, MarkdownEditorImageLightbox, setupMarkdownEditor }
export * as markdownToolbar from './utils/markdown-toolbar'
export { defineEditorPlugin, defineToolbarPlugin, isToolbarMenu } from './utils/toolbar'
export { bilingual, localize } from './utils/localize'
export { copyText } from './utils/clipboard'
export { mountDialog } from './utils/mount-dialog'
export { dialogAttrs } from './utils/appearance'
export { documentOutline, documentStats } from './utils/document-stats'
export type { MarkdownEditorSetupOptions } from './utils/setup'
export * from './plugins'
export { MARKDOWN_EDITOR_PREVIEW_THEMES, MARKDOWN_EDITOR_THEMES } from './models/markdown-editor.models'
export { DEFAULT_EDITOR_SETTINGS } from './utils/editor-settings'
export type { MarkdownEditorSettings } from './utils/editor-settings'

export type * from './models/markdown-editor.models'
export type * from './models/markdown-view.models'
export type * from './models/markdown-editor-image-lightbox.models'
export type * from './models/markdown-toolbar.models'
export type * from './models/markdown-editor-plugins.models'

/** Uso opcional como plugin: `app.use(MarkdownEditorPlugin)` registra os componentes globalmente. */
export const MarkdownEditorPlugin: Plugin = {
  install(app: App) {
    setupMarkdownEditor()
    app.component('MarkdownEditor', MarkdownEditor)
    app.component('MarkdownView', MarkdownView)
  }
}

export default MarkdownEditorPlugin
