Consulte aqui o contrato público dos três componentes exportados pelo módulo.

## MarkdownEditor

Use os nomes em camelCase no TypeScript e em kebab-case nos templates Vue.

| Prop | Tipo | Padrão | Contrato |
| --- | --- | --- | --- |
| `modelValue` | `string` | Obrigatório | Markdown do documento. Use `v-model` para acompanhar as alterações. |
| `mode` | `MarkdownEditorViewMode` | Interno | Modo controlado por `v-model:mode`. |
| `defaultMode` | `MarkdownEditorViewMode` | `editor` | Modo inicial na ausência de preferência salva. |
| `modes` | `MarkdownEditorViewMode[]` | `['editor', 'notion', 'preview']` | Modos oferecidos e ordem dos botões. |
| `preferencesKey` | `string \| false` | `default` | Chave de preferências do editor no navegador. Use `false` para desativar a persistência. |
| `height` | `string` | `240px` | Altura CSS da área de edição. |
| `placeholder` | `string` | Vazio | Texto de ajuda no documento vazio. |
| `theme` | `light \| dark` | `light` | Variante de cor. |
| `previewTheme` | `MarkdownEditorPreviewTheme` | `editorial` | Família de tema. Os temas nativos afetam o Preview. |
| `accent` | `string` | Cor do tema | Cor CSS de destaque. |
| `language` | `string` | `en-US` | Idioma da interface. Para português, use `pt-BR`. |
| `imageLightbox` | `boolean` | `true` | Abre imagens em visualização ampliada. |
| `statusBar` | `boolean` | `true` | Exibe métricas e estado do salvamento. |
| `editorSettings` | `Partial<MarkdownEditorSettings>` | `{}` | Sobrescreve as opções de edição descritas abaixo. |
| `toolbarButtons` | `ToolbarEntry[]` | `[]` | Botões e menus adicionais. |
| `headingMenuItems` | `ToolbarMenuItem[]` | `[]` | Entradas adicionais no menu de títulos. |
| `insertMenuItems` | `ToolbarMenuItem[]` | `[]` | Entradas adicionais no menu Inserir. |
| `hideTools` | `BuiltinTool[]` | `[]` | Identificadores das ferramentas a ocultar. |
| `plugins` | `ToolbarPlugin[]` | `[]` | Plugins da instância, somados aos globais. |
| `pluginsPlacement` | `menu \| toolbar` | `menu` | Posição padrão das ferramentas de plugin. |
| `commands` | `EditorCommand[]` | `[]` | Comandos extras da paleta e do teclado. |
| `shortcuts` | `Record<string, false \| string \| string[]>` | `{}` | Redefine atalhos por ID do comando. |
| `documentId` | `string` | — | Identificador estável para o salvamento e o rascunho. |
| `onSave` | `(value, context) => unknown` | — | Recebe Markdown e contexto. Uma exceção ou Promise rejeitada sinaliza erro. |
| `autosave` | `boolean \| MarkdownEditorAutosaveOptions` | `false` | Ativa o salvamento automático e aceita configuração de tempo. |
| `draft` | `boolean` | `false` | Permite recuperar texto local. Requer `documentId`. |
| `onUploadImg` | `UploadImgEvent` | — | Recebe os arquivos e o callback que insere as URLs retornadas. |
| `prettier` | `boolean` | `false` | Habilita formatação via Prettier, com carregamento padrão por CDN. |
| `echarts` | `boolean` | `false` | Habilita blocos ECharts, com carregamento padrão por CDN. |

### Opções de edição

| Campo | Padrão | Efeito |
| --- | --- | --- |
| `fontSize` | `14` | Tamanho do texto em pixels. |
| `lineNumbers` | `true` | Números de linha no Editor. |
| `wordWrap` | `true` | Quebra visual de linhas longas. |
| `tabSize` | `2` | Largura de uma tabulação. |
| `previewWhileEditing` | `true` | Mostra diagramas e fórmulas sob o código enquanto são editados. |

### Eventos, slots e métodos

| Evento | Argumento |
| --- | --- |
| `update:modelValue` | Markdown atualizado como `string`. |
| `update:mode` | `editor`, `notion` ou `preview`. |
| `save-status` | `idle`, `dirty`, `saving`, `saved` ou `error`. |

Os slots `toolbar-start` e `toolbar-end` ocupam as pontas do grupo de edição. Use `actions` para inserir controles no grupo das ações do editor. Os três recebem o mesmo `ToolbarContext` exposto via ref, cujo tipo público é `MarkdownEditorExpose`.

| Método | Retorno e efeito |
| --- | --- |
| `getValue()` / `setValue(markdown)` | Lê ou substitui o Markdown. |
| `insert(generator)` | O gerador recebe a seleção e retorna o texto a inserir e a nova seleção opcional. |
| `focus()` | Devolve o foco ao editor. |
| `getView()` | Retorna o `EditorView` do CodeMirror ou `undefined` antes da montagem. |
| `getTheme()` / `getLanguage()` | Retorna a variante de cor e o idioma da instância. |
| `getMode()` / `setMode(mode)` | Lê ou muda o modo. |
| `runCommand(id)` | Retorna `false` quando o comando não existe. |
| `save()` | `Promise<boolean>`. Retorna `false` se nada precisava ser salvo ou se houve falha. |

## MarkdownView

Exibe Markdown em modo de leitura. Recebe `modelValue: string` obrigatório e as opções `theme`, `previewTheme`, `accent`, `plugins`, `language`, `imageLightbox` e `echarts` com os mesmos padrões do editor. Plugins podem contribuir com regras de renderização. O contrato público é `MarkdownViewProps`.

{{exemplo:SomenteLeitura}}

## MarkdownEditorImageLightbox

Use o lightbox diretamente quando sua aplicação já tem o endereço da imagem. O tipo `MarkdownEditorImageLightboxExpose` expõe `open(src: string): void` e `close(): void`. Cada chamada a `open` reinicia o zoom e a posição. O componente também é usado internamente por `MarkdownEditor` e `MarkdownView`.

## Extensões e salvamento

Veja os contratos de [plugins, comandos, itens de menu e geradores](#docs/estender), e as opções e os estados do [salvamento](#docs/salvamento).
