/** Operações de formatação direto no CodeMirror: funcionam com vários cursores, alternam (aplicar de
 * novo remove) e trabalham por linha nos blocos. */
import type { EditorState, TransactionSpec } from '@codemirror/state'
import type { EditorView } from '@codemirror/view'

import { EditorSelection } from '@codemirror/state'

import type { InsertGenerator } from '../models/markdown-toolbar.models'

const isStar = (marker: string) => /^\*+$/.test(marker)

/** Comprimento da sequência de `*` encostada em `pos` (para não confundir itálico com negrito). */
function starRun(state: EditorState, pos: number, dir: -1 | 1): number {
  let n = 0
  const text = dir < 0 ? state.sliceDoc(Math.max(0, pos - 4), pos) : state.sliceDoc(pos, pos + 4)
  const chars = dir < 0 ? [...text].reverse() : [...text]
  while (chars[n] === '*') n++
  return n
}

function isWrapped(state: EditorState, from: number, to: number, before: string, after: string) {
  if (!before || !after || before.includes('\n')) return false
  if (state.sliceDoc(from - before.length, from) !== before) return false
  if (state.sliceDoc(to, to + after.length) !== after) return false
  if (!isStar(before)) return true
  const run = Math.min(starRun(state, from, -1), starRun(state, to, 1))
  return before.length === 1 ? run % 2 === 1 : run >= 2
}

/** Transação equivalente ao `insert` do md-editor, para cada seleção. Se o gerador só envolve a
 * seleção e ela já está envolvida pelo mesmo par, remove o par. */
export function insertSpec(state: EditorState, generator: InsertGenerator): TransactionSpec {
  return {
    ...state.changeByRange((range) => {
      const selected = state.sliceDoc(range.from, range.to)
      const { targetValue, select, deviationStart, deviationEnd } = generator(selected)
      const start = deviationStart ?? 0
      const end = deviationEnd ?? 0
      const before = targetValue.slice(0, start)
      const after = end < 0 ? targetValue.slice(end) : ''

      if (selected && targetValue === before + selected + after && isWrapped(state, range.from, range.to, before, after)) {
        const from = range.from - before.length
        return {
          changes: [{ from, to: range.from }, { from: range.to, to: range.to + after.length }],
          range: EditorSelection.range(from, from + selected.length)
        }
      }

      const hasSelection = select ?? (deviationStart !== undefined || deviationEnd !== undefined)
      const to = range.from + targetValue.length
      return {
        changes: { from: range.from, to: range.to, insert: targetValue },
        range: hasSelection
          ? EditorSelection.range(range.from + start, Math.max(range.from + start, to + end))
          : EditorSelection.cursor(to)
      }
    }),
    scrollIntoView: true,
    userEvent: 'input'
  }
}

export function applyInsert(view: EditorView, generator: InsertGenerator) {
  view.dispatch(insertSpec(view.state, generator))
  view.focus()
}

export type BlockType
  = | 'bulletList' | 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6'
    | 'orderedList' | 'paragraph' | 'quote' | 'task'

const LINE_PREFIX = /^(\s*)(#{1,6}\s+|>\s?|[-*+]\s+\[[ xX]\]\s+|[-*+]\s+|\d+[.)]\s+)?/

function typeOfPrefix(prefix: string): BlockType {
  const p = prefix.trim()
  if (/^#+$/.test(p)) return `h${p.length}` as BlockType
  if (p === '>') return 'quote'
  if (/\[[ xX]\]$/.test(p)) return 'task'
  if (/^[-*+]$/.test(p)) return 'bulletList'
  if (/^\d/.test(p)) return 'orderedList'
  return 'paragraph'
}

export const blockTypeOfLine = (text: string) => typeOfPrefix(LINE_PREFIX.exec(text)?.[2] ?? '')

function prefixFor(type: BlockType, index: number): string {
  if (/^h\d$/.test(type)) return `${'#'.repeat(Number(type[1]))} `
  return { bulletList: '- ', orderedList: `${index + 1}. `, quote: '> ', task: '- [ ] ' }[type as string] ?? ''
}

/** Transforma as linhas selecionadas no tipo pedido; se todas já são desse tipo, voltam a texto. */
export function setBlockSpec(state: EditorState, type: BlockType, toggle = true): TransactionSpec {
  const lines = new Map<number, { from: number, text: string }>()
  for (const range of state.selection.ranges) {
    for (let pos = range.from; pos <= range.to;) {
      const line = state.doc.lineAt(pos)
      lines.set(line.from, line)
      pos = line.to + 1
    }
  }
  const all = [...lines.values()]
  const targets = all.length > 1 ? all.filter(l => l.text.trim()) : all
  const next = toggle && targets.every(l => blockTypeOfLine(l.text) === type) ? 'paragraph' : type
  const changes = state.changes(targets.map((line, i) => {
    const [, indent = '', prefix = ''] = LINE_PREFIX.exec(line.text) ?? []
    const from = line.from + indent.length
    return { from, to: from + prefix.length, insert: prefixFor(next, i) }
  }))
  return { changes, selection: state.selection.map(changes, 1), scrollIntoView: true, userEvent: 'input' }
}

export function setBlockType(view: EditorView, type: BlockType, toggle = true) {
  view.dispatch(setBlockSpec(view.state, type, toggle))
  view.focus()
}

/** Insere um bloco em linha própria, separado do que há em volta por uma linha em branco. O trecho
 * `select` fica selecionado; vazio, o cursor para ali. */
export function insertBlockSpec(state: EditorState, before: string, select = '', after = ''): TransactionSpec {
  const line = state.doc.lineAt(state.selection.main.head)
  const empty = !line.text.trim()
  const previous = line.number > 1 ? state.doc.line(line.number - 1).text.trim() : ''
  const next = line.number < state.doc.lines ? state.doc.line(line.number + 1).text.trim() : ''
  const lead = empty ? (previous ? '\n' : '') : '\n\n'
  const from = empty ? line.from : line.to
  const body = before + select + after
  const start = from + lead.length + before.length
  // Bloco pronto (tabela, imagem…): a escrita continua num parágrafo novo logo abaixo.
  const complete = !!before && !select && !after
  const tail = (complete ? '\n\n' : '') + (next ? '\n' : '')
  return {
    changes: { from, to: line.to, insert: lead + body + tail },
    selection: complete
      ? EditorSelection.cursor(start + 2)
      : EditorSelection.range(start, start + select.length),
    scrollIntoView: true,
    userEvent: 'input'
  }
}
