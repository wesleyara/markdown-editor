import type { ToolbarPlugin } from '../models/markdown-toolbar.models'
import type { ExportPdfOptions } from './export-pdf'
import type { HeroFields } from './hero'

import { calloutsPlugin } from './callouts'
import { copyMarkdownPlugin } from './copy-markdown'
import { dateTimePlugin } from './date-time'
import { emojiPlugin } from './emoji'
import { exportPdfPlugin } from './export-pdf'
import { extraBlocksPlugin } from './extra-blocks'
import { heroPlugin } from './hero'
import { tableEditorPlugin } from './table-editor'
import { templatesPlugin } from './templates'
import { textTransformPlugin } from './text-transform'

export interface AllPluginsOptions {
  copyMarkdown?: Parameters<typeof copyMarkdownPlugin>[0]
  exportPdf?: ExportPdfOptions
  hero?: { defaults?: () => Partial<HeroFields> }
  templates?: Parameters<typeof templatesPlugin>[0]
  /** Nomes de plugins a deixar de fora, ex.: `['templates']`. */
  exclude?: string[]
}

/** O conjunto completo de plugins prontos, na ordem recomendada. */
export function allPlugins(options: AllPluginsOptions = {}): ToolbarPlugin[] {
  return [
    heroPlugin(options.hero),
    calloutsPlugin(),
    tableEditorPlugin(),
    extraBlocksPlugin(),
    textTransformPlugin(),
    emojiPlugin(),
    dateTimePlugin(),
    templatesPlugin(options.templates),
    copyMarkdownPlugin(options.copyMarkdown),
    exportPdfPlugin(options.exportPdf)
  ].filter(plugin => !options.exclude?.includes(plugin.name))
}
