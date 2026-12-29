import type { LocalizedText } from '../models/markdown-toolbar.models'

export function localize(text: LocalizedText, language: string): string
export function localize(text: LocalizedText | undefined, language: string): string | undefined
export function localize(text: LocalizedText | undefined, language: string) {
  return typeof text === 'function' ? text(language) : text
}

/** Texto em português e inglês; qualquer outro idioma cai no inglês. */
export const bilingual = (pt: string, en: string): LocalizedText =>
  language => (language.toLowerCase().startsWith('pt') ? pt : en)
