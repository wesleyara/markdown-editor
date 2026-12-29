import type { App } from 'vue'

import { StateEffect } from '@codemirror/state'
import { EditorView, WidgetType } from '@codemirror/view'
import katex from 'katex'
import { createApp, reactive } from 'vue'

import type { EditorRuntime } from './runtime'

import MarkdownBlockPreview from '../components/MarkdownBlockPreview.vue'
import { copyText } from '../utils/clipboard'
import { findCodeLanguage, isPlainText } from '../utils/code-languages'
import { getMessages } from '../utils/i18n'
import { fencedCodeAt } from './code-block'
import { derivedId } from './runtime'

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, className: string, text?: string) => {
  const node = document.createElement(tag)
  node.className = className
  if (text !== undefined) node.textContent = text
  return node
}

/** Pedido explícito para editar o texto da capa; sem ele, ela continua renderizada. */
export const openCover = StateEffect.define<null>()

/** Leva o cursor para dentro do trecho que gerou o widget, revelando o markdown dele. */
function revealSource(view: EditorView, dom: HTMLElement, offset = 0) {
  const pos = view.posAtDOM(dom) + offset
  view.dispatch({
    effects: dom.classList.contains('mde-block--frontmatter') ? openCover.of(null) : undefined,
    scrollIntoView: true,
    selection: { anchor: Math.min(pos, view.state.doc.length) }
  })
  view.focus()
}

// ---------- blocos ricos (tabela, mermaid, fórmula, capa, HTML) ----------

interface MountedBlock { app: App, content: { source: string }, observer?: ResizeObserver }
const mounted = new WeakMap<HTMLElement, MountedBlock>()
const heights = new Map<string, number>()
let sequence = 0

const INTERACTIVE = 'a, button, input, select, summary, video, audio, .md-editor-mermaid-action, .md-editor-code-action'

export class BlockWidget extends WidgetType {
  readonly runtime: EditorRuntime
  readonly kind: string
  readonly source: string
  /** Aparece sob o markdown enquanto ele é editado (opção `previewWhileEditing`). */
  readonly companion: boolean

  constructor(runtime: EditorRuntime, kind: string, source: string, companion = false) {
    super()
    this.runtime = runtime
    this.kind = kind
    this.source = source
    this.companion = companion
  }

  override eq(other: BlockWidget) {
    return other.source === this.source && other.kind === this.kind && other.companion === this.companion
  }

  override get estimatedHeight() {
    return heights.get(this.source) ?? -1
  }

