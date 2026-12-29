import type { Component } from 'vue'

import type { ToolbarContext, ToolbarEntry, ToolbarPlugin } from '../models/markdown-toolbar.models'

import { localize } from './localize'
import { isToolbarMenu } from './toolbar'

/** Ação de plugin já resolvida no idioma, para o menu `/` e a paleta. */
export interface PluginAction { group: string, icon?: Component, key: string, keywords?: string, label: string, run: (ctx: ToolbarContext) => void }

function entryActions(entry: ToolbarEntry, prefix: string, fallback: string, language: string): PluginAction[] {
  const title = localize(entry.title, language)
  if (!isToolbarMenu(entry)) return [{ group: fallback, icon: entry.icon, key: prefix + entry.key, label: title, run: entry.onClick }]
  return entry.items.map(item => ({
    group: title, icon: item.icon ?? entry.icon, key: `${prefix}${entry.key}:${item.key}`, label: localize(item.label, language),
    keywords: item.keywords?.join(' '), run: item.onSelect
  }))
}

/** Tudo o que os plugins oferecem na toolbar e no menu Inserir, numa lista só. */
export function pluginActions(plugins: ToolbarPlugin[], labels: { insert: string, tools: string }, language: string): PluginAction[] {
  return plugins.flatMap((plugin) => {
    const prefix = `plugin:${plugin.name}:`
    return [
      ...(plugin.insertMenuItems ?? []).map(item => ({
        group: labels.insert, icon: item.icon, key: prefix + item.key, label: localize(item.label, language),
        keywords: item.keywords?.join(' '), run: item.onSelect
      })),
      ...(plugin.buttons ?? []).flatMap(entry => entryActions(entry, prefix, labels.tools, language))
    ]
  })
}

/** Sem acentos nem maiúsculas, para as buscas. */
export const normalize = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()

/** Todas as palavras buscadas aparecem no texto; menor = melhor (começo do rótulo vem antes). */
export function matchScore(query: string, label: string, extra = ''): null | number {
  const q = normalize(query.trim())
  if (!q) return 0
  const l = normalize(label)
  if (l.startsWith(q)) return 0
  if (l.includes(` ${q}`)) return 1
  if (l.includes(q)) return 2
  const all = `${l} ${normalize(extra)}`
  return q.split(/\s+/).every(word => all.includes(word)) ? 3 : null
}
