/** Comandos nativos: a mesma lista alimenta a paleta, a ajuda de atalhos e o teclado. */
import type { Command, EditorView, KeyBinding } from '@codemirror/view'

import {
  addCursorAbove, addCursorBelow, copyLineDown, copyLineUp, deleteLine, insertBlankLine, moveLineDown, moveLineUp, redo, undo
} from '@codemirror/commands'
import { openSearchPanel, selectNextOccurrence, selectSelectionMatches } from '@codemirror/search'
import { EditorSelection } from '@codemirror/state'
import {
  Bold, Code, Heading1, Heading2, Heading3, Heading4, Heading5, Heading6, Italic, Keyboard, Link, List, ListOrdered,
  ListTodo, ListTree, Pilcrow, Quote, Save, Search, Strikethrough, Underline
} from '@lucide/vue'

import type { EditorCommand, ToolbarContext } from '../models/markdown-toolbar.models'
import type { MarkdownEditorMessages } from '../utils/i18n'
import type { BlockType } from './formatting'

import * as md from '../utils/markdown-toolbar'
import { setBlockType } from './formatting'

export interface EditorUi {
  openPalette: () => void
  openShortcuts: () => void
  toggleOutline: () => void
  togglePreview: () => void
  toggleSource: () => void
}

/** Linha em branco acima, como o Ctrl+Shift+Enter do VS Code. */
const insertLineAbove: Command = (view) => {
  if (view.state.readOnly) return false
  view.dispatch(view.state.changeByRange((range) => {
    const line = view.state.doc.lineAt(range.from)
    return { changes: { from: line.from, insert: '\n' }, range: EditorSelection.cursor(line.from) }
  }), { scrollIntoView: true, userEvent: 'input' })
  return true
}

const openReplace: Command = (view) => {
  openSearchPanel(view)
  requestAnimationFrame(() => view.dom.querySelector<HTMLInputElement>('.cm-search input[name="replace"]')?.select())
  return true
}

export function builtinCommands(t: MarkdownEditorMessages, ui: EditorUi, canSave: boolean): EditorCommand[] {
  const cm = (command: Command) => (ctx: ToolbarContext) => {
    // Sempre "tratada", mesmo sem efeito: se o Ctrl+D não achar outra ocorrência e devolver `false`,
    // o CodeMirror passa a tecla ao próximo atalho, e o do md-editor é apagar a linha.
    const view = ctx.getView()
    if (view) command(view)
  }
  const block = (type: BlockType) => (ctx: ToolbarContext) => {
    const view = ctx.getView()
    if (view) setBlockType(view, type)
  }
  const headingIcons = [Heading1, Heading2, Heading3, Heading4, Heading5, Heading6]
  const format = { group: t.groupFormat }
  const edit = { group: t.groupEdit }

  return [
    { id: 'format.bold', title: t.bold, icon: Bold, keys: 'Mod-b', run: c => c.insert(md.bold), ...format },
    { id: 'format.italic', title: t.italic, icon: Italic, keys: 'Mod-i', run: c => c.insert(md.italic), ...format },
    { id: 'format.underline', title: t.underline, icon: Underline, keys: 'Mod-u', run: c => c.insert(md.underline), ...format },
    { id: 'format.strikeThrough', title: t.strikeThrough, icon: Strikethrough, keys: 'Mod-Shift-x', run: c => c.insert(md.strikeThrough), ...format },
    { id: 'format.codeInline', title: t.codeInline, icon: Code, keys: 'Mod-e', run: c => c.insert(md.codeInline), ...format },
    { id: 'format.link', title: t.link, icon: Link, keys: 'Mod-k', run: c => c.insert(md.link), ...format },
    { id: 'block.paragraph', title: t.paragraph, icon: Pilcrow, keys: 'Mod-0', run: block('paragraph'), ...format },
    ...headingIcons.map((icon, i): EditorCommand => ({
      id: `block.h${i + 1}`, title: `${t.heading} ${i + 1}`, icon, keys: `Mod-${i + 1}`, run: block(`h${i + 1}` as BlockType), ...format
    })),
    { id: 'block.orderedList', title: t.orderedList, icon: ListOrdered, keys: 'Mod-Shift-7', run: block('orderedList'), ...format },
    { id: 'block.bulletList', title: t.unorderedList, icon: List, keys: 'Mod-Shift-8', run: block('bulletList'), ...format },
    { id: 'block.task', title: t.task, icon: ListTodo, keys: 'Mod-Shift-9', run: block('task'), ...format },
    { id: 'block.quote', title: t.quote, icon: Quote, keys: 'Mod-Shift-.', run: block('quote'), ...format },

    { id: 'edit.selectNext', title: t.selectNext, keys: 'Mod-d', run: cm(selectNextOccurrence), ...edit },
    { id: 'edit.selectAll', title: t.selectAll, keys: 'Mod-Shift-l', run: cm(selectSelectionMatches), ...edit },
    { id: 'edit.cursorUp', title: t.cursorUp, keys: 'Mod-Alt-ArrowUp', run: cm(addCursorAbove), ...edit },
    { id: 'edit.cursorDown', title: t.cursorDown, keys: 'Mod-Alt-ArrowDown', run: cm(addCursorBelow), ...edit },
    { id: 'edit.lineUp', title: t.lineUp, keys: 'Alt-ArrowUp', run: cm(moveLineUp), ...edit },
    { id: 'edit.lineDown', title: t.lineDown, keys: 'Alt-ArrowDown', run: cm(moveLineDown), ...edit },
    { id: 'edit.copyUp', title: t.copyUp, keys: 'Shift-Alt-ArrowUp', run: cm(copyLineUp), ...edit },
    { id: 'edit.copyDown', title: t.copyDown, keys: 'Shift-Alt-ArrowDown', run: cm(copyLineDown), ...edit },
    { id: 'edit.deleteLine', title: t.deleteLine, keys: 'Mod-Shift-k', run: cm(deleteLine), ...edit },
    { id: 'edit.lineBelow', title: t.lineBelow, keys: 'Mod-Enter', run: cm(insertBlankLine), ...edit },
    { id: 'edit.lineAbove', title: t.lineAbove, keys: 'Mod-Shift-Enter', run: cm(insertLineAbove), ...edit },
    { id: 'edit.undo', title: t.undo, keys: 'Mod-z', run: cm(undo), ...edit },
    { id: 'edit.redo', title: t.redo, keys: ['Mod-y', 'Mod-Shift-z'], run: cm(redo), ...edit },
    { id: 'edit.find', title: t.find, icon: Search, keys: 'Mod-f', run: cm(openSearchPanel), ...edit },
    { id: 'edit.replace', title: t.replace, icon: Search, keys: 'Mod-h', run: cm(openReplace), ...edit },

    { id: 'view.palette', title: t.palette, keys: ['Mod-Shift-p', 'F1'], run: ui.openPalette, hidden: true, group: t.groupView },
    { id: 'view.preview', title: t.preview, keys: 'Mod-Shift-v', run: ui.togglePreview, group: t.groupView },
    { id: 'view.source', title: t.sourceOn, run: ui.toggleSource, group: t.groupView },
    { id: 'view.outline', title: t.outline, icon: ListTree, keys: 'Mod-Shift-o', run: ui.toggleOutline, group: t.groupView },
    { id: 'view.shortcuts', title: t.shortcuts, icon: Keyboard, keys: 'Mod-/', run: ui.openShortcuts, group: t.groupView },
    ...(canSave
      ? [{ id: 'file.save', title: t.save, icon: Save, keys: 'Mod-s', run: (c: ToolbarContext) => { void c.save() }, group: t.groupFile }]
      : [])
  ]
}

