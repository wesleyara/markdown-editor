import type { InsertGenerator, ToolbarContext } from '../models/markdown-toolbar.models'

import { insertBlockSpec } from '../core/formatting'

/** Insere `before + (seleção ou placeholder) + after` e deixa o miolo selecionado. */
export function wrap(before: string, after: string, placeholder: string): InsertGenerator {
  return (selected) => {
    const text = selected || placeholder
    return {
      targetValue: `${before}${text}${after}`,
      select: true,
      deviationStart: before.length,
      deviationEnd: -after.length
    }
  }
}

/** Insere um texto fixo, sem seleção (cursor no fim). */
export function text(value: string): InsertGenerator {
  return () => ({ targetValue: value })
}

/** Garante que um bloco comece numa linha própria. */
export function block(value: string): string {
  return `\n${value}\n`
}

/** Insere um bloco em linha própria, com linhas em branco em volta quando preciso. `select` fica
 * selecionado; vazio, o cursor para ali. */
export function insertBlock(ctx: ToolbarContext, before: string, select = '', after = '') {
  const view = ctx.getView()
  if (!view) {
    ctx.insert(() => ({ targetValue: block(before + select + after), select: false }))
    return
  }
  view.dispatch(insertBlockSpec(view.state, before, select, after))
  view.focus()
}
