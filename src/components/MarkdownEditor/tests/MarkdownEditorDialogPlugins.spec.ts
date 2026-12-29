import { afterEach, describe, expect, it, vi } from 'vitest'

import type { ToolbarButton, ToolbarContext } from '../models/markdown-toolbar.models'

import { exportPdfPlugin, tableEditorPlugin } from '../plugins'
import { renderPdfBody } from '../utils/pdf-document'

vi.mock('md-editor-v3', () => ({ MdPreview: { name: 'MdPreview', props: ['modelValue'], template: '<div class="preview">{{ modelValue }}</div>' } }))

const ctx = (insert = vi.fn(), value = '# Doc'): ToolbarContext => ({
  insert,
  getValue: () => value,
  setValue: vi.fn(),
  focus: vi.fn(),
  getTheme: () => 'light',
  getLanguage: () => 'pt-BR',
  getView: () => undefined,
  getMode: () => 'editor',
  setMode: vi.fn(),
  runCommand: vi.fn(),
  save: vi.fn()
}) as unknown as ToolbarContext
const flush = () => new Promise(resolve => setTimeout(resolve, 20))
const buttonWith = (text: string) => Array.from(document.body.querySelectorAll('button')).find(b => b.textContent?.includes(text))!

afterEach(() => { document.body.innerHTML = '' })

describe('tableEditorPlugin', () => {
  it('esconde o item nativo e insere a tabela montada', async () => {
    const plugin = tableEditorPlugin()
    expect(plugin.hideTools).toContain('table')
    const insert = vi.fn()
    plugin.insertMenuItems![0]!.onSelect(ctx(insert))
    await flush()
    const dialog = document.body.querySelector('.mde-dialog')!
    expect(dialog.textContent).toContain('Editor de tabela')
    const input = dialog.querySelector<HTMLInputElement>('.mde-cell')!
    input.value = 'Nome'
    input.dispatchEvent(new Event('input'))
    buttonWith('Inserir tabela').click()
    await flush()
    expect(insert.mock.calls[0]![0]('').targetValue).toContain('| Nome | Cabeçalho 2 | Cabeçalho 3 |')
    expect(document.body.querySelector('.mde-dialog')).toBeNull()
  })

  it('edita uma tabela existente mantendo o alinhamento', async () => {
    const replace = vi.fn()
    tableEditorPlugin().blockEditors!.Table!(ctx(), { source: '| A | B |\n| :-- | --: |\n| 1 | 2 |', replace })
    await flush()
    const cells = document.body.querySelectorAll<HTMLInputElement>('.mde-dialog .mde-cell')
    cells[2]!.value = 'x|y'
    cells[2]!.dispatchEvent(new Event('input'))
    buttonWith('Atualizar tabela').click()
    await flush()
    expect(replace).toHaveBeenCalledWith('| A    | B   |\n| :--- | --: |\n| x\\|y | 2   |')
  })
})

describe('exportPdfPlugin', () => {
  it('avisa quando não há o que exportar', () => {
    const alert = vi.spyOn(window, 'alert').mockImplementation(() => {})
    ;(exportPdfPlugin().buttons![0] as ToolbarButton).onClick(ctx(vi.fn(), '  '))
    expect(alert).toHaveBeenCalledWith('Nada para exportar: o documento está vazio.')
  })

  it.each([':::', '!!!'])('leva os callouts %s para o PDF', (mark) => {
    const { html } = renderPdfBody(`antes\n\n${mark}warn Título\n**corpo**\n${mark}\n\ndepois`)
    expect(html).toContain('<aside class="admonition admonition-warn"><p class="admonition-title">Título</p><p><strong>corpo</strong></p>')
    expect(html).toContain('<p>depois</p>')
  })
})
