import { shallowMount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

import { MarkdownEditor } from '../../components/MarkdownEditor'
import Basico from './Basico.vue'

describe('localized documentation example', () => {
  it('translates the initial content and preserves edits, including empty content', async () => {
    const wrapper = shallowMount(Basico, { props: { theme: 'light', locale: 'pt-BR' } })
    const editor = wrapper.getComponent(MarkdownEditor)

    expect(editor.props('modelValue')).toContain('# Olá')
    await wrapper.setProps({ locale: 'en-US' })
    expect(editor.props('modelValue')).toContain('# Hello')

    editor.vm.$emit('update:modelValue', 'Meu texto')
    await wrapper.setProps({ locale: 'pt-BR' })
    expect(editor.props('modelValue')).toBe('Meu texto')

    editor.vm.$emit('update:modelValue', '')
    await wrapper.setProps({ locale: 'en-US' })
    expect(editor.props('modelValue')).toBe('')
    expect(editor.props('language')).toBe('en-US')
    wrapper.unmount()
  })
})