  toDOM(view: EditorView) {
    const dom = el('div', `mde-block mde-block--${this.kind.toLowerCase()}${this.companion ? ' mde-block--companion' : ''}`)
    const host = dom.appendChild(el('div', 'mde-block-body'))
    const content = reactive({ source: this.source })
    const app = createApp(MarkdownBlockPreview, {
      editorId: derivedId(this.runtime.id, `block${++sequence}`), state: this.runtime.state, content
    })
    app.mount(host)

    // Mermaid e imagens mudam de altura depois de montados; o CodeMirror precisa saber.
    const observer = typeof ResizeObserver === 'undefined'
      ? undefined
      : new ResizeObserver(() => {
          if (dom.offsetHeight) heights.set(content.source, dom.offsetHeight)
          view.requestMeasure()
        })
    observer?.observe(dom)
    mounted.set(dom, { app, content, observer })

    if (!this.companion) {
      const t = getMessages(this.runtime.state.language)
      const source = el('button', 'mde-block-source', '</>')
      source.type = 'button'
      source.title = t.showMarkdown
      source.setAttribute('aria-label', t.showMarkdown)
      dom.appendChild(source)
      // Num diagrama, fórmula ou capa o cursor vai para a primeira linha do conteúdo, não para a da cerca.
      const inside = () => /^\s*(?:`{3}|~{3}|\$\$\n|---\s*\n)/.test(content.source) ? content.source.indexOf('\n') + 1 : 0
      // Enter ou espaço no botão: um clique sem ponteiro.
      source.addEventListener('click', (event) => {
        if (event.detail === 0) revealSource(view, dom, inside())
      })
      dom.addEventListener('mousedown', (event) => {
        const target = event.target as HTMLElement
        if (event.button !== 0) return
        if (target === source) {
          event.preventDefault()
          revealSource(view, dom, inside())
          return
        }
        if (target.closest(INTERACTIVE)) return
        event.preventDefault()
        if (view.state.readOnly) return
        const from = view.posAtDOM(dom)
        const block = { from, kind: this.kind, source: content.source, to: from + content.source.length }
        if (!this.runtime.editBlock?.(view, block)) revealSource(view, dom, inside())
      })
    }
    return dom
  }

  override updateDOM(dom: HTMLElement, _view: EditorView, from?: WidgetType) {
    const current = mounted.get(dom)
    if (!current || !(from instanceof BlockWidget)) return false
    if (from.kind !== this.kind || from.companion !== this.companion) return false
    current.content.source = this.source
    return true
  }

  override destroy(dom: HTMLElement) {
    const current = mounted.get(dom)
    current?.observer?.disconnect()
    current?.app.unmount()
    mounted.delete(dom)
  }

  override ignoreEvent() { return true }
}

// ---------- itens em linha ----------

export class BulletWidget extends WidgetType {
  readonly label: string
  constructor(label: string) {
    super()
    this.label = label
  }

  override eq(other: BulletWidget) { return other.label === this.label }
  toDOM() { return el('span', 'mde-lp-bullet', this.label) }
  override ignoreEvent() { return false }
}

export class CheckboxWidget extends WidgetType {
  readonly checked: boolean
  readonly label: string
  constructor(checked: boolean, label: string) {
    super()
    this.checked = checked
    this.label = label
  }

  override eq(other: CheckboxWidget) { return other.checked === this.checked }

  toDOM(view: EditorView) {
    const wrap = el('span', 'mde-lp-check')
    const input = wrap.appendChild(el('input', 'mde-lp-checkbox'))
    input.type = 'checkbox'
    input.checked = this.checked
    input.setAttribute('aria-label', this.label)
    input.addEventListener('mousedown', event => event.preventDefault())
    input.addEventListener('click', (event) => {
      event.preventDefault()
      if (view.state.readOnly) return
      const from = view.posAtDOM(wrap)
      const text = view.state.doc.lineAt(from).text
      const at = view.state.doc.lineAt(from).from + text.search(/\[[ xX]\]/)
      view.dispatch({ changes: { from: at + 1, to: at + 2, insert: this.checked ? ' ' : 'x' }, userEvent: 'input.toggle' })
    })
    return wrap
  }

  override ignoreEvent() { return true }
}

export class HrWidget extends WidgetType {
  override eq() { return true }
  toDOM() { return el('span', 'mde-lp-hr') }
  override ignoreEvent() { return false }
}

export class MathWidget extends WidgetType {
  readonly tex: string
  constructor(tex: string) {
    super()
    this.tex = tex
  }

  override eq(other: MathWidget) { return other.tex === this.tex }

  toDOM() {
    const dom = el('span', 'mde-lp-math')
    katex.render(this.tex, dom, { throwOnError: false })
    return dom
  }

  override ignoreEvent() { return false }
}

export class ImageWidget extends WidgetType {
  readonly src: string
  readonly alt: string
  constructor(src: string, alt: string) {
    super()
    this.src = src
    this.alt = alt
  }

  override eq(other: ImageWidget) { return other.src === this.src && other.alt === this.alt }

  toDOM(view: EditorView) {
    if (this.alt.trim().toLowerCase() === 'video') {
      const video = el('video', 'mde-lp-image')
      video.controls = true
      video.preload = 'metadata'
      video.src = this.src
      video.addEventListener('loadedmetadata', () => view.requestMeasure())
      return video
    }
    const img = el('img', 'mde-lp-image')
    img.src = this.src
    img.alt = this.alt
    img.addEventListener('load', () => view.requestMeasure())
    // Imagem quebrada mostra o texto alternativo, como no preview.
    img.addEventListener('error', () => {
      img.classList.add('is-broken')
      view.requestMeasure()
    })
    return img
  }

  override ignoreEvent(event: Event) { return this.alt.trim().toLowerCase() === 'video' && event.type !== 'keydown' }
}

/** Cabeçalho do bloco de código (linguagem e copiar), no lugar da linha ```` ```ts ````. */
export class CodeHeaderWidget extends WidgetType {
  readonly runtime: EditorRuntime
  readonly language: string
  constructor(runtime: EditorRuntime, language: string) {
    super()
    this.runtime = runtime
    this.language = language
  }

  override eq(other: CodeHeaderWidget) { return other.language === this.language }

  toDOM(view: EditorView) {
    const t = getMessages(this.runtime.state.language)
    const dom = el('span', 'mde-lp-code-head')
    const name = isPlainText(this.language) ? t.plainText : findCodeLanguage(this.language)?.label ?? this.language

    const picker = dom.appendChild(el('button', 'mde-lp-code-button mde-lp-code-lang', name))
    picker.type = 'button'
    picker.dataset.tip = t.codeLanguage
    picker.setAttribute('aria-label', `${t.codeLanguage}: ${name}`)
    picker.setAttribute('aria-haspopup', 'listbox')
    picker.addEventListener('mousedown', event => event.preventDefault())
    picker.addEventListener('click', () => {
      if (view.state.readOnly) return
      const { codeMenu } = this.runtime
      const open = codeMenu.anchor === picker
      codeMenu.from = view.posAtDOM(dom)
      codeMenu.language = this.language
      codeMenu.anchor = open ? null : picker
    })

    const copy = dom.appendChild(el('button', 'mde-lp-code-button', t.copy))
    copy.type = 'button'
    copy.addEventListener('mousedown', event => event.preventDefault())
    copy.addEventListener('click', async () => {
      try {
        await copyText(fencedCodeAt(view, view.posAtDOM(dom)))
        copy.textContent = t.copied
      } catch {
        copy.textContent = t.copyFailed
      }
      setTimeout(() => {
        copy.textContent = t.copy
      }, 1500)
    })
    return dom
  }

  override ignoreEvent(event: Event) { return !!(event.target as HTMLElement).closest?.('button') }
}

export class CalloutTitleWidget extends WidgetType {
  readonly title: string
  constructor(title: string) {
    super()
    this.title = title
  }

  override eq(other: CalloutTitleWidget) { return other.title === this.title }
  toDOM() { return el('span', 'mde-lp-callout-title', this.title) }
  override ignoreEvent() { return false }
}
