/** Modelo de blocos sobre o markdown (parágrafo, item de lista, tabela, callout…), usado pela alça do
 * modo Notion e pelos comandos de mover, duplicar e excluir. */
import type { EditorState, TransactionSpec } from '@codemirror/state'

import { ensureSyntaxTree, syntaxTree } from '@codemirror/language'
import { EditorSelection } from '@codemirror/state'

import { CALLOUT_CLOSE, CALLOUT_OPEN } from './language'

export interface EditorBlock {
  from: number
  to: number
  kind: string
}

export interface CalloutRegion extends EditorBlock {
  type: string
  title: string
  /** Fim da linha de abertura e início da de fechamento (`null` se ainda não foi fechado). */
  openTo: number
  closeFrom: null | number
}

const tree = (state: EditorState) => ensureSyntaxTree(state, state.doc.length, 60) ?? syntaxTree(state)

/** Frontmatter no topo do documento (o "hero"). */
export function frontmatterRange({ doc }: Pick<EditorState, 'doc'>): { from: number, to: number } | null {
  if (doc.line(1).text.trimEnd() !== '---') return null
  for (let n = 2; n <= Math.min(doc.lines, 80); n++) {
    const line = doc.line(n)
    if (line.text.trimEnd() === '---') return { from: 0, to: line.to }
  }
  return null
}

/** Blocos de primeiro nível, com callouts, `<details>` e frontmatter agrupados numa unidade só. */
export function topBlocks(state: EditorState): (CalloutRegion | EditorBlock)[] {
  const blocks: (CalloutRegion | EditorBlock)[] = []
  const front = frontmatterRange(state)
  if (front) blocks.push({ ...front, kind: 'Frontmatter' })

  let callout: CalloutRegion | null = null
  let details: EditorBlock | null = null
  for (let node = tree(state).topNode.firstChild; node; node = node.nextSibling) {
    if (front && node.from < front.to) continue
    const text = () => state.sliceDoc(node!.from, node!.to)

    if (details) {
      details.to = node.to
      if (node.name === 'HTMLBlock' && /<\/details>/i.test(text())) details = null
      continue
    }
    if (node.name === 'CalloutMark') {
      if (callout && CALLOUT_CLOSE.test(text())) {
        callout.to = node.to
        callout.closeFrom = node.from
        callout = null
        continue
      }
      const open = CALLOUT_OPEN.exec(text())
      if (open && !callout) {
        callout = {
          from: node.from, to: node.to, kind: 'Callout', type: open[2]!.toLowerCase(), title: open[3]!,
          openTo: node.to, closeFrom: null
        }
        blocks.push(callout)
        continue
      }
    }
    if (callout) {
      callout.to = node.to
      continue
    }
    const block = { from: node.from, to: node.to, kind: node.name }
    blocks.push(block)
    if (node.name === 'HTMLBlock' && /^\s*<details/i.test(text()) && !/<\/details>/i.test(text())) details = block
  }
  return blocks
}

/** O bloco em `pos`; dentro de uma lista, o item mais interno. */
export function blockAt(state: EditorState, pos: number): EditorBlock | null {
  const top = topBlocks(state).find(b => pos >= b.from && pos <= b.to)
  if (!top) return null
  if (!/List$/.test(top.kind)) return lineAligned(state, top)
  const line = state.doc.lineAt(pos)
  const inside = line.from + (line.text.length - line.text.trimStart().length)
  for (let node = tree(state).resolveInner(inside, 1); node.parent; node = node.parent) {
    if (node.name === 'ListItem') return lineAligned(state, { from: node.from, to: node.to, kind: 'ListItem' })
  }
  return lineAligned(state, top)
}

const lineAligned = (state: EditorState, b: EditorBlock): EditorBlock => ({
  kind: b.kind,
  from: state.doc.lineAt(b.from).from,
  to: state.doc.lineAt(b.to).to
})

/** Onde um bloco pode ser solto: início de cada bloco (ou item de lista) e fim do documento. */
export function dropTargets(state: EditorState): number[] {
  const targets = new Set<number>()
  for (const block of topBlocks(state)) {
    if (block.kind === 'Frontmatter') continue
    targets.add(state.doc.lineAt(block.from).from)
    if (!/List$/.test(block.kind)) continue
    tree(state).iterate({
      from: block.from,
      to: block.to,
      enter: (n) => { if (n.name === 'ListItem') targets.add(state.doc.lineAt(n.from).from) }
    })
  }
  targets.add(state.doc.length)
  return [...targets].sort((a, b) => a - b)
}

/** Intervalo a remover junto com o bloco: a quebra e as linhas em branco que o separavam. */
function removalRange(state: EditorState, block: EditorBlock) {
  let { from, to } = block
  if (block.kind === 'ListItem') {
    if (to < state.doc.length) to++
    else if (from > 0) from--
    return { from, to }
  }
  let next = state.doc.lineAt(to).number + 1
  while (next <= state.doc.lines && !state.doc.line(next).text.trim()) next++
  if (next <= state.doc.lines) return { from, to: state.doc.line(next).from }
  to = state.doc.length
  while (from > 0 && /\s/.test(state.sliceDoc(from - 1, from))) from--
  return { from, to }
}

export function moveBlockSpec(state: EditorState, block: EditorBlock, target: number): null | TransactionSpec {
  const removal = removalRange(state, block)
  if (target >= block.from && target <= removal.to && !(target === state.doc.length && removal.to < target)) return null

  const text = state.sliceDoc(block.from, block.to)
  const isItem = block.kind === 'ListItem'
  const LIST_LINE = /^\s*([-*+]|\d+[.)])\s/
  const atEnd = target === state.doc.length
  let insert: string
  let offset: number
  if (atEnd) {
    const last = state.doc.lineAt(target).text
    const lead = !last.trim() ? '' : isItem && LIST_LINE.test(last) ? '\n' : '\n\n'
    insert = lead + text
    offset = lead.length
  } else {
    const line = state.doc.lineAt(target)
    const previous = line.number > 1 ? state.doc.line(line.number - 1).text : ''
    const joins = (other: string) => isItem && LIST_LINE.test(other)
    const lead = previous.trim() && !joins(previous) ? '\n' : ''
    insert = lead + text + (joins(line.text) ? '\n' : '\n\n')
    offset = lead.length
  }
  const changes = state.changes([{ from: removal.from, to: removal.to }, { from: target, insert }])
  const start = target > block.from ? target - (removal.to - removal.from) + offset : target + offset
  return { changes, selection: EditorSelection.cursor(start + text.length), scrollIntoView: true, userEvent: 'move.block' }
}

export function duplicateBlockSpec(state: EditorState, block: EditorBlock): TransactionSpec {
  const text = state.sliceDoc(block.from, block.to)
  const separator = block.kind === 'ListItem' ? '\n' : '\n\n'
  return {
    changes: { from: block.to, insert: separator + text },
    selection: EditorSelection.cursor(block.to + separator.length + text.length),
    scrollIntoView: true,
    userEvent: 'input.duplicate'
  }
}

export function deleteBlockSpec(state: EditorState, block: EditorBlock): TransactionSpec {
  return { changes: removalRange(state, block), userEvent: 'delete.block' }
}
