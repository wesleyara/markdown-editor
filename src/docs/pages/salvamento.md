Passe `on-save` para receber o Markdown e o contexto do salvamento. Use `document-id` para identificar o documento.

Ative `autosave` para salvar após a digitação e `draft` para permitir recuperar alterações locais. Ctrl+S também chama o callback.

## Implemente o callback

```ts
import type { MarkdownEditorSaveContext } from '@/components/MarkdownEditor'

async function save(markdown: string, context: MarkdownEditorSaveContext) {
  const response = await fetch('/api/documents/' + encodeURIComponent(context.documentId ?? 'nota'), {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ markdown })
  })
  if (!response.ok) throw new Error('Falha ao salvar')
}
```

Passe a função com `:on-save="save"`. Use o ID recebido no contexto para gravar o documento correto ao alternar entre notas.

## Configure e observe

| Opção de autosave | Padrão |
| --- | --- |
| `delay` | 1000 ms após parar de digitar |
| `maxWait` | 10000 ms durante digitação contínua |
| `onBlur` | `true` |

O contexto tem `reason` igual a `manual`, `autosave` ou `switch`. Use `@save-status` para exibir o estado em outra parte da interface.

Na POC, altere o documento com **Autosave** ligado e confira o histórico do painel. Ative **Simular falha** para ver o estado de erro. Desative a simulação e salve novamente para concluir.
