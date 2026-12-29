export interface OutlineItem { level: number, text: string, line: number }

const FENCE = /^\s*(```|~~~)/

/** Linhas do documento fora do frontmatter e dos blocos de código, com o número original (base 1). */
function* proseLines(markdown: string) {
  const lines = markdown.split('\n')
  let start = 0
  if (lines[0]?.trimEnd() === '---') {
    const end = lines.findIndex((l, i) => i > 0 && l.trimEnd() === '---')
    if (end > 0) start = end + 1
  }
  let fence: null | string = null
  for (let i = start; i < lines.length; i++) {
    const text = lines[i]!
    const mark = FENCE.exec(text)?.[1]
    if (mark) {
      fence = fence === null ? mark : fence === mark ? null : fence
      continue
    }
    if (fence === null) yield { line: i + 1, text }
  }
}

const plain = (s: string) => s
  .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
  .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
  .replace(/<[^>]+>/g, '')
  .replace(/[*_~`]+/g, '')
  .trim()

/** Títulos do documento, na ordem. */
export function documentOutline(markdown: string): OutlineItem[] {
  const items: OutlineItem[] = []
  for (const { line, text } of proseLines(markdown)) {
    const match = /^ {0,3}(#{1,6})\s+(.*?)(?:\s+#+)?\s*$/.exec(text)
    if (match?.[2]) items.push({ level: match[1]!.length, line, text: plain(match[2]) })
  }
  return items
}

export function documentStats(markdown: string): { characters: number, minutes: number, words: number } {
  let words = 0
  for (const { text } of proseLines(markdown)) words += text.match(/[\p{L}\p{N}]+(?:['’.,-][\p{L}\p{N}]+)*/gu)?.length ?? 0
  return { characters: [...markdown].length, minutes: words ? Math.max(1, Math.round(words / 220)) : 0, words }
}
