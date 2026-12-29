import type { Component } from 'vue'

import { AlertTriangle, Info, Lightbulb, MessageSquareWarning, OctagonAlert } from '@lucide/vue'

import type { CalloutType } from '../models/markdown-editor-plugins.models'
import type { ToolbarMenuItem } from '../models/markdown-toolbar.models'

import { defineToolbarPlugin } from '../utils/toolbar'
import { calloutInfo } from './containers'
import { insertBlock } from './helpers'

const icons: Record<CalloutType, Component> = {
  info: Info,
  tip: Lightbulb,
  warn: AlertTriangle,
  danger: OctagonAlert
}

/**
 * Dropdown de blocos de destaque. Insere a sintaxe `:::tipo`, renderizada por
 * `plugins/containers.ts` (a sintaxe `!!! tipo` dos documentos antigos continua sendo lida):
 *
 *     :::warn Título
 *     conteúdo
 *     :::
 */
export function calloutsPlugin(options: { types?: CalloutType[] } = {}) {
  const types = options.types ?? ['info', 'warn', 'tip', 'danger']

  const items: ToolbarMenuItem[] = types.map(type => ({
    key: type,
    label: language => calloutInfo(type, language).title,
    icon: icons[type],
    keywords: ['callout', 'alerta', 'alert', 'aviso', 'destaque', type],
    onSelect: ctx => insertBlock(ctx, `:::${type} ${calloutInfo(type, ctx.getLanguage()).title}\n`, '', '\n:::')
  }))

  return defineToolbarPlugin({
    name: 'callouts',
    buttons: [{ key: 'menu', title: 'Callouts', icon: MessageSquareWarning, items }]
  })
}
