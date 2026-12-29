/** Tipos públicos para estender o `MarkdownEditor`: toolbar, menu `/`, comandos, atalhos, CodeMirror
 * e renderização. */
import type { Extension } from '@codemirror/state'
import type { EditorView } from '@codemirror/view'
import type MarkdownIt from 'markdown-it'
import type { Themes } from 'md-editor-v3'
import type { Component } from 'vue'

import type { MarkdownEditorViewMode } from './markdown-editor.models'

/** Texto da UI: fixo ou resolvido pelo idioma do editor (`language`). */
export type LocalizedText = string | ((language: string) => string)

/** O que inserir e o que deixar selecionado depois. Semântica do md-editor-v3:
 * - `deviationStart`: deslocamento do início da seleção a partir do **início** do texto inserido;
 * - `deviationEnd`: deslocamento do fim da seleção a partir do **fim** do texto inserido
 *   (0 = até o fim, negativo = recua).
 * Ex.: `**texto**` com o `texto` selecionado → `{ deviationStart: 2, deviationEnd: -2 }`. */
export interface InsertResult {
  targetValue: string
  select?: boolean
  deviationStart?: number
  deviationEnd?: number
}

export type InsertGenerator = (selectedText: string) => InsertResult

/** Passado a toda ação customizada da toolbar. */
export interface ToolbarContext {
  /** Insere texto na posição do cursor ou envolve a seleção atual. Ver `InsertGenerator`. */
  insert: (generator: InsertGenerator) => void
  /** Conteúdo markdown atual. */
  getValue: () => string
  /** Substitui todo o conteúdo (emite `update:modelValue`). */
  setValue: (value: string) => void
  /** Devolve o foco ao editor. */
  focus: () => void
  /** Tema e idioma atuais do editor, para plugins que abrem UI própria (diálogos). */
  getTheme: () => Themes
  getLanguage: () => string
  /** O CodeMirror por baixo, para o que o `insert` não cobre. `undefined` antes de montar. */
  getView: () => EditorView | undefined
  /** Modo de exibição atual e troca de modo. */
  getMode: () => MarkdownEditorViewMode
  setMode: (mode: MarkdownEditorViewMode) => void
  /** Executa um comando registrado (nativo ou de plugin) pelo id. `false` se não existir. */
  runCommand: (id: string) => boolean
  /** Salva agora (o mesmo caminho do Ctrl+S). Resolve `false` se não havia o que salvar ou falhou. */
  save: () => Promise<boolean>
}

/** Ação nomeada: aparece na paleta de comandos e pode ter atalho. */
export interface EditorCommand {
  /** Identificador único, ex.: `format.bold`. É a chave usada na prop `shortcuts`. */
  id: string
  title: LocalizedText
  /** Seção na paleta e na ajuda de atalhos. */
  group?: LocalizedText
  icon?: Component
  /** Atalho(s) na notação do CodeMirror (`Mod-d`; Mod = Ctrl ou Cmd). */
  keys?: string | string[]
  /** Devolva `false` para deixar a tecla seguir adiante. */
  run: (ctx: ToolbarContext) => unknown
  /** Fora da paleta (mas ainda com atalho). */
  hidden?: boolean
}

/** Bloco renderizado que foi clicado. */
export interface EditableBlock {
  /** Markdown do bloco. */
  source: string
  /** Troca o bloco por outro markdown. */
  replace: (markdown: string) => void
}

/** Item do menu `/`. Os itens de toolbar e de menu dos plugins entram nele automaticamente. */
export interface SlashItem {
  key: string
  label: LocalizedText
  description?: LocalizedText
  group?: LocalizedText
  icon?: Component
  /** Termos extras para a busca. */
  keywords?: string[]
  onSelect: (ctx: ToolbarContext) => void
}

/** Botão extra na toolbar. Informe `icon`, `label` ou ambos. */
export interface ToolbarButton {
  key: string
  /** Tooltip (atributo `title`) e rótulo acessível. */
  title: LocalizedText
  icon?: Component
  label?: LocalizedText
  /** Coloca o botão no fim de um grupo nativo da toolbar, em vez do lugar padrão. */
  group?: ToolbarGroup
  onClick: (ctx: ToolbarContext) => void
}

