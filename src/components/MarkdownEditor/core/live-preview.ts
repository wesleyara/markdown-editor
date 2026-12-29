/** Renderização durante a edição. O documento continua sendo markdown puro: aqui só entram decorações
 * que escondem as marcas e desenham o resultado, então nada é convertido nem perdido.
 *
 * - `live` (modo Editor): a linha do cursor mostra o markdown dela;
 * - `notion`: as marcas só aparecem quando o cursor encosta no próprio trecho (negrito, link…) e os
 *   prefixos de bloco (`#`, `>`, `-`) nunca aparecem. */
import type { EditorState, Extension, Range, Transaction } from '@codemirror/state'
import type { DecorationSet, ViewUpdate } from '@codemirror/view'
import type { SyntaxNode, SyntaxNodeRef } from '@lezer/common'

import { syntaxTree } from '@codemirror/language'
import { EditorSelection, EditorState as State, Facet, Prec, RangeSet, StateEffect, StateField } from '@codemirror/state'
import { Decoration, EditorView, gutterLineClass, GutterMarker, keymap, ViewPlugin } from '@codemirror/view'

import type { CalloutRegion } from './blocks'
import type { EditorRuntime } from './runtime'

import { calloutInfo } from '../plugins/containers'
import { getMessages } from '../utils/i18n'
import { frontmatterRange, topBlocks } from './blocks'
import {
  BlockWidget, BulletWidget, CalloutTitleWidget, CheckboxWidget, CodeHeaderWidget, HrWidget, ImageWidget, MathWidget, openCover
} from './widgets'

interface LiveConfig { mode: 'live' | 'notion', runtime: EditorRuntime }

const liveConfig = Facet.define<LiveConfig, LiveConfig | null>({ combine: values => values[0] ?? null })

/** Antes do primeiro foco nada é revelado: abrir um documento mostra tudo renderizado. */
const setTouched = StateEffect.define<boolean>()
const touched = StateField.define<boolean>({
  create: () => false,
  update: (value, tr) => tr.effects.reduce((v, e) => (e.is(setTouched) ? e.value : v), value)
})

interface Reveal {
  /** Botão do mouse pressionado (ou recém-solto): nada muda de lugar sob o ponteiro. */
  held: boolean
  /** Seleção que decide quais marcas aparecem; `null` = nenhuma. */
  selection: EditorSelection | null
}

const setHeld = StateEffect.define<boolean>()

/** Mostrar e esconder marcas desloca o texto. Por isso a seleção que as revela não é sempre a atual:
 * ela espera o mouse ser solto e ignora seleções que só foram estendidas (arrastar, Shift+setas). */
const reveal = StateField.define<Reveal>({
  create: () => ({ held: false, selection: null }),
  update(value, tr) {
    const pressed = tr.effects.find(e => e.is(setHeld))?.value as boolean | undefined
    const current = tr.newSelection
    if (tr.docChanged) return { held: false, selection: tr.state.field(touched) ? current : null }
    if (pressed) return value.held ? value : { ...value, held: true }
    if (value.held && pressed === undefined && (!tr.selection || tr.isUserEvent('select.pointer'))) return value
    if (!tr.selection && pressed === undefined && !tr.effects.some(e => e.is(setTouched))) return value
    const extended = !current.main.empty && current.ranges.length === 1
      && (pressed === false || current.main.anchor === tr.startState.selection.main.anchor)
    if (extended) return value.held ? { ...value, held: false } : value
    return { held: false, selection: tr.state.field(touched) ? current : null }
  }
})

/** Espera um possível segundo clique, que precisa cair no mesmo lugar do primeiro. */
const RELEASE_DELAY = 250

const holdWhilePressed = ViewPlugin.fromClass(
  class {
    private readonly view: EditorView
    private timer: ReturnType<typeof setTimeout> | undefined
    private readonly release = () => {
      this.unlisten()
      this.timer = setTimeout(() => this.view.dispatch({ effects: setHeld.of(false) }), RELEASE_DELAY)
    }

    constructor(view: EditorView) {
      this.view = view
    }

    press() {
      this.unlisten()
      window.addEventListener('mouseup', this.release)
      window.addEventListener('dragend', this.release)
      window.addEventListener('blur', this.release)
      this.view.dispatch({ effects: setHeld.of(true) })
    }

    unlisten() {
      clearTimeout(this.timer)
      window.removeEventListener('mouseup', this.release)
      window.removeEventListener('dragend', this.release)
      window.removeEventListener('blur', this.release)
    }

    destroy() { this.unlisten() }
  },
  {
    eventHandlers: {
      mousedown(event) {
        if (event.button === 0) this.press()
      }
    }
  }
)

