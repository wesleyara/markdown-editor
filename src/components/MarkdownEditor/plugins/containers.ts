import type MarkdownIt from 'markdown-it'

const isPt = (language: string) => language.toLowerCase().startsWith('pt')

const TYPES: Record<string, { cls: string, pt: string, en: string }> = {
  info: { cls: 'info', pt: 'Info', en: 'Info' },
  note: { cls: 'info', pt: 'Nota', en: 'Note' },
  warn: { cls: 'warn', pt: 'Atenção', en: 'Warning' },
  warning: { cls: 'warn', pt: 'Atenção', en: 'Warning' },
  caution: { cls: 'warn', pt: 'Cuidado', en: 'Caution' },
  tip: { cls: 'tip', pt: 'Dica', en: 'Tip' },
  danger: { cls: 'danger', pt: 'Perigo', en: 'Danger' },
  error: { cls: 'danger', pt: 'Erro', en: 'Error' }
}

/** Classe e título padrão de um tipo de callout; tipos desconhecidos (só no `!!!`) viram "info". */
export function calloutInfo(type: string, language: string): { cls: string, title: string } {
  const known = TYPES[type.toLowerCase()]
  if (!known) return { cls: 'info', title: type }
  return { cls: known.cls, title: isPt(language) ? known.pt : known.en }
}

/**
 * Blocos de destaque no estilo VitePress:
 *
 *     :::info Título opcional
 *     conteúdo em **markdown**
 *     :::
 *
 * Tipos: `info`, `note`, `warn`, `caution`, `tip`, `danger`, `error`. Reaproveita as classes `.md-editor-admonition-*` do
 * `!!!` nativo do md-editor, então o visual é o mesmo (ver markdown-editor.css).
 */
export function containersMarkdownIt(md: MarkdownIt, getLanguage: () => string = () => 'pt-BR') {
  // `!!! tip` sem título ganha o título padrão do tipo, como no `:::` e no modo de edição.
  md.core.ruler.after('block', 'admonition_default_title', (state) => {
    for (let i = state.tokens.length - 1; i >= 0; i--) {
      if (state.tokens[i]!.type !== 'admonition_open' || state.tokens[i + 1]?.type === 'admonition_title_open') continue
      const open = new state.Token('container_title_open', 'p', 1)
      open.attrSet('class', 'md-editor-admonition-title')
      const inline = new state.Token('inline', '', 0)
      inline.content = calloutInfo(state.tokens[i]!.info, getLanguage()).title
      inline.children = []
      state.tokens.splice(i + 1, 0, open, inline, new state.Token('container_title_close', 'p', -1))
    }
  })

  md.block.ruler.before('fence', 'container', (state, startLine, endLine, silent) => {
    const start = state.bMarks[startLine]! + state.tShift[startLine]!
    const max = state.eMarks[startLine]!
    if (state.sCount[startLine]! - state.blkIndent >= 4) return false
    if (state.src.slice(start, start + 3) !== ':::') return false

    const header = /^:::\s*([a-z]+)\s*(.*?)\s*$/i.exec(state.src.slice(start, max))
    const type = header && header[1]!.toLowerCase() in TYPES && calloutInfo(header[1]!, getLanguage())
    if (!header || !type) return false
    if (silent) return true

    // procura o fechamento `:::` sozinho na linha
    let line = startLine + 1
    let closed = false
    for (; line < endLine; line++) {
      const from = state.bMarks[line]! + state.tShift[line]!
      if (state.src.slice(from, state.eMarks[line]!).trim() === ':::') {
        closed = true
        break
      }
    }

    const open = state.push('container_open', 'div', 1)
    open.block = true
    open.attrSet('class', `md-editor-admonition md-editor-admonition-${type.cls}`)
    open.map = [startLine, line]

    const title = state.push('container_title_open', 'p', 1)
    title.attrSet('class', 'md-editor-admonition-title')
    const inline = state.push('inline', '', 0)
    inline.content = header[2] || type.title
    inline.children = []
    state.push('container_title_close', 'p', -1)

    const oldParent = state.parentType
    const oldLineMax = state.lineMax
    // @ts-expect-error o markdown-it aceita tipos próprios de bloco aqui
    state.parentType = 'container'
    state.lineMax = line
    state.md.block.tokenize(state, startLine + 1, line)
    state.parentType = oldParent
    state.lineMax = oldLineMax

    state.push('container_close', 'div', -1)
    state.line = closed ? line + 1 : line
    return true
  })
}
