/** Conversão entre tabela markdown (GFM) e matriz de células, para o editor visual. */
export interface MarkdownTable { aligns: string[], headers: string[], rows: string[][] }

function splitRow(line: string): string[] {
  const text = line.trim().replace(/^\|/, '').replace(/(?<!\\)\|$/, '')
  return text.split(/(?<!\\)\|/).map(cell => cell.trim().replace(/\\\|/g, '|'))
}

export function parseTable(markdown: string): MarkdownTable | null {
  const lines = markdown.trim().split('\n').filter(l => l.trim())
  if (lines.length < 2 || !/^[\s|:-]+$/.test(lines[1]!)) return null
  const headers = splitRow(lines[0]!)
  const aligns = splitRow(lines[1]!).map(a => a.replace(/-+/, '---'))
  const fit = (cells: string[]) => headers.map((_, i) => cells[i] ?? '')
  return { aligns, headers, rows: lines.slice(2).map(l => fit(splitRow(l))) }
}

export function formatTable({ aligns, headers, rows }: MarkdownTable): string {
  const cell = (value: string) => value.replace(/\|/g, '\\|').replace(/\s*\n\s*/g, ' ').trim()
  const all = [headers.map(cell), ...rows.map(r => r.map(cell))]
  const widths = headers.map((_, i) => Math.max(3, ...all.map(r => r[i]?.length ?? 0)))
  const line = (cells: string[]) => `| ${cells.map((c, i) => c.padEnd(widths[i]!)).join(' | ')} |`
  const rule = widths.map((w, i) => {
    const align = aligns[i] ?? '---'
    const left = align.startsWith(':') ? ':' : ''
    const right = align.endsWith(':') ? ':' : ''
    return left + '-'.repeat(w - left.length - right.length) + right
  })
  return [line(all[0]!), line(rule), ...all.slice(1).map(line)].join('\n')
}