/** Uma seleção que engloba o trecho inteiro (ex.: Ctrl+A) não o revela; uma que entra nele, sim. */
function touches(state: EditorState, from: number, to: number) {
  const selection = state.field(reveal, false)?.selection
  if (!selection) return false
  return selection.ranges.some(r =>
    r.empty ? r.head >= from && r.head <= to : r.from < to && r.to > from && !(r.from <= from && r.to >= to)
  )
}

function touchesLines(state: EditorState, from: number, to: number) {
  return touches(state, state.doc.lineAt(from).from, state.doc.lineAt(to).to)
}

// ---------- capa (frontmatter) ----------

/** A capa abre por ação explícita e fecha quando o cursor sai dela. */
const coverOpen = StateField.define<boolean>({
  create: () => false,
  update(value, tr) {
    if (tr.effects.some(e => e.is(openCover))) return true
    if (!value) return false
    const cover = frontmatterRange({ doc: tr.newDoc })
    return cover !== null && tr.newSelection.ranges.some(range => range.head <= cover.to)
  }
})

/** A capa que está renderizada agora, se houver texto depois dela para o cursor ficar. */
function closedCover(state: EditorState) {
  const cover = state.field(coverOpen, false) ? null : frontmatterRange(state)
  return cover && cover.to < state.doc.length ? cover : null
}

/** Com a capa fechada, o cursor vai para a linha depois dela: digitar ali dentro estragaria o texto escondido. */
const keepOutOfCover = State.transactionFilter.of((tr) => {
  if (tr.effects.some(e => e.is(openCover))) return tr
  const { main } = tr.newSelection
  if (!main.empty) return tr
  if (tr.docChanged) {
    if (main.head > 0 || !tr.startState.field(touched)) return tr
  } else if (!(tr.selection || tr.effects.some(e => e.is(setTouched))) || tr.startState.field(coverOpen)) {
    return tr
  }
  const cover = frontmatterRange({ doc: tr.newDoc })
  if (!cover || cover.to >= tr.newDoc.length || main.head > cover.to) return tr
  return [tr, { selection: { anchor: cover.to + 1 }, sequential: true }]
})

/** Apagar no começo da linha seguinte juntaria o texto ao `---` escondido. */
const coverKeymap = Prec.highest(keymap.of(['Backspace', 'Mod-Backspace', 'Alt-Backspace'].map(key => ({
  key,
  run({ state }: EditorView) {
    const { empty, head } = state.selection.main
    return empty && head === (closedCover(state)?.to ?? -2) + 1
  }
}))))

// ---------- blocos inteiros ----------

interface BlockState {
  callouts: CalloutRegion[]
  deco: DecorationSet
  /** Classes na numeração, para ela acompanhar a altura de títulos e caixas. */
  gutter: RangeSet<GutterMarker>
  replaced: { from: number, to: number }[]
}

class LineClass extends GutterMarker {
  override elementClass: string
  constructor(className: string) {
    super()
    this.elementClass = className
  }

  override eq(other: LineClass) { return other.elementClass === this.elementClass }
}

const DIAGRAM = /^\s*(?:```|~~~)\s*(?:mermaid)\b/i

function richKind(state: EditorState, kind: string, from: number, to: number): null | string {
  if (kind === 'Table' || kind === 'BlockMath' || kind === 'HTMLBlock' || kind === 'Frontmatter') {
    if (kind === 'BlockMath' && !/^\$\$[\s\S]+\$\$\s*$/.test(state.sliceDoc(from, to))) return null
    // Comentário HTML não desenha nada; melhor continuar visível.
    if (kind === 'HTMLBlock' && /^\s*<!--/.test(state.sliceDoc(from, from + 16))) return null
    return kind
  }
  if (kind === 'FencedCode' && DIAGRAM.test(state.sliceDoc(from, from + 32))) {
    return /\n\s*(?:```|~~~)\s*$/.test(state.sliceDoc(from, to)) ? 'Diagram' : null
  }
  return null
}

