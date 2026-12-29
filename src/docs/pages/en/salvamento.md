## Implement the callback

Provide `on-save` to persist the Markdown. The callback receives the Markdown string and a context containing `documentId` and `reason`. Throw an error or reject the returned Promise if saving fails.

{{exemplo:SalvamentoManual}}

## Automatic saving

Pass `autosave` or a configuration object. Defaults are `delay: 1000`, `maxWait: 10000`, and `onBlur: true`. Add `draft` with a stable `document-id` for local recovery. Use `save-status` to track `idle`, `dirty`, `saving`, `saved`, and `error`.
