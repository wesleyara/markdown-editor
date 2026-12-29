import type { DecorationSet, EditorView, ViewUpdate } from '@codemirror/view'
import type MarkdownIt from 'markdown-it'

import { syntaxTree } from '@codemirror/language'
import { Decoration, MatchDecorator, ViewPlugin } from '@codemirror/view'

import { defineToolbarPlugin } from '../utils/toolbar'

export interface ReferencesOptions {
  /** Nome do plugin, para usar mais de um tipo de referência no mesmo editor. */
  name?: string
  /** Regex global com dois grupos: o que vem antes (mantido como texto) e o identificador. */
  pattern?: RegExp
  /** Link de uma referência. */
  href: (id: string) => string
  /** Texto exibido (padrão `#id`). */
  label?: (id: string) => string
  className?: string
}

const HASH_NUMBER = /(^|[^\w&#/])#(\d{1,7})\b/g

/**
 * Transforma referências do texto em links, no preview e durante a edição. O app decide o padrão e o
 * destino:
 *
 *     referencesPlugin({ href: id => `/cards/${id}` }) // #123
 *
 * Código, fórmulas e links existentes ficam como estão.
 */
export function referencesPlugin(options: ReferencesOptions) {
  const { className = 'mde-ref', href, label = id => `#${id}`, name = 'references' } = options
  const source = options.pattern ?? HASH_NUMBER
  const pattern = new RegExp(source.source, source.flags.includes('g') ? source.flags : `${source.flags}g`)

  const matcher = new MatchDecorator({
    regexp: pattern,
    decorate(add, from, to, match, view) {
      for (let node = syntaxTree(view.state).resolveInner(to, -1); node.parent; node = node.parent) {
        if (/Code|Math|Link|URL|HTML/.test(node.name)) return
      }
      const start = from + match[1]!.length
      add(start, to, Decoration.mark({ class: className, attributes: { 'data-href': href(match[2]!) } }))
    }
  })

  return defineToolbarPlugin({
    name,
    markdownIt: md => referencesMarkdownIt(md, { className, href, label, name, pattern }),
    extensions: [
      ViewPlugin.fromClass(
        class {
          deco: DecorationSet
          constructor(view: EditorView) { this.deco = matcher.createDeco(view) }
          update(update: ViewUpdate) { this.deco = matcher.updateDeco(update, this.deco) }
        },
        { decorations: plugin => plugin.deco }
      )
    ]
  })
}

function referencesMarkdownIt(md: MarkdownIt, options: Required<ReferencesOptions>) {
  md.core.ruler.after('inline', options.name, (state) => {
    for (const block of state.tokens) {
      if (block.type !== 'inline' || !block.children) continue

      let insideLink = 0
      block.children = block.children.flatMap((token) => {
        if (token.type === 'link_open') insideLink++
        if (token.type === 'link_close') insideLink--
        if (token.type !== 'text' || insideLink > 0) return [token]

        const text = (content: string) => {
          const t = new state.Token('text', '', 0)
          t.content = content
          return t
        }
        const out: typeof block.children = []
        let last = 0
        for (const match of token.content.matchAll(options.pattern)) {
          const start = match.index + match[1]!.length
          if (start > last) out!.push(text(token.content.slice(last, start)))
          const open = new state.Token('link_open', 'a', 1)
          open.attrSet('href', options.href(match[2]!))
          open.attrSet('class', options.className)
          out!.push(open, text(options.label(match[2]!)), new state.Token('link_close', 'a', -1))
          last = match.index + match[0].length
        }
        if (!last) return [token]
        if (last < token.content.length) out!.push(text(token.content.slice(last)))
        return out!
      })
    }
  })
}
