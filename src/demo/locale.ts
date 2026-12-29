export type DemoLocale = 'pt-BR' | 'en-US'

export const REPOSITORY_URL = 'https://github.com/wesleyara/markdown-editor'

export function translate(locale: DemoLocale, portuguese: string, english: string) {
  return locale === 'en-US' ? english : portuguese
}
