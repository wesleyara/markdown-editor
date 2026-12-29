import { EditorSelection, EditorState, type TransactionSpec } from '@codemirror/state'
import { EditorView } from '@codemirror/view'
import hljs from 'highlight.js'
import MarkdownItImport from 'markdown-it'
import { afterEach, describe, expect, it, vi } from 'vitest'

import type { ToolbarContext } from '../models/markdown-toolbar.models'

import { blockAt, deleteBlockSpec, dropTargets, duplicateBlockSpec, moveBlockSpec, topBlocks } from '../core/blocks'
import { builtinCommands, commandBindings, commandKeys, formatKey } from '../core/commands'
import { baseExtensions } from '../core/extensions'
import { insertBlockSpec, insertSpec, setBlockSpec } from '../core/formatting'
import { markdownSupport } from '../core/language'
import { fencedCodeAt, setCodeLanguage } from '../core/code-block'
import { livePreview } from '../core/live-preview'
import { createRuntime, removeRuntime } from '../core/runtime'
import { referencesPlugin } from '../plugins/references'
import { CODE_LANGUAGES, findCodeLanguage } from '../utils/code-languages'
import { isolateDiagram } from '../utils/unique-diagram-ids'
import { matchScore } from '../utils/actions'
import { documentOutline, documentStats } from '../utils/document-stats'
import { getMessages } from '../utils/i18n'
import * as md from '../utils/markdown-toolbar'
import { formatTable, parseTable } from '../utils/table'

vi.mock('md-editor-v3', () => ({ MdPreview: { name: 'MdPreview', props: ['modelValue'], template: '<div />' } }))

/** `¦` marca um cursor; `«…»` uma seleção. */
function state(text: string) {
  const ranges = []
  let doc = ''
  let open = -1
  for (const char of text) {
    if (char === '¦') ranges.push(EditorSelection.cursor(doc.length))
    else if (char === '«') open = doc.length
    else if (char === '»') ranges.push(EditorSelection.range(open, doc.length))
    else doc += char
  }
  return EditorState.create({
    doc,
    selection: ranges.length ? EditorSelection.create(ranges) : undefined,
    extensions: [EditorState.allowMultipleSelections.of(true), markdownSupport()]
  })
}
const apply = (s: EditorState, spec: null | TransactionSpec) => (spec ? s.update(spec).state : s)
const text = (s: EditorState, spec: null | TransactionSpec) => apply(s, spec).doc.toString()

describe('formatação', () => {
  it('envolve cada seleção e desfaz ao repetir', () => {
    const start = state('«um» e «dois»')
    const bold = apply(start, insertSpec(start, md.bold))
    expect(bold.doc.toString()).toBe('**um** e **dois**')
    expect(text(bold, insertSpec(bold, md.bold))).toBe('um e dois')
  })

  it('não confunde itálico com negrito', () => {
    const s = state('**«a»**')
    expect(text(s, insertSpec(s, md.italic))).toBe('***a***')
  })

  it('troca o tipo das linhas selecionadas e volta a texto', () => {
    const s = state('«- a\n- b»')
    const ordered = apply(s, setBlockSpec(s, 'orderedList'))
    expect(ordered.doc.toString()).toBe('1. a\n2. b')
    expect(text(ordered, setBlockSpec(ordered, 'orderedList'))).toBe('a\nb')
  })

  it('separa o bloco inserido do texto em volta e continua num parágrafo novo', () => {
    const s = state('antes¦\ndepois')
    const next = apply(s, insertBlockSpec(s, '| a |\n| --- |'))
    expect(next.doc.toString()).toBe('antes\n\n| a |\n| --- |\n\n\n\ndepois')
    expect(next.doc.lineAt(next.selection.main.head).number).toBe(6)
  })

  it('deixa o miolo do bloco selecionado', () => {
    const s = state('¦')
    const next = apply(s, insertBlockSpec(s, '$$\n', 'x', '\n$$'))
    expect(next.sliceDoc(next.selection.main.from, next.selection.main.to)).toBe('x')
  })
})

