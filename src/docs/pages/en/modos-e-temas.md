## Editing modes

- **Editor** supports live editing and a raw Markdown toggle.
- **Notion** focuses on block editing and the slash menu. Click the cover to edit its metadata.
- **Preview** renders the current document for reading.

Use `v-model:mode` to control the active mode and `modes` to choose the available options.

## Themes and code

Set `theme` to `light` or `dark` and select `editorial`, `claude`, or `vscode` with `preview-theme`. Use `accent` to set a custom CSS color.

Click the language name in a code block to change its language. Set `editor-settings.previewWhileEditing` to `false` to hide the live diagram or formula beneath the corresponding source.