/** Grupos nativos que aceitam botões extras: `format` (B I U S), `lists` (• 1. ☐) e `insert`
 * (entra logo antes do menu "Inserir"). */
export type ToolbarGroup = 'format' | 'insert' | 'lists'

/** Item extra nos menus "Heading" ou "Insert". */
export interface ToolbarMenuItem {
  key: string
  label: LocalizedText
  icon?: Component
  /** Termos extras para a busca no menu `/`. */
  keywords?: string[]
  onSelect: (ctx: ToolbarContext) => void
}

/** Dropdown próprio na toolbar (botão com ▾ que abre uma lista de itens). */
export interface ToolbarMenu {
  key: string
  title: LocalizedText
  icon?: Component
  label?: LocalizedText
  /** Coloca o dropdown no fim de um grupo nativo da toolbar, em vez do lugar padrão. */
  group?: ToolbarGroup
  items: ToolbarMenuItem[]
}

/** O que pode ir em `toolbarButtons` ou em `ToolbarPlugin.buttons`: um botão ou um dropdown. */
export type ToolbarEntry = ToolbarButton | ToolbarMenu

/** Pacote reaproveitável de extensões da toolbar. Cada plugin ganha um grupo próprio (com
 * divisória) para os seus `buttons`; os itens de menu entram no fim dos menus nativos. */
export interface ToolbarPlugin {
  /** Identificador único; também prefixa as `key`s internas para evitar colisões. */
  name: string
  buttons?: ToolbarEntry[]
  insertMenuItems?: ToolbarMenuItem[]
  headingMenuItems?: ToolbarMenuItem[]
  /** Ferramentas nativas que o plugin substitui/esconde. */
  hideTools?: BuiltinTool[]
  /** Onde ficam os `buttons` deste plugin; sobrepõe a prop `pluginsPlacement` do editor.
   * `'menu'`: dentro do menu "More tools" (⋯); `'toolbar'`: grupo próprio na toolbar. */
  placement?: ToolbarPluginPlacement
  /** Itens próprios do menu `/`, além dos derivados de `buttons` e `insertMenuItems`. */
  slashItems?: SlashItem[]
  /** Comandos da paleta, com atalho opcional. */
  commands?: EditorCommand[]
  /** Editor visual ao clicar num bloco renderizado durante a edição, por tipo de bloco: `Table`,
   * `Diagram`, `BlockMath`, `HTMLBlock` ou `Frontmatter`. Sem um, o clique mostra o markdown. */
  blockEditors?: Record<string, (ctx: ToolbarContext, block: EditableBlock) => void>
  /** Extensões do CodeMirror ativas enquanto o plugin estiver ligado. */
  extensions?: Extension[]
  /** Regras do markdown-it usadas no preview, nos blocos renderizados e no `MarkdownView`. */
  markdownIt?: (md: MarkdownIt) => void
}

/** Nome novo do mesmo contrato: um plugin não se limita mais à toolbar. */
export type EditorPlugin = ToolbarPlugin

export type ToolbarPluginPlacement = 'menu' | 'toolbar'

/** Chaves das ferramentas nativas, para usar em `hideTools`. */
export type BuiltinTool
  // botões
  = | 'bold'
    | 'codeBlock'
    | 'codeInline'
    | 'fullscreen'
    | 'h1'
    | 'h2'
    | 'h3'
    | 'h4'
  // menus inteiros
    | 'h5'
    | 'h6'
  // itens do menu "Heading"
    | 'headings'
    | 'image'
    | 'insert'
    | 'italic'
    | 'katex'
    | 'link'
    | 'mermaid'
    | 'orderedList'
    | 'outline'
    | 'save'
  // itens do menu "Insert"
    | 'quote'
    | 'strikeThrough'
    | 'sub'
    | 'sup'
    | 'table'
    | 'task'
    | 'underline'
    | 'unorderedList'
    | 'video'
