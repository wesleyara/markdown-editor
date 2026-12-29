## Extend an instance

Use `toolbarButtons` for buttons and dropdowns, `insertMenuItems` and `headingMenuItems` for native menus, and `commands` for palette actions. `shortcuts` accepts command IDs and uses CodeMirror key names such as `Mod-d`.

## Create a reusable plugin

Use `defineEditorPlugin` or `defineToolbarPlugin` and pass its return value through `plugins`. Actions receive a `ToolbarContext` with access to the current value, selection, focus, commands, and saving.

```ts
{{TASKS_PLUGIN}}
```

## Customize rendering

Provide the plugin's Markdown-it rendering rule to both `MarkdownEditor` and `MarkdownView` when both should render the same extension. See the [public API](#docs/referencia).
