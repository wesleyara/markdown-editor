## MarkdownEditor

| Props | Contract |
| --- | --- |
| `modelValue` | Required Markdown string. Bind via `v-model`. |
| `mode`, `defaultMode`, `modes` | Controlled mode, initial mode, and available mode list. |
| `preferencesKey` | Browser preference key, or `false` to disable persistence. |
| `theme`, `previewTheme`, `accent`, `language` | Appearance and interface locale. |
| `height`, `placeholder`, `imageLightbox`, `statusBar` | Instance UI options. |
| `editorSettings` | Partial settings for font size, line numbers, tab width, wrapping, and rich preview while editing. |
| `toolbarButtons`, `headingMenuItems`, `insertMenuItems`, `hideTools` | Toolbar customization. |
| `plugins`, `pluginsPlacement`, `commands`, `shortcuts` | Extension and command configuration. |
| `documentId`, `onSave`, `autosave`, `draft` | Document identity, persistence, and recovery. |
| `onUploadImg`, `prettier`, `echarts` | Upload callback and optional rendering or formatting features. |

Events are `update:modelValue`, `update:mode`, and `save-status`. The `toolbar-start`, `toolbar-end`, and `actions` slots receive `ToolbarContext`. The component also exposes this context through a template ref. Use `getValue`, `setValue`, `insert`, `focus`, `getView`, `getTheme`, `getLanguage`, `getMode`, `setMode`, `runCommand`, and `save`.

## MarkdownView

Accepts the required Markdown string (`modelValue`) plus the shared appearance, locale, plugin, lightbox, and ECharts props. Renders a read-only view.

{{exemplo:SomenteLeitura}}

## MarkdownEditorImageLightbox

Its template ref exposes `open(src: string)` and `close()`. Opening an image resets the zoom and position.

The public module exports the component prop types and `MarkdownEditorExpose`, `MarkdownEditorSaveContext`, and `MarkdownEditorImageLightboxExpose`.
