import { CaseLower, CaseSensitive, CaseUpper } from '@lucide/vue'

import type { InsertGenerator } from '../models/markdown-toolbar.models'

import { bilingual } from '../utils/localize'
import { defineToolbarPlugin } from '../utils/toolbar'

/** Transforma a seleção e mantém o resultado selecionado. Sem seleção, não faz nada. */
function transform(fn: (s: string) => string): InsertGenerator {
  return (selected) => {
    const result = fn(selected)
    return { targetValue: result, select: result.length > 0, deviationStart: 0, deviationEnd: 0 }
  }
}

const titleCase = (s: string) => s.toLowerCase().replace(/(^|\s)\p{L}/gu, c => c.toUpperCase())

/** Exemplo de dropdown que opera sobre o texto selecionado. */
export function textTransformPlugin() {
  return defineToolbarPlugin({
    name: 'text-transform',
    buttons: [
      {
        key: 'menu',
        title: bilingual('Maiúsculas/minúsculas', 'Letter case'),
        icon: CaseSensitive,
        items: [
          {
            key: 'upper',
            label: bilingual('MAIÚSCULAS', 'UPPERCASE'),
            icon: CaseUpper,
            onSelect: ({ insert }) => insert(transform(s => s.toUpperCase()))
          },
          {
            key: 'lower',
            label: bilingual('minúsculas', 'lowercase'),
            icon: CaseLower,
            onSelect: ({ insert }) => insert(transform(s => s.toLowerCase()))
          },
          {
            key: 'title',
            label: bilingual('Iniciais Maiúsculas', 'Title Case'),
            icon: CaseSensitive,
            onSelect: ({ insert }) => insert(transform(titleCase))
          }
        ]
      }
    ]
  })
}
