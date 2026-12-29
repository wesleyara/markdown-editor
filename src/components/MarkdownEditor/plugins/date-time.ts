import { Calendar, CalendarClock, Clock } from '@lucide/vue'

import type { ToolbarContext } from '../models/markdown-toolbar.models'

import { bilingual } from '../utils/localize'
import { defineToolbarPlugin } from '../utils/toolbar'
import { text } from './helpers'

/** Exemplo de dropdown com itens que calculam o valor na hora do clique. */
export function dateTimePlugin(options: { locale?: string } = {}) {
  const localeOf = (ctx: ToolbarContext) => options.locale ?? ctx.getLanguage()

  return defineToolbarPlugin({
    name: 'date-time',
    buttons: [
      {
        key: 'menu',
        title: bilingual('Data e hora', 'Date and time'),
        icon: CalendarClock,
        items: [
          {
            key: 'date',
            label: bilingual('Data', 'Date'),
            icon: Calendar,
            onSelect: ctx => ctx.insert(text(new Date().toLocaleDateString(localeOf(ctx))))
          },
          {
            key: 'time',
            label: bilingual('Hora', 'Time'),
            icon: Clock,
            onSelect: ctx =>
              ctx.insert(
                text(new Date().toLocaleTimeString(localeOf(ctx), { hour: '2-digit', minute: '2-digit' }))
              )
          },
          {
            key: 'datetime',
            label: bilingual('Data e hora', 'Date and time'),
            icon: CalendarClock,
            onSelect: ctx => ctx.insert(text(new Date().toLocaleString(localeOf(ctx))))
          },
          {
            key: 'iso',
            label: 'ISO 8601',
            icon: CalendarClock,
            onSelect: ctx => ctx.insert(text(new Date().toISOString()))
          }
        ]
      }
    ]
  })
}