function buildBlocks(state: EditorState): BlockState {
  const { runtime } = state.facet(liveConfig)!
  const deco: Range<Decoration>[] = []
  const replaced: BlockState['replaced'] = []
  const callouts: CalloutRegion[] = []
  const gutter: Range<GutterMarker>[] = []
  const lineClass = (pos: number, name: string) => gutter.push(new LineClass(name).range(state.doc.lineAt(pos).from))

  for (const block of topBlocks(state)) {
    const level = /Heading(\d)$/.exec(block.kind)?.[1]
    if (level) lineClass(block.from, `mde-gutter-${block.from === 0 ? 'first-' : ''}h${level}`)
    if (block.kind === 'Callout') {
      callouts.push(block as CalloutRegion)
      lineClass(block.from, 'mde-gutter-box')
      const { closeFrom } = block as CalloutRegion
      if (closeFrom !== null && !touches(state, closeFrom, block.to)) lineClass(closeFrom, 'mde-gutter-hidden')
      continue
    }
    const from = state.doc.lineAt(block.from).from
    const to = state.doc.lineAt(block.to).to
    const kind = richKind(state, block.kind, from, to)
    if (block.kind === 'FencedCode') {
      const last = state.doc.lineAt(to)
      if (last.from > from && /^\s*(?:`{3,}|~{3,})\s*$/.test(last.text) && !touches(state, last.from, to)) lineClass(last.from, 'mde-gutter-hidden')
    }
    if (!kind) continue
    const source = state.sliceDoc(from, to)
    if (kind === 'Frontmatter' ? !state.field(coverOpen) : !touches(state, from, to)) {
      deco.push(Decoration.replace({ widget: new BlockWidget(runtime, kind, source), block: true }).range(from, to))
      replaced.push({ from, to })
    } else if (runtime.state.settings.previewWhileEditing && (kind === 'Diagram' || kind === 'BlockMath')) {
      deco.push(Decoration.widget({ widget: new BlockWidget(runtime, kind, source, true), block: true, side: 1 }).range(to))
    }
  }
  return { callouts, deco: Decoration.set(deco, true), gutter: RangeSet.of(gutter, true), replaced }
}

const blockField = StateField.define<BlockState>({
  create: buildBlocks,
  update(value, tr: Transaction) {
    const changed = tr.docChanged || tr.startState.field(reveal, false) !== tr.state.field(reveal)
      || tr.startState.field(coverOpen, false) !== tr.state.field(coverOpen)
      || syntaxTree(tr.startState) !== syntaxTree(tr.state)
    return changed ? buildBlocks(tr.state) : value
  },
  provide: field => [
    EditorView.decorations.from(field, value => value.deco),
    gutterLineClass.from(field, value => value.gutter)
  ]
})

// ---------- linhas e trechos em linha ----------

const hide = Decoration.replace({})
const mark = (className: string, attributes?: Record<string, string>) => Decoration.mark({ class: className, attributes })
const line = (className: string, attributes?: Record<string, string>) => Decoration.line({ class: className, attributes })

const INLINE_CLASS: Record<string, string> = {
  Emphasis: 'mde-lp-em',
  InlineCode: 'mde-lp-code',
  Strikethrough: 'mde-lp-strike',
  StrongEmphasis: 'mde-lp-strong'
}
const HTML_TAGS = new Set(['b', 'del', 'em', 'i', 'kbd', 'mark', 's', 'strong', 'sub', 'sup', 'u'])

const isSafeUrl = (url: string) => !/^\s*(?:javascript|vbscript|data:(?!image\/))/i.test(url)

function buildInline(view: EditorView) {
  const { state } = view
  const { mode, runtime } = state.facet(liveConfig)!
  const { callouts, replaced } = state.field(blockField)
  const t = getMessages(runtime.state.language)
  const deco: Range<Decoration>[] = []
  const atomic: Range<Decoration>[] = []
  const { doc } = state

  const revealPrefix = (from: number, to: number) => mode === 'live' && touchesLines(state, from, to)
  const hideRange = (from: number, to: number) => {
    if (to > from) deco.push(hide.range(from, to))
  }
  const prefix = (from: number, to: number, decoration = hide) => {
    if (to <= from) return
    deco.push(decoration.range(from, to))
    if (mode === 'notion') atomic.push(decoration.range(from, to))
  }
  const skipSpaces = (pos: number) => {
    const end = doc.lineAt(pos).to
    while (pos < end && /[ \t]/.test(state.sliceDoc(pos, pos + 1))) pos++
    return pos
  }
  const eachLine = (from: number, to: number, fn: (lineFrom: number, index: number, lineTo: number) => void) => {
    let i = 0
    for (let pos = from; pos <= to;) {
      const l = doc.lineAt(pos)
      fn(l.from, i++, l.to)
      pos = l.to + 1
    }
  }
  const isReplaced = (from: number, to: number) => replaced.some(r => from >= r.from && to <= r.to)

  function heading(node: SyntaxNodeRef, level: number) {
    const first = doc.lineAt(node.from)
    deco.push(line(`mde-lp-h mde-lp-h${level}`).range(first.from))
    if (revealPrefix(node.from, node.to)) return
    const marks = node.node.getChildren('HeaderMark')
    const [open, close] = marks
    if (open && node.name.startsWith('ATX')) prefix(open.from, skipSpaces(open.to))
    if (close) hideRange(close.from - (/\s/.test(state.sliceDoc(close.from - 1, close.from)) ? 1 : 0), close.to)
  }

  function fencedCode(node: SyntaxNodeRef) {
    const from = doc.lineAt(node.from)
    const to = doc.lineAt(node.to)
    const closed = to.number > from.number && node.node.getChildren('CodeMark').length > 1
    // O corpo se edita com o cabeçalho no lugar; cada cerca só aparece com o cursor na linha dela.
    const openShown = touches(state, from.from, from.to)
    const closeShown = !closed || touches(state, to.from, to.to)
    eachLine(from.from, to.to, (at, _i, end) => {
      const classes = ['mde-lp-pre']
      if (at === from.from) classes.push(openShown ? 'mde-lp-pre-first' : 'mde-lp-pre-first mde-lp-pre-head')
      if (at === to.from) classes.push(closeShown ? 'mde-lp-pre-last' : 'mde-lp-pre-last mde-lp-pre-foot')
      deco.push(line(classes.join(' '), { spellcheck: 'false' }).range(at))
      if (at === from.from && !openShown) {
        const info = node.node.getChild('CodeInfo')
        const widget = new CodeHeaderWidget(runtime, info ? state.sliceDoc(info.from, info.to).split(/\s/)[0]! : '')
        deco.push(Decoration.replace({ widget }).range(at, end))
      } else if (at === to.from && !closeShown) {
        hideRange(at, end)
      }
    })
  }

  function listItem(node: SyntaxNodeRef) {
    const listMark = node.node.getChild('ListMark')
    if (!listMark) return
    let depth = 0
    for (let p = node.node.parent; p; p = p.parent) if (p.name === 'ListItem') depth++
    const first = doc.lineAt(listMark.from)
    const attributes = { style: `--mde-depth:${depth}` }
    const task = node.node.getChild('Task')
    const taskMark = task?.getChild('TaskMarker')
    const checked = !!taskMark && /x/i.test(state.sliceDoc(taskMark.from, taskMark.to))
    deco.push(line(`mde-lp-li${checked ? ' mde-lp-done' : ''}`, attributes).range(first.from))

    // Linhas de continuação do próprio item (as de subitens têm a decoração delas).
    for (let child = node.node.firstChild; child; child = child.nextSibling) {
      if (child.name !== 'Paragraph') continue
      eachLine(child.from, child.to, (at, _i, end) => {
        if (at <= first.from) return
        deco.push(line('mde-lp-li-more', attributes).range(at))
        const text = skipSpaces(at)
        if (text < end && !touches(state, at, text)) prefix(at, text)
      })
    }

    // O recuo e o marcador viram um só elemento de largura fixa: o texto não anda ao entrar na linha.
    const contentFrom = skipSpaces(taskMark ? taskMark.to : listMark.to)
    const markerTo = taskMark ? contentFrom : Math.min(contentFrom, listMark.to + 1)
    if (markerTo === listMark.to) return
    if (mode === 'live' && touches(state, first.from, markerTo - 1)) return
    const text = state.sliceDoc(listMark.from, listMark.to)
    const widget = taskMark
      ? new CheckboxWidget(checked, t.taskDone)
      : new BulletWidget(/\d/.test(text) ? text : ['•', '◦', '▪'][depth % 3]!)
    const from = first.from + first.text.search(/[^\s>]|$/)
    prefix(from <= listMark.from ? listStart(first.from, listMark.from) : listMark.from, markerTo, Decoration.replace({ widget }))
  }
  /** Início do recuo do item, sem engolir as marcas de citação antes dele. */
  function listStart(lineFrom: number, markFrom: number) {
    const before = state.sliceDoc(lineFrom, markFrom)
    return markFrom - (/[ \t]*$/.exec(before)?.[0].length ?? 0) + (before.includes('>') ? 1 : 0)
  }

  function link(node: SyntaxNodeRef) {
    const url = node.node.getChild('URL')
    const marks = node.node.getChildren('LinkMark')
    if (!url || marks.length < 2) return
    const href = state.sliceDoc(url.from, url.to)
    const [open, close] = marks as [SyntaxNode, SyntaxNode]
    if (close.from > open.to) {
      const attributes = isSafeUrl(href) ? { 'data-href': href, 'title': `${href}\n${t.openLinkHint}` } : undefined
      deco.push(mark('mde-lp-link', attributes).range(open.to, close.from))
    }
    if (touches(state, node.from, node.to)) return
    hideRange(open.from, open.to)
    hideRange(close.from, node.to)
  }

  function image(node: SyntaxNodeRef) {
    const url = node.node.getChild('URL')
    const marks = node.node.getChildren('LinkMark')
    if (!url || marks.length < 2 || touches(state, node.from, node.to)) return
    const src = state.sliceDoc(url.from, url.to)
    if (!isSafeUrl(src)) return
    const widget = new ImageWidget(src, state.sliceDoc(marks[0]!.to, marks[1]!.from))
    deco.push(Decoration.replace({ widget }).range(node.from, node.to))
  }

  /** `<u>…</u>`, `<mark>…</mark>` etc.: casa as tags irmãs e estiliza o miolo. */
  function htmlTag(node: SyntaxNodeRef) {
    const open = /^<([a-z]+)\s*>$/i.exec(state.sliceDoc(node.from, node.to))
    const name = open?.[1]!.toLowerCase()
    if (!name || !HTML_TAGS.has(name)) return
    let nested = 0
    for (let next = node.node.nextSibling; next; next = next.nextSibling) {
      if (next.name !== 'HTMLTag') continue
      const tag = state.sliceDoc(next.from, next.to).toLowerCase()
      if (tag === `<${name}>`) nested++
      else if (tag === `</${name}>` && nested-- === 0) {
        if (next.from > node.to) deco.push(mark(`mde-lp-html-${name}`).range(node.to, next.from))
        if (!touches(state, node.from, next.to)) {
          hideRange(node.from, node.to)
          hideRange(next.from, next.to)
        }
        return
      }
    }
  }

  // Dica na linha vazia do cursor, como no Notion.
  const cursor = state.selection.main
  if (mode === 'notion' && cursor.empty && state.field(touched) && !state.readOnly) {
    const current = doc.lineAt(cursor.head)
    const inside = syntaxTree(state).resolveInner(current.from, 1).name
    if (!current.length && inside === 'Document') {
      deco.push(line('mde-lp-hint', { 'data-hint': t.slashHint }).range(current.from))
    }
  }

  if (mode === 'notion') {
    for (const range of view.visibleRanges) {
      eachLine(range.from, range.to, (at, _i, end) => {
        if (at === end) deco.push(line('mde-lp-blank').range(at))
      })
    }
  }

  for (const callout of callouts) {
    if (!view.visibleRanges.some(r => callout.from <= r.to && callout.to >= r.from)) continue
    const info = calloutInfo(callout.type, runtime.state.language)
    const open = doc.lineAt(callout.from)
    const lastLine = doc.lineAt(callout.to).from
    const closeLine = callout.closeFrom === null ? null : doc.lineAt(callout.closeFrom)
    eachLine(callout.from, callout.to, (at) => {
      const classes = [`mde-lp-callout mde-lp-callout--${info.cls}`]
      if (at === open.from) classes.push('mde-lp-callout-first')
      if (at === lastLine) classes.push('mde-lp-callout-last')
      if (at === closeLine?.from && !touches(state, closeLine.from, closeLine.to)) classes.push('mde-lp-callout-foot')
      deco.push(line(classes.join(' ')).range(at))
    })
    if (!touches(state, open.from, open.to)) {
      deco.push(Decoration.replace({ widget: new CalloutTitleWidget(callout.title || info.title) }).range(open.from, open.to))
    }
    if (closeLine && !touches(state, closeLine.from, closeLine.to)) hideRange(closeLine.from, closeLine.to)
  }

  for (const range of view.visibleRanges) {
    syntaxTree(state).iterate({
      from: range.from,
      to: range.to,
      enter(node) {
        if (node.name !== 'Document' && isReplaced(node.from, node.to)) return false
        const inlineClass = INLINE_CLASS[node.name]
        if (inlineClass) {
          const marks = node.node.getChildren(node.name === 'InlineCode' ? 'CodeMark' : node.name === 'Strikethrough' ? 'StrikethroughMark' : 'EmphasisMark')
          deco.push(mark(inlineClass).range(node.from, node.to))
          if (!touches(state, node.from, node.to)) for (const m of marks) hideRange(m.from, m.to)
          return
        }
        const level = /^(?:ATX|Setext)Heading(\d)$/.exec(node.name)
        if (level) return heading(node, Number(level[1]))

        switch (node.name) {
          case 'Autolink': {
            const url = node.node.getChild('URL')
            if (url && !touches(state, node.from, node.to)) {
              hideRange(node.from, url.from)
              hideRange(url.to, node.to)
            }
            return
          }
          case 'Blockquote':
            eachLine(node.from, node.to, at => deco.push(line('mde-lp-quote').range(at)))
            return
          case 'Escape':
            if (!touches(state, node.from, node.to)) hideRange(node.from, node.from + 1)
            return
          case 'FencedCode':
            fencedCode(node)
            return false
          case 'HorizontalRule':
            deco.push(line('mde-lp-hr-line').range(doc.lineAt(node.from).from))
            if (!touches(state, node.from, node.to)) {
              deco.push(Decoration.replace({ widget: new HrWidget() }).range(node.from, node.to))
            }
            return
          case 'HTMLTag':
            htmlTag(node)
            return
          case 'Image':
            image(node)
            return false
          case 'InlineMath':
            if (touches(state, node.from, node.to)) return
            deco.push(Decoration.replace({ widget: new MathWidget(state.sliceDoc(node.from + 1, node.to - 1)) }).range(node.from, node.to))
            return
          case 'Link':
            link(node)
            return
          case 'ListItem':
            listItem(node)
            return
          case 'QuoteMark':
            if (!revealPrefix(node.from, node.to)) {
              const space = state.sliceDoc(node.to, node.to + 1) === ' ' ? 1 : 0
              prefix(node.from, node.to + space)
            }
            return
          case 'URL': {
            const parent = node.node.parent?.name
            const text = state.sliceDoc(node.from, node.to)
            if (parent === 'Link' || parent === 'Image' || !isSafeUrl(text)) return
            const href = /^www\./i.test(text) ? `https://${text}` : text.includes('@') && !text.includes(':') ? `mailto:${text}` : text
            deco.push(mark('mde-lp-link', { 'data-href': href, 'title': t.openLinkHint }).range(node.from, node.to))
          }
        }
      }
    })
  }
  return { atomic: Decoration.set(atomic, true), deco: Decoration.set(deco, true) }
}

