import type { Component } from 'vue'
import type { DemoLocale } from '../demo/locale'

import tasksPluginSource from './tasks-plugin.ts?raw'

const files = import.meta.glob<string>('./pages/**/*.md', { eager: true, import: 'default', query: '?raw' })
const components = import.meta.glob<Component>('./examples/*.vue', { eager: true, import: 'default' })
const sources = import.meta.glob<string>('./examples/*.vue', { eager: true, import: 'default', query: '?raw' })

/** Páginas da documentação, na ordem do menu. */
const pages = [
  ['comecar', 'Começar', 'Getting started'],
  ['modos-e-temas', 'Modos e temas', 'Modes and themes'],
  ['salvamento', 'Salvamento', 'Saving'],
  ['plugins', 'Plugins prontos', 'Built-in plugins'],
  ['receitas', 'Receitas', 'Recipes'],
  ['exemplos', 'Exemplos', 'Examples'],
  ['estender', 'Criar extensões', 'Extending the editor'],
  ['referencia', 'Referência', 'API reference'],
  ['projeto', 'Projeto e licença', 'Project and license']
] as const

export function docsPages(locale: DemoLocale) {
  return pages.map(([id, pt, en]) => {
    const english = locale === 'en-US'
    const file = files[english ? `./pages/en/${id}.md` : `./pages/${id}.md`]!
    return {
      id,
      title: english ? en : pt,
      content: file.replace('{{TASKS_PLUGIN}}', () => tasksPluginSource.trim())
    }
  })
}

/** Exemplos que rodam na página, pelo nome do arquivo em `examples/`. */
export const docsExamples: Record<string, { component: Component, source: string }> = Object.fromEntries(
  Object.entries(components).map(([path, component]) => [
    path.replace(/^.*\/|\.vue$/g, ''),
    { component, source: sources[path]! }
  ])
)

/** Separa o texto dos exemplos, marcados com `{{exemplo:Nome}}` numa linha própria. */
export function splitExamples(content: string): { example?: string, text: string }[] {
  return content.split(/^\{\{exemplo:(\w+)\}\}$/m)
    .map((part, i) => (i % 2 ? { example: part, text: '' } : { text: part.trim() }))
    .filter(part => part.example || part.text)
}
