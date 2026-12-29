## Modos

- **Editor** alterna entre edição renderizada e Markdown puro.
- **Notion** oferece edição por blocos e menu `/`. Clique na capa para abrir seus campos e mova o cursor para o corpo para renderizá-la novamente.
- **Preview** mostra o resultado em modo de leitura.

## Temas

Use `theme` para claro ou escuro e `preview-theme` para Editorial, Claude ou VS Code.

Combine as duas propriedades, por exemplo `theme="dark" preview-theme="vscode"`. `accent` permite escolher outra cor de destaque. Os temas nativos como GitHub e VuePress afetam a renderização do Preview.

## Preferências e modo controlado

Use `v-model:mode` se o aplicativo precisar ler e trocar o modo. Para oferecer apenas edição e leitura, passe `:modes="['editor', 'preview']"`. `preferences-key` permite dar a duas instâncias preferências independentes.

## Código, diagramas e fórmulas

No cabeçalho de um bloco editável, selecione a linguagem para atualizar a cerca no Markdown. Diagramas Mermaid e fórmulas KaTeX continuam disponíveis abaixo do texto em edição. Passe `:editor-settings="{ previewWhileEditing: false }"` para ocultar essa cópia enquanto edita.