describe('blocos', () => {
  const doc = '# T\n\n- a\n- b\n\n:::warn X\ntexto\n\n- item\n:::\n\nfim'

  it('agrupa callouts e ignora o que há dentro deles', () => {
    expect(topBlocks(state(doc)).map(b => b.kind)).toEqual(['ATXHeading1', 'BulletList', 'Callout', 'Paragraph'])
  })

  it('acha o item de lista sob o cursor', () => {
    const s = state(doc)
    const item = blockAt(s, doc.indexOf('- b'))!
    expect([item.kind, s.sliceDoc(item.from, item.to)]).toEqual(['ListItem', '- b'])
  })

  it('move itens e blocos inteiros', () => {
    const s = state(doc)
    expect(text(s, moveBlockSpec(s, blockAt(s, doc.indexOf('- b'))!, doc.indexOf('- a')))).toContain('- b\n- a\n\n:::')
    const callout = blockAt(s, doc.indexOf('texto'))!
    expect(text(s, moveBlockSpec(s, callout, 0))).toMatch(/^:::warn X\ntexto\n\n- item\n:::\n\n# T\n\n- a\n- b\n\nfim$/)
    expect(text(s, moveBlockSpec(s, callout, doc.length))).toMatch(/fim\n\n:::warn X[\s\S]*:::$/)
    expect(moveBlockSpec(s, callout, callout.from)).toBeNull()
  })

  it('duplica e exclui sem deixar linhas sobrando', () => {
    const s = state(doc)
    const list = blockAt(s, doc.indexOf('- a'))!
    expect(text(s, duplicateBlockSpec(s, list))).toContain('- a\n- a\n- b')
    expect(text(s, deleteBlockSpec(s, blockAt(s, doc.indexOf('texto'))!))).toBe('# T\n\n- a\n- b\n\nfim')
    expect(dropTargets(s)).toContain(doc.indexOf('- b'))
  })
})

describe('editor vivo', () => {
  // O jsdom não mede texto; com o editor focado o CodeMirror pergunta onde está o cursor.
  Range.prototype.getClientRects = () => [] as unknown as DOMRectList
  let view: EditorView | undefined
  afterEach(() => { view?.destroy(); removeRuntime('t') })

  function editor(doc: string, mode: 'live' | 'notion' = 'live') {
    const runtime = createRuntime('t')
    runtime.initial.live = livePreview(mode, runtime)
    const messages = getMessages('pt-BR')
    const ctx = { getView: () => view } as unknown as ToolbarContext
    const noop = () => {}
    const commands = builtinCommands(messages, { openPalette: noop, openShortcuts: noop, toggleOutline: noop, togglePreview: noop, toggleSource: noop }, true)
    view = new EditorView({
      parent: document.body,
      state: EditorState.create({ doc, extensions: baseExtensions(runtime).map(e => e.extension) })
    })
    const run = (id: string) => commands.find(c => c.id === id)!.run(ctx)
    const type = (value: string) => view!.dispatch({ ...view!.state.replaceSelection(value), userEvent: 'input.type' })
    return { runtime, view, run, type, commands, ctx }
  }

  it('Ctrl+D marca a próxima igual e, sem outra, não deixa a tecla passar adiante', () => {
    const { commands, ctx, run, view } = editor('foo foo\nbar')
    run('edit.selectNext')
    run('edit.selectNext')
    expect(view.state.selection.ranges).toHaveLength(2)
    const binding = commandBindings(commands, ctx, {}).find(b => b.key === 'Mod-d')!
    expect(binding.run!(view)).toBe(true)
    expect(view.state.doc.toString()).toBe('foo foo\nbar')
  })

  it('abre o menu `/` ao digitar, tecla a tecla ou de uma vez, e só em posição válida', () => {
    const { runtime, type, view } = editor('- a\n')
    view.dispatch({ selection: { anchor: 4 } })
    type('/')
    expect(runtime.slash).toMatchObject({ open: true, query: '' })
    type('tab')
    expect(runtime.slash).toMatchObject({ open: true, query: 'tab', from: 4 })
    view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: '' } })
    expect(runtime.slash.open).toBe(false)
    type('/tab')
    expect(runtime.slash).toMatchObject({ open: true, query: 'tab' })
    view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: '' } })
    type('https:/')
    expect(runtime.slash.open).toBe(false)
  })

  it('esconde as marcas e nunca altera o markdown', () => {
    const source = '# Título\n\n**negrito** e `código`\n\n- [ ] tarefa\n'
    const { view } = editor(source)
    expect(view.contentDOM.textContent).toContain('negrito e código')
    expect(view.contentDOM.textContent).not.toContain('**')
    expect(view.state.doc.toString()).toBe(source)
  })

  it('revela só o trecho com o cursor e não muda nada enquanto se seleciona com o mouse', async () => {
    const { view } = editor('# Título\n\n**um** e **dois**\n')
    const text = () => view.contentDOM.textContent
    view.focus()
    await new Promise(resolve => setTimeout(resolve))
    view.dispatch({ selection: { anchor: 13 } })
    expect(text()).toContain('**um** e dois')

    // Arrastar do fim do parágrafo até o título.
    view.contentDOM.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, button: 0 }))
    for (const head of [22, 13, 4, 0, 4]) {
      view.dispatch({ selection: { anchor: 25, head }, userEvent: 'select.pointer' })
      expect(text()).toContain('Título**um** e dois')
      expect(text()).not.toContain('#')
    }
    window.dispatchEvent(new MouseEvent('mouseup'))
    await new Promise(resolve => setTimeout(resolve, 300))
    expect(text()).not.toContain('#')

    // Um clique revela, mas só depois de soltar.
    view.contentDOM.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, button: 0 }))
    view.dispatch({ selection: { anchor: 4 }, userEvent: 'select.pointer' })
    expect(text()).not.toContain('#')
    window.dispatchEvent(new MouseEvent('mouseup'))
    await new Promise(resolve => setTimeout(resolve, 300))
    expect(text()).toContain('# Título')
    expect(text()).toContain('um e dois')
  })

  it('mantém o cabeçalho ao editar o código e troca a linguagem sem mexer no resto', async () => {
    const { runtime, view } = editor('a\n\n```ts title="x"\nlet a\n```\n')
    view.focus()
    await new Promise(resolve => setTimeout(resolve))
    view.dispatch({ selection: { anchor: 23 } })
    const picker = view.contentDOM.querySelector<HTMLButtonElement>('.mde-lp-code-lang')!
    expect(picker.textContent).toBe('TypeScript')
    expect(view.contentDOM.textContent).not.toContain('```')
    picker.click()
    expect(runtime.codeMenu).toMatchObject({ anchor: picker, from: 3, language: 'ts' })
    expect(fencedCodeAt(view, 3)).toBe('let a')
    setCodeLanguage(view, 3, 'python')
    expect(view.state.doc.toString()).toBe('a\n\n```python title="x"\nlet a\n```\n')
    setCodeLanguage(view, 0, 'css')
    expect(view.state.doc.toString()).not.toContain('css')
  })

  it('mostra o diagrama durante a edição, a menos que se desligue', async () => {
    for (const previewWhileEditing of [false, true]) {
      const { runtime, view } = editor('a\n\n```mermaid\nflowchart LR\n```\n')
      runtime.state.settings = { ...runtime.state.settings, previewWhileEditing }
      view.focus()
      await new Promise(resolve => setTimeout(resolve))
      view.dispatch({ selection: { anchor: 16 } })
      expect(view.contentDOM.querySelectorAll('.mde-block--companion')).toHaveLength(previewWhileEditing ? 1 : 0)
      view.destroy()
    }
  })

  it('mantém a capa renderizada até clicarem nela', async () => {
    for (const mode of ['live', 'notion'] as const) {
      const doc = '---\ntitle: Guia\n---\n\ntexto\n'
      const { type, view } = editor(doc, mode)
      const cover = () => view.contentDOM.querySelector('.mde-block--frontmatter')
      view.focus()
      await new Promise(resolve => setTimeout(resolve))
      expect(cover()).not.toBeNull()
      expect(view.state.selection.main.head).toBe(20)
      view.dispatch({ selection: { anchor: 0 } })
      expect(cover()).not.toBeNull()
      type('a')
      expect(view.state.doc.toString()).toBe(doc.replace('---\n\n', '---\na\n'))

      cover()!.querySelector('button')!.click()
      expect(cover()).toBeNull()
      expect(view.state.selection.main.head).toBe(4)
      type('b')
      expect(cover()).toBeNull()
      view.dispatch({ selection: { anchor: view.state.doc.length } })
      expect(cover()).not.toBeNull()
      // uma busca pode selecionar texto sem abrir a capa
      view.dispatch({ selection: { anchor: 5, head: 8 } })
      expect(cover()).not.toBeNull()
      view.destroy()
    }
  })

  it('só oferece linguagens que o preview sabe colorir', () => {
    const missing = CODE_LANGUAGES.filter(l => !['mermaid', 'vue'].includes(l.value) && !hljs.getLanguage(l.value))
    expect(missing).toEqual([])
    expect(findCodeLanguage('yml')?.label).toBe('YAML')
  })

  it('dá ids próprios a cada cópia de um diagrama', () => {
    document.body.innerHTML = '<svg id="m1"><style>#m1 rect{}</style><g id="m1-a" filter="url(#m1-s)"></g></svg>'
    const svg = document.querySelector('svg')!
    isolateDiagram(svg)
    expect(svg.id).not.toBe('m1')
    expect(svg.querySelector('g')!.getAttribute('filter')).toBe(`url(#${svg.id}-s)`)
    expect(svg.querySelector('style')!.textContent).toBe(`#${svg.id} rect{}`)
    document.body.innerHTML = ''
  })

  it('marca a tarefa pelo checkbox', () => {
    const { view } = editor('- [ ] tarefa\n')
    const box = view.contentDOM.querySelector<HTMLInputElement>('input[type="checkbox"]')!
    box.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }))
    box.click()
    expect(view.state.doc.toString()).toBe('- [x] tarefa\n')
  })
})

