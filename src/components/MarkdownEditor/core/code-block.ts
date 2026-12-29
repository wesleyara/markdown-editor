import type { EditorView } from '@codemirror/view'

const OPEN = /^(.*?(?:`{3,}|~{3,}))[ \t]*([^\s`]*)/

/** Código de um bloco cercado, a partir da posição da linha de abertura. */
export function fencedCodeAt(view: EditorView, pos: number): string {
  const { doc } = view.state
  const first = doc.lineAt(pos)
  const fence = /(`{3,}|~{3,})/.exec(first.text)?.[1]
  if (!fence) return ''
  const lines: string[] = []
  for (let n = first.number + 1; n <= doc.lines; n++) {
    const { text } = doc.line(n)
    const close = text.trim()
    if (close.length >= fence.length && close === fence[0]!.repeat(close.length)) break
    lines.push(text)
  }
  return lines.join('\n')
}

/** Troca a linguagem na linha de abertura, preservando o que vier depois dela (` ```ts title="x" `). */
export function setCodeLanguage(view: EditorView, pos: number, language: string): boolean {
  const line = view.state.doc.lineAt(Math.min(pos, view.state.doc.length))
  const match = OPEN.exec(line.text)
  if (!match || view.state.readOnly) return false
  const from = line.from + match[1]!.length
  view.dispatch({ changes: { from, insert: language, to: line.from + match[0].length }, userEvent: 'input.language' })
  return true
}