const inlinePlugin = ViewPlugin.fromClass(
  class {
    deco: DecorationSet
    atomic: DecorationSet

    constructor(view: EditorView) {
      const built = buildInline(view)
      this.deco = built.deco
      this.atomic = built.atomic
    }

    update(update: ViewUpdate) {
      const changed = update.docChanged || update.selectionSet || update.viewportChanged
        || syntaxTree(update.startState) !== syntaxTree(update.state)
        || update.startState.field(blockField, false) !== update.state.field(blockField)
        || update.startState.field(reveal, false) !== update.state.field(reveal)
      if (!changed) return
      // Trocar as decorações no meio de uma composição (acentos, IME) interromperia a digitação.
      if (update.view.composing) {
        this.deco = this.deco.map(update.changes)
        this.atomic = this.atomic.map(update.changes)
        return
      }
      const built = buildInline(update.view)
      this.deco = built.deco
      this.atomic = built.atomic
    }
  },
  {
    decorations: plugin => plugin.deco,
    provide: plugin => EditorView.atomicRanges.of(view => view.plugin(plugin)?.atomic ?? RangeSet.empty)
  }
)

// ---------- modo Notion: o cursor nunca fica antes de um prefixo escondido ----------

const BLOCK_PREFIX = /^(?:\s*(?:>\s?)+)?(?:\s*(?:[-*+]|\d+[.)])\s+(?:\[[ xX]\]\s+)?|#{1,6}\s+)?/

