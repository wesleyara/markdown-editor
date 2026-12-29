/** Gramática do markdown usada na edição: GFM + fórmulas (`$x$`, `$$…$$`) + marcas de callout
 * (`:::info` / `!!! note`). O preview continua no markdown-it; aqui é só o que o editor precisa para
 * colorir e renderizar enquanto se digita. */
import type { BlockContext, Line, MarkdownConfig } from '@lezer/markdown'

import { markdown, markdownLanguage } from '@codemirror/lang-markdown'
import { languages } from '@codemirror/language-data'
import { tags } from '@lezer/highlight'

export const CALLOUT_OPEN = /^(:::|!!!)\s*([a-z]+)\s*(.*?)\s*$/i
export const CALLOUT_CLOSE = /^(:::|!!!)\s*$/

const isCalloutMark = (text: string) => CALLOUT_OPEN.test(text) || CALLOUT_CLOSE.test(text)
const rest = (line: Line) => line.text.slice(line.pos)

const DOLLAR = 36
const BACKSLASH = 92

const mathAndCallouts: MarkdownConfig = {
  defineNodes: [
    { name: 'CalloutMark', block: true, style: tags.meta },
    { name: 'BlockMath', block: true, style: tags.special(tags.string) },
    { name: 'InlineMath', style: tags.special(tags.string) }
  ],
  parseBlock: [
    {
      name: 'CalloutMark',
      before: 'FencedCode',
      parse(cx: BlockContext, line: Line) {
        if (!isCalloutMark(rest(line))) return false
        cx.addElement(cx.elt('CalloutMark', cx.lineStart + line.pos, cx.lineStart + line.text.length))
        cx.nextLine()
        return true
      },
      endLeaf: (_cx, line) => isCalloutMark(rest(line))
    },
    {
      name: 'BlockMath',
      before: 'FencedCode',
      parse(cx: BlockContext, line: Line) {
        const first = rest(line).trimEnd()
        if (!first.startsWith('$$')) return false
        const from = cx.lineStart + line.pos
        let to = cx.lineStart + line.text.length
        if (first.length > 4 && first.endsWith('$$')) {
          cx.nextLine()
        } else {
          while (cx.nextLine()) {
            to = cx.lineStart + line.text.length
            if (line.text.trimEnd().endsWith('$$')) {
              cx.nextLine()
              break
            }
          }
        }
        cx.addElement(cx.elt('BlockMath', from, to))
        return true
      },
      endLeaf: (_cx, line) => rest(line).startsWith('$$')
    }
  ],
  parseInline: [
    {
      name: 'InlineMath',
      before: 'Emphasis',
      parse(cx, next, pos) {
        // "R$ 10" e "R$10 e R$20" são dinheiro, não fórmula: exige conteúdo colado nos `$` e nenhum
        // dígito logo depois do fechamento.
        if (next !== DOLLAR || cx.char(pos + 1) === DOLLAR || /\s/.test(cx.slice(pos + 1, pos + 2))) return -1
        for (let i = pos + 1; i < cx.end; i++) {
          const ch = cx.char(i)
          if (ch === BACKSLASH) i++
          else if (ch === 10) return -1
          else if (ch === DOLLAR) {
            if (/\s/.test(cx.slice(i - 1, i)) || /\d/.test(cx.slice(i + 1, Math.min(i + 2, cx.end)))) return -1
            return cx.addElement(cx.elt('InlineMath', pos, i + 1))
          }
        }
        return -1
      }
    }
  ]
}

export const markdownSupport = () =>
  markdown({ base: markdownLanguage, codeLanguages: languages, extensions: [mathAndCallouts] })