describe('atalhos', () => {
  const command = { id: 'x', title: 'X', keys: 'Mod-Shift-p', run: vi.fn() }
  it('podem ser trocados ou desligados', () => {
    expect(commandKeys(command, {})).toEqual(['Mod-Shift-p'])
    expect(commandKeys(command, { x: 'Mod-j' })).toEqual(['Mod-j'])
    expect(commandKeys(command, { x: false })).toEqual([])
  })
  it('são exibidos conforme o sistema', () => {
    expect(formatKey('Mod-Shift-p', false)).toBe('Ctrl+Shift+P')
  })
})

describe('tabela, estrutura e busca', () => {
  it('lê e grava tabela sem perder barras escapadas', () => {
    const table = parseTable('| a \\| b | c |\n|:-:|---|\n| 1 |')!
    expect(table).toEqual({ aligns: [':---:', '---'], headers: ['a | b', 'c'], rows: [['1', '']] })
    expect(parseTable(formatTable(table))).toMatchObject({ headers: table.headers, rows: table.rows })
    expect(parseTable('texto')).toBeNull()
  })

  it('ignora frontmatter e código no sumário e na contagem', () => {
    const doc = '---\ntitle: x\n---\n# Um **dois**\n```\n# não\n```\n## Três'
    expect(documentOutline(doc)).toEqual([{ level: 1, line: 4, text: 'Um dois' }, { level: 2, line: 8, text: 'Três' }])
    expect(documentStats(doc).words).toBe(3)
  })

  it('busca sem acento e ordena pelo começo do rótulo', () => {
    expect(matchScore('titu', 'Título 1')).toBe(0)
    expect(matchScore('alerta', 'Info', 'callout alerta')).toBe(3)
    expect(matchScore('zzz', 'Info')).toBeNull()
  })
})

describe('referencesPlugin', () => {
  it('liga #123 ao destino do app, menos em código e links', () => {
    const it = new MarkdownItImport()
    referencesPlugin({ href: id => `/cards/${id}` }).markdownIt!(it)
    const html = it.renderInline('ver #12, `#34` e [x #56](/y)')
    expect(html).toContain('<a href="/cards/12" class="mde-ref">#12</a>')
    expect(html).not.toContain('/cards/34')
    expect(html).not.toContain('/cards/56')
  })
})
