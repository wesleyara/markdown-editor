import { mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, reactive } from 'vue'

import type { MarkdownEditorAutosaveOptions } from '../models/markdown-editor.models'

import { useMarkdownDraft } from '../composables/useMarkdownDraft'
import { useMarkdownSave } from '../composables/useMarkdownSave'

function setup<T>(composable: () => T) {
  let result!: T
  const wrapper = mount(defineComponent({ setup() { result = composable(); return () => null } }))
  return { result, wrapper }
}

beforeEach(() => vi.useFakeTimers())
afterEach(() => { vi.useRealTimers(); localStorage.clear() })

describe('useMarkdownSave', () => {
  function saver(onSave: (value: string, ctx: unknown) => unknown, autosave: boolean | MarkdownEditorAutosaveOptions = false) {
    const props = reactive({ value: 'a', id: '1' })
    const { result, wrapper } = setup(() => useMarkdownSave({
      value: () => props.value, documentId: () => props.id, onSave: () => onSave, autosave: () => autosave
    }))
    const edit = (value: string) => { result.edited(value); props.value = value }
    return { edit, props, save: result, wrapper }
  }

  it('só salva quando há mudança e junta as edições do autosave', async () => {
    const onSave = vi.fn()
    const { edit, save } = saver(onSave, { delay: 500 })
    expect(await save.save()).toBe(false)
    edit('ab')
    await vi.advanceTimersByTimeAsync(300)
    edit('abc')
    await vi.advanceTimersByTimeAsync(500)
    expect(onSave.mock.calls).toEqual([['abc', { reason: 'autosave', documentId: '1' }]])
    expect(save.status.value).toBe('saved')
  })

  it('não salva em paralelo e envia o que mudou durante o salvamento', async () => {
    const pending: (() => void)[] = []
    const onSave = vi.fn(() => new Promise<void>(resolve => pending.push(resolve)))
    const { edit, save } = saver(onSave, { delay: 100 })
    edit('b')
    await vi.advanceTimersByTimeAsync(100)
    edit('c')
    await vi.advanceTimersByTimeAsync(1000)
    expect(onSave).toHaveBeenCalledTimes(1)
    pending.shift()!()
    await vi.advanceTimersByTimeAsync(100)
    expect(onSave).toHaveBeenLastCalledWith('c', expect.anything())
    pending.shift()!()
    await vi.advanceTimersByTimeAsync(0)
    expect(save.isDirty()).toBe(false)
  })

  it('tenta de novo depois de uma falha', async () => {
    const onSave = vi.fn().mockRejectedValueOnce(new Error('rede')).mockResolvedValue(undefined)
    const { edit, save } = saver(onSave, { delay: 100 })
    edit('b')
    await vi.advanceTimersByTimeAsync(100)
    expect(save.status.value).toBe('error')
    await vi.advanceTimersByTimeAsync(2000)
    expect(onSave).toHaveBeenCalledTimes(2)
    expect(save.status.value).toBe('saved')
  })

  it('ao trocar de documento, salva o pendente com o id antigo', async () => {
    const onSave = vi.fn()
    const { edit, props, save } = saver(onSave, true)
    edit('mudou')
    props.id = '2'
    props.value = 'outro'
    await vi.advanceTimersByTimeAsync(0)
    expect(onSave.mock.calls).toEqual([['mudou', { reason: 'switch', documentId: '1' }]])
    expect(save.isDirty()).toBe(false)
  })

  it('salva o pendente ao desmontar', async () => {
    const onSave = vi.fn()
    const { edit, wrapper } = saver(onSave, true)
    edit('b')
    wrapper.unmount()
    await vi.advanceTimersByTimeAsync(0)
    expect(onSave).toHaveBeenCalledOnce()
  })
})

describe('useMarkdownDraft', () => {
  const draft = (value: string, id = '1') =>
    setup(() => useMarkdownDraft({ enabled: () => true, documentId: () => id, value: () => value }))

  it('oferece o texto não salvo ao reabrir e some depois de salvo', async () => {
    draft('salvo').result.store('não salvo')
    await vi.advanceTimersByTimeAsync(500)

    const reopened = draft('salvo').result
    expect(reopened.found.value?.value).toBe('não salvo')
    expect(draft('salvo', '2').result.found.value).toBeNull()
    reopened.clear()
    expect(draft('salvo').result.found.value).toBeNull()
  })

  it('descarta rascunho igual ao documento ou corrompido', () => {
    localStorage.setItem('mde:draft:1', JSON.stringify({ value: 'igual', at: 1 }))
    expect(draft('igual').result.found.value).toBeNull()
    localStorage.setItem('mde:draft:1', '{')
    expect(draft('x').result.found.value).toBeNull()
  })
})
