<script setup lang="ts">
import { Moon, Sun } from '@lucide/vue'
import { computed, ref, watch, watchEffect } from 'vue'

import type { MarkdownEditorPreviewTheme } from './components/MarkdownEditor'

import type { DemoLocale } from './demo/locale'

import { REPOSITORY_URL, translate } from './demo/locale'
import DocsPage from './demo/DocsPage.vue'
import PlaygroundPage from './demo/PlaygroundPage.vue'

const dark = ref(window.matchMedia('(prefers-color-scheme: dark)').matches)
const theme = computed(() => (dark.value ? 'dark' : 'light'))
watchEffect(() => document.documentElement.classList.toggle('dark', dark.value))

const locale = ref<DemoLocale>(localStorage.getItem('mde:demo-language') === 'en-US' ? 'en-US' : 'pt-BR')
const t = (pt: string, en: string) => translate(locale.value, pt, en)
watch(locale, (value) => {
  document.documentElement.lang = value
  localStorage.setItem('mde:demo-language', value)
}, { immediate: true })

const previewTheme = ref<MarkdownEditorPreviewTheme>('editorial')

// `#docs/<página>` abre a documentação; qualquer outro endereço, o editor.
const hash = ref(location.hash)
window.addEventListener('hashchange', () => { hash.value = location.hash })
const docsPage = computed(() => /^#docs(?:\/([\w-]+))?/.exec(hash.value))
</script>

<template>
  <header class="topbar">
    <h1>Markdown Editor</h1>
    <nav :aria-label="t('Páginas', 'Pages')">
      <a
        href="#"
        :aria-current="docsPage ? undefined : 'page'"
      >Editor</a>
      <a
        href="#docs/comecar"
        :aria-current="docsPage ? 'page' : undefined"
      >{{ t('Documentação', 'Documentation') }}</a>
    </nav>
    <div class="demo-language" role="group" :aria-label="t('Idioma da POC', 'Demo language')">
      <button type="button" lang="pt-BR" :aria-pressed="locale === 'pt-BR'" @click="locale = 'pt-BR'">PT</button>
      <button type="button" lang="en-US" :aria-pressed="locale === 'en-US'" @click="locale = 'en-US'">EN</button>
    </div>
    <button
      type="button"
      class="icon-button"
      :title="dark ? t('Usar tema claro', 'Use light theme') : t('Usar tema escuro', 'Use dark theme')"
      :aria-label="dark ? t('Usar tema claro', 'Use light theme') : t('Usar tema escuro', 'Use dark theme')"
      @click="dark = !dark"
    >
      <component
        :is="dark ? Sun : Moon"
        :size="16"
      />
    </button>
  </header>

  <main>
    <PlaygroundPage
      v-show="!docsPage"
      v-model:preview-theme="previewTheme"
      :locale="locale"
      :theme="theme"
    />
    <DocsPage
      v-if="docsPage"
      :page-id="docsPage[1] ?? 'comecar'"
      :locale="locale"
      :theme="theme"
      :preview-theme="previewTheme"
    />
  </main>
  <footer class="demo-footer">
    <span>{{ t('Feito com', 'Built with') }} <a href="https://vuejs.org/">Vue 3</a></span>
    <a :href="REPOSITORY_URL">GitHub</a>
    <a href="#docs/projeto">MIT · {{ t('Bibliotecas', 'Libraries') }}</a>
  </footer>
</template>
