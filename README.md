# Markdown Editor

Editor Markdown em Vue 3, genérico e extensível. O texto salvo é sempre markdown puro; o que muda é
como ele aparece enquanto se escreve. O **Markdown Editor** é a fonte do componente: ClickLocal, LocalMd e
os próximos recebem a pasta `src/components/MarkdownEditor` pelo [script de sincronização](#levando-para-outros-projetos).

- **Três modos**: *Editor* (renderiza enquanto você digita, com um botão para o markdown puro),
  *Notion* (página limpa, menu `/`, alça de blocos e barra de seleção) e *Preview*.
- **Temas** `editorial`, `claude` e `vscode`, claros e escuros, com cor de destaque configurável.
- **Atalhos do VS Code** (`Ctrl+D`, vários cursores, mover e copiar linhas), paleta de comandos,
  busca e substituição.
- **Salvamento** por `Ctrl+S`, botão, código ou autosave, com nova tentativa em caso de falha e
  rascunho local.
- **Plugins** para toolbar, menu `/`, comandos, CodeMirror e renderização.
- Mermaid, KaTeX e highlight.js **offline**: nada vem de CDN.

## Instalação automatizada

Use Node.js 22.12+ na série 22 ou Node.js 24+ e npm. Se você usa nvm, rode `nvm install` na raiz para usar a versão de `.nvmrc`.

```bash
git clone https://github.com/wesleyara/markdown-editor.git
cd markdown-editor

# Se o repositório já estiver clonado, execute os comandos abaixo na raiz.
npm run setup
npm run preview
```

O script `setup` usa o `package-lock.json` do repositório para instalar as dependências, validar os tipos e gerar a aplicação em `dist/`. Abra o endereço mostrado por `npm run preview`. Após atualizar a cópia local, rode `npm run setup` novamente.

Para trabalhar no código, use `npm run dev`. Para verificar alterações, rode `npm run test:run` e `npm run build`.

## Uso

```vue
<script setup lang="ts">
import { allPlugins, MarkdownEditor, referencesPlugin } from '@/components/MarkdownEditor'
import { ref } from 'vue'

const content = ref('# Olá')

// Fora do template, para não recriar os plugins a cada render.
const plugins = [...allPlugins(), referencesPlugin({ href: id => `/cards/${id}` })]

async function save(value: string, { documentId, reason }) {
  await api.save(documentId, value) // rejeitou = "Não foi possível salvar"
}
</script>

<template>
  <MarkdownEditor
    v-model="content"
    language="pt-BR"
    document-id="nota-1"
    :plugins="plugins"
    :on-save="save"
    autosave
    draft
  />
</template>
```

Para só exibir: `<MarkdownView :model-value="content" :plugins="plugins" />`.

Plugins que devem valer no app inteiro, inclusive em todo `MarkdownView`, podem ser ligados uma vez
com `setupMarkdownEditor({ plugins })`.

## Props

| Prop | Padrão | O que faz |
| --- | --- | --- |
| `v-model` | — | o markdown |
| `v-model:mode` / `default-mode` / `modes` | `editor` / todos | modo atual, inicial e quais oferecer |
| `preferences-key` | `default` | sob qual nome lembrar o modo escolhido; `false` não lembra |
| `preview-theme` | `editorial` | `editorial`, `claude`, `vscode` ou um tema nativo do md-editor (só afeta o preview) |
| `theme` | `light` | `light` ou `dark` |
| `accent` | do tema | cor de destaque (qualquer cor CSS) |
| `language` | `en-US` | `pt-BR` ou `en-US` |
| `height` | `240px` | altura da área de edição; `100%` preenche o contêiner |
| `editor-settings` | | quebra de linha, números de linha, tabulação, tamanho da fonte; `previewWhileEditing` mostra diagrama e fórmula embaixo do markdown enquanto se edita (ligado por padrão) |
| `document-id` | | identifica o documento; ver Salvamento |
| `on-save` / `autosave` / `draft` | | ver Salvamento |
| `on-upload-img` | | recebe arquivos colados ou arrastados e devolve as URLs |
| `plugins` / `plugins-placement` | `[]` / `menu` | plugins e onde ficam os botões deles |
| `toolbar-buttons`, `insert-menu-items`, `heading-menu-items`, `hide-tools` | `[]` | ajustes da toolbar |
| `commands` / `shortcuts` | | comandos extras e troca de atalhos |
| `status-bar` | `true` | barra inferior |

A lista completa, comentada, está em `models/markdown-editor.models.ts`.

Eventos: `update:modelValue`, `update:mode` e `save-status` (`idle`, `dirty`, `saving`, `saved`, `error`).

Por `ref`: `insert`, `getValue`, `setValue`, `focus`, `getView`, `getMode`, `setMode`, `runCommand` e `save`.

## Salvamento

`onSave(value, { reason, documentId })` é o único caminho: `Ctrl+S`, botão, `ref.save()` e autosave
passam por ele.

- Nunca há dois salvamentos ao mesmo tempo; o que mudar durante um entra no próximo.
- `autosave` aceita `true` ou `{ delay: 1000, maxWait: 10000, onBlur: true }`. Falhas são tentadas de
  novo com espera crescente.
- Ao trocar `document-id`, o autosave grava o pendente do documento **anterior**, com o id dele
  (`reason: 'switch'`). Use sempre o `documentId` recebido, não o documento aberto na tela.
- Com `draft` e `document-id`, o texto não salvo fica no navegador e é oferecido ao reabrir.

Sem `onSave`, o editor é só um `v-model`: o botão e o status de salvamento não aparecem.

## Atalhos

| Atalho | Ação |
| --- | --- |
| `Ctrl+Shift+P`, `F1` | paleta de comandos |
| `Ctrl+/` | lista de atalhos |
| `Ctrl+D` / `Ctrl+Shift+L` | marcar a próxima ocorrência igual / todas |
| `Alt+clique`, `Ctrl+Alt+↑/↓` | mais cursores |
| `Alt+↑/↓`, `Shift+Alt+↑/↓` | mover / copiar linha |
| `Ctrl+Shift+K` | apagar linha |
| `Ctrl+Enter`, `Ctrl+Shift+Enter` | linha abaixo / acima |
| `Ctrl+F`, `Ctrl+H` | buscar / substituir |
| `Ctrl+B`, `I`, `U`, `E`, `K` | negrito, itálico, sublinhado, código, link |
| `Ctrl+0`…`6`, `Ctrl+Shift+7/8/9/.` | texto, títulos, listas, tarefa, citação |
| `Ctrl+Shift+V`, `Ctrl+Shift+O`, `Ctrl+S` | preview, sumário, salvar |

Todos podem ser trocados ou desligados pelo id do comando (`core/commands.ts`):

```vue
<MarkdownEditor :shortcuts="{ 'edit.selectNext': 'Mod-j', 'format.underline': false }" />
```

## Plugins

`allPlugins({ exclude: ['templates'] })` traz todos os prontos: capa, callouts, editor de tabela,
blocos extras, transformação de texto, emoji, data, modelos, copiar markdown e exportar PDF. O
`referencesPlugin` fica à parte porque depende do destino dos links de cada app.

Os callouts são inseridos como `:::warn Título … :::`; a sintaxe antiga `!!!` continua sendo lida.

Para criar um, veja [`src/docs/pages/estender.md`](src/docs/pages/estender.md), também disponível na documentação interativa.

## Temas

Um tema é um conjunto de variáveis em `styles/themes.css`, sem peso de especificidade, então o app
ajusta com um seletor simples:

```css
.mde-root, .mde-view { --mde-accent: #16a34a; --mde-radius: 4px; --mde-sans: 'Inter'; }
```

## Levando para outros projetos

Os destinos ficam em `scripts/sync.config.json`.

```bash
npm run sync                     # o que mudaria em cada projeto; não grava nada
npm run sync -- localmd --apply  # copia
npm run sync -- --check          # sai com erro se algo divergir
```

O script lista as dependências que faltam (sem instalar), preserva arquivos que só existem no projeto
e, na primeira cópia ou com `--force`, exige a pasta sem mudanças pendentes de commit. Cada destino guarda um `.sync.json`: se alguém
editar o componente direto lá, o arquivo aparece como *editado no projeto* e nada é sobrescrito sem
`--force`. **Mudanças no componente devem ser feitas aqui.**

Para um projeto novo, copie a pasta, instale as dependências que o script indicar e importe de `index.ts`.

## Estrutura

```
src/components/MarkdownEditor/
  components/    MarkdownEditor, MarkdownView e as peças da interface
  composables/   salvamento, rascunho e preferências
  core/          CodeMirror: linguagem, live preview, blocos, menu `/`, comandos
  models/        tipos públicos
  plugins/       plugins prontos
  styles/        temas e estilos
  utils/         textos, configuração do md-editor, PDF, tabela
```

## Limitações

- Prettier e ECharts vêm de CDN no md-editor e ficam desligados; ligue com `prettier` / `echarts`.
- Tabelas são editadas no diálogo visual, não célula a célula no texto.
- A alça de blocos do modo Notion depende de mouse; no celular use o menu `/`.

## Tags e releases

O fluxo segue o DbLocal. Trabalhe em `develop` e use Conventional Commits. As notas combinam entradas da seção `[Unreleased]` do [CHANGELOG](CHANGELOG.md) com os commits desde a última tag.

```bash
git switch develop
npm run release:minor -- --dry-run
npm run release:minor
```

Escolha `release:patch` para correções, `release:minor` para recursos compatíveis ou `release:major` para mudanças incompatíveis. A prévia usa o histórico e as tags locais. Para publicar, o script exige uma árvore limpa e `develop` sincronizada com `origin/develop`.

O comando atualiza `package.json`, `package-lock.json` e `CHANGELOG.md`, cria o commit de versão e a tag anotada `vX.Y.Z`, e envia a branch e a tag em uma operação atômica. Integre `develop` em `main` com um merge que preserve o commit da tag. O GitHub Actions publica a release com as notas do changelog após o build e os testes. As releases são distribuídas pelo GitHub.

## Repositório, tecnologias e licença

Código-fonte no [GitHub · wesleyara/markdown-editor](https://github.com/wesleyara/markdown-editor). O componente é construído com [Vue 3](https://vuejs.org/) e TypeScript, sobre [md-editor-v3](https://github.com/imzbf/md-editor-v3), CodeMirror 6 e Lezer. Usa Reka UI para os controles, Lucide para ícones, Mermaid e KaTeX para diagramas e fórmulas, highlight.js para código e Marked para a exportação em PDF. As fontes são distribuídas via Fontsource. Vite e Vitest cuidam do build e dos testes.

Distribuído sob a [licença MIT](LICENSE). Consulte **Projeto e licença** na documentação da POC para os links das bibliotecas.