export type Shortcuts = Record<string, false | string | string[]>

/** Atalhos efetivos de um comando, com a troca feita na prop `shortcuts`. */
export function commandKeys(command: EditorCommand, shortcuts: Shortcuts): string[] {
  const keys = shortcuts[command.id] ?? command.keys
  return keys === false || keys === undefined ? [] : Array.isArray(keys) ? keys : [keys]
}

export function commandBindings(commands: EditorCommand[], ctx: ToolbarContext, shortcuts: Shortcuts): KeyBinding[] {
  return commands.flatMap(command => commandKeys(command, shortcuts).map((key): KeyBinding => ({
    key,
    run: () => command.run(ctx) !== false,
    // Uma tecla nossa sem efeito agora (ex.: nada mais a selecionar) não pode cair no navegador.
    preventDefault: true
  })))
}

const isMac = () => typeof navigator !== 'undefined' && /Mac|iP(?:hone|ad)/.test(navigator.platform)

const KEY_LABELS: Record<string, string> = { ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→' }

/** `Mod-Shift-p` → `Ctrl+Shift+P` (ou `⌘⇧P` no Mac). */
export function formatKey(key: string, mac = isMac()): string {
  const parts = key.split(/-(?!$)/).map((part) => {
    if (part === 'Mod') return mac ? '⌘' : 'Ctrl'
    if (part === 'Shift') return mac ? '⇧' : 'Shift'
    if (part === 'Alt') return mac ? '⌥' : 'Alt'
    return KEY_LABELS[part] ?? (part.length === 1 ? part.toUpperCase() : part)
  })
  return parts.join(mac ? '' : '+')
}

/** O evento corresponde ao atalho? Para as teclas globais do editor quando o foco está fora do texto. */
export function matchesKey(event: KeyboardEvent, key: string): boolean {
  const parts = key.split(/-(?!$)/)
  const name = parts.pop()!
  const mod = isMac() ? event.metaKey : event.ctrlKey
  return mod === parts.includes('Mod') && event.shiftKey === parts.includes('Shift')
    && event.altKey === parts.includes('Alt') && event.key.toLowerCase() === name.toLowerCase()
}

export type { EditorView }
