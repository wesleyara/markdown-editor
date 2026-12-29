<script setup lang="ts">
import { computed, nextTick, useTemplateRef, watch } from 'vue'

import type { MarkdownEditorPreviewTheme } from '../components/MarkdownEditor'

import { documentOutline, MarkdownView } from '../components/MarkdownEditor'
import { docsPages, splitExamples } from '../docs'
import DocsExample from './DocsExample.vue'
import { translate, type DemoLocale } from './locale'

const props = defineProps<{ pageId: string, locale: DemoLocale, theme: 'dark' | 'light', previewTheme: MarkdownEditorPreviewTheme }>()

const pages = computed(() => docsPages(props.locale))
const page = computed(() => pages.value.find(p => p.id === props.pageId) ?? pages.value[0]!)
const parts = computed(() => splitExamples(page.value.content))
const sections = computed(() => documentOutline(page.value.content).filter(h => h.level === 2))
const article = useTemplateRef('article')

watch(() => props.pageId, () => nextTick(() => window.scrollTo(0, 0)))

function goTo(index: number) {
  article.value?.querySelectorAll('.docs-text h2')[index]?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

// O md-editor abre links em outra aba; os que levam a outra página da documentação ficam nesta.
function followLink(event: MouseEvent) {
  const href = (event.target as HTMLElement).closest('a')?.getAttribute('href')
  if (!href?.startsWith('#docs/') || event.ctrlKey || event.metaKey) return
  event.preventDefault()
  location.hash = href
}
</script>

<template>
  <div class="docs">
    <nav
      class="docs-nav"
      :aria-label="translate(locale, 'Documentação', 'Documentation')"
    >
      <template
        v-for="p in pages"
        :key="p.id"
      >
        <a
          :href="`#docs/${p.id}`"
          :aria-current="p.id === page.id ? 'page' : undefined"
        >{{ p.title }}</a>
        <div
          v-if="p.id === page.id && sections.length > 1"
          class="docs-sections"
        >
          <button
            v-for="(section, i) in sections"
            :key="i"
            type="button"
            @click="goTo(i)"
          >
            {{ section.text }}
          </button>
        </div>
      </template>
    </nav>

    <article
      :key="page.id"
      ref="article"
      class="docs-article"
      @click.capture="followLink"
    >
      <h1>{{ page.title }}</h1>
      <template
        v-for="(part, i) in parts"
        :key="part.example ?? i"
      >
        <DocsExample
          v-if="part.example"
          :name="part.example"
          :theme="theme"
          :locale="locale"
          :preview-theme="previewTheme"
        />
        <MarkdownView
          v-else
          class="docs-text"
          :model-value="part.text"
          :theme="theme"
          :preview-theme="previewTheme"
          :language="locale"
        />
      </template>
    </article>
  </div>
</template>
