/** Realce de sintaxe por classes (`.mde-tok-*`), com as cores vindas dos tokens CSS do tema. Assim a
 * troca de tema não recria o editor e o código tem a mesma paleta na edição e no preview. */
import { HighlightStyle, syntaxHighlighting } from '@codemirror/language'
import { Prec } from '@codemirror/state'
import { tags as t } from '@lezer/highlight'

const style = HighlightStyle.define([
  { tag: [t.keyword, t.modifier, t.operatorKeyword, t.self, t.atom, t.bool, t.null], class: 'mde-tok-keyword' },
  { tag: [t.string, t.character, t.special(t.string)], class: 'mde-tok-string' },
  { tag: [t.number, t.propertyName, t.attributeName, t.labelName], class: 'mde-tok-number' },
  { tag: [t.function(t.variableName), t.function(t.propertyName), t.macroName], class: 'mde-tok-function' },
  { tag: [t.typeName, t.className, t.namespace, t.standard(t.name)], class: 'mde-tok-type' },
  { tag: [t.tagName, t.angleBracket], class: 'mde-tok-tag' },
  { tag: [t.regexp, t.escape], class: 'mde-tok-regexp' },
  { tag: [t.comment, t.docComment], class: 'mde-tok-comment' },
  { tag: [t.meta, t.annotation, t.contentSeparator], class: 'mde-tok-meta' },
  { tag: t.processingInstruction, class: 'mde-tok-mark' },
  { tag: t.heading, class: 'mde-tok-heading' },
  { tag: t.strong, class: 'mde-tok-strong' },
  { tag: t.emphasis, class: 'mde-tok-em' },
  { tag: t.strikethrough, class: 'mde-tok-strike' },
  { tag: t.monospace, class: 'mde-tok-mono' },
  { tag: [t.link, t.url], class: 'mde-tok-link' },
  { tag: t.quote, class: 'mde-tok-quote' },
  { tag: t.inserted, class: 'mde-tok-inserted' },
  { tag: t.deleted, class: 'mde-tok-deleted' }
])

export const themedHighlighting = Prec.highest(syntaxHighlighting(style))