/** Posição do texto visível na linha, depois de `# `, `> `, `- `… (0 = sem prefixo). */
export function hiddenPrefixLength(state: EditorState, lineFrom: number): number {
  const { text } = state.doc.lineAt(lineFrom)
  const length = BLOCK_PREFIX.exec(text)?.[0].length ?? 0
  if (!length || !/[#>*+\d-]/.test(text.slice(0, length))) return 0
  const at = lineFrom + text.search(/\S/)
  for (let node: null | SyntaxNode = syntaxTree(state).resolveInner(at, 1); node; node = node.parent) {
    if (/^(?:ATXHeading\d|Blockquote|ListItem)$/.test(node.name)) return length
    if (/Code|Math|HTMLBlock/.test(node.name)) return 0
  }
  return 0
}

const keepOutOfPrefix = State.transactionFilter.of((tr) => {
  if (!tr.selection || tr.docChanged || !tr.newSelection.main.empty) return tr
  const old = tr.startState.selection
  let moved = false
  const ranges = tr.newSelection.ranges.map((range, i) => {
    if (!range.empty) return range
    const l = tr.newDoc.lineAt(range.head)
    const length = hiddenPrefixLength(tr.startState, l.from)
    if (!length || range.head >= l.from + length) return range
    moved = true
    // Seta para a esquerda na borda do texto: segue para o fim da linha anterior.
    const previous = old.ranges[Math.min(i, old.ranges.length - 1)]!
    if (tr.isUserEvent('select') && !tr.isUserEvent('select.pointer') && previous.head === l.from + length && l.from > 0) {
      return EditorSelection.cursor(l.from - 1)
    }
    return EditorSelection.cursor(l.from + length)
  })
  return moved ? [tr, { selection: EditorSelection.create(ranges, tr.newSelection.mainIndex), sequential: true }] : tr
})

/** Enter com o cursor no começo de um título abre uma linha acima em vez de quebrar o `#`. */
const notionKeymap = Prec.highest(keymap.of([{
  key: 'Enter',
  run(view) {
    const { empty, head } = view.state.selection.main
    const l = view.state.doc.lineAt(head)
    const length = hiddenPrefixLength(view.state, l.from)
    if (!empty || !/^#{1,6}\s/.test(l.text) || head !== l.from + length || head === l.to) return false
    view.dispatch({ changes: { from: l.from, insert: '\n' }, scrollIntoView: true, userEvent: 'input' })
    return true
  }
}]))

export function livePreview(mode: 'live' | 'notion', runtime: EditorRuntime): Extension {
  return [
    liveConfig.of({ mode, runtime }),
    touched,
    reveal,
    coverOpen,
    holdWhilePressed,
    blockField,
    inlinePlugin,
    EditorView.editorAttributes.of({ class: `mde-lp mde-lp--${mode}` }),
    EditorView.domEventHandlers({
      focus: (_event, view) => {
        if (view.state.field(touched, false)) return
        // Fora do ciclo do evento: o CodeMirror ainda está processando o foco.
        queueMicrotask(() => view.dispatch({ effects: setTouched.of(true) }))
      },
      click: (event) => {
        const link = (event.target as HTMLElement).closest<HTMLElement>('[data-href]')
        if (!link || !(event.ctrlKey || event.metaKey)) return false
        window.open(link.dataset.href, '_blank', 'noopener,noreferrer')
        return true
      }
    }),
    coverKeymap,
    mode === 'notion' ? [keepOutOfPrefix, notionKeymap] : [],
    keepOutOfCover
  ]
}
