import { shallowMount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

import { MarkdownEditor } from '../components/MarkdownEditor'
import PlaygroundPage from './PlaygroundPage.vue'

describe('home demo documents', () => {
  it('translates each untouched document and retains edits per tab', async () => {
    const page = shallowMount(PlaygroundPage, {
      props: { theme: 'light', locale: 'pt-BR', previewTheme: 'editorial' }
    })
    const editor = () => page.getComponent(MarkdownEditor)
    const tabs = () => page.findAll('.playground-main nav button')

    expect(editor().props('modelValue')).toContain('# Escreva')
    const originalEditor = editor().vm
    await page.setProps({ locale: 'en-US' })
    expect(editor().vm).not.toBe(originalEditor)
    expect(tabs()[0]!.text()).toBe('Editor guide')
    expect(editor().props('modelValue')).toContain('# Write')

    editor().vm.$emit('update:modelValue', '')
    await tabs()[1]!.trigger('click')
    expect(editor().props('modelValue')).toContain('# Planning meeting')
    await page.setProps({ locale: 'pt-BR' })
    expect(editor().props('modelValue')).toContain('# Reunião de planejamento')

    await tabs()[0]!.trigger('click')
    expect(editor().props('modelValue')).toBe('')
    expect(editor().props('language')).toBe('pt-BR')
    const editedEditor = editor().vm
    await page.setProps({ locale: 'en-US' })
    expect(editor().vm).toBe(editedEditor)
    expect(editor().props('modelValue')).toBe('')
    page.unmount()
  })
})
