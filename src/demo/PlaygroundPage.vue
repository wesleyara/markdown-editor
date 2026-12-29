<script setup lang="ts">
import { Minus, Plus } from '@lucide/vue'
import { computed, reactive, ref, watch } from 'vue'

import type { MarkdownEditorPreviewTheme, MarkdownEditorSaveContext } from '../components/MarkdownEditor'

import {
  allPlugins, MARKDOWN_EDITOR_PREVIEW_THEMES, MARKDOWN_EDITOR_THEMES, MarkdownEditor, MarkdownView, referencesPlugin
} from '../components/MarkdownEditor'
import { localizedSamples } from '../docs/sample'
import { tasksPlugin } from '../docs/tasks-plugin'
import DemoCheckbox from './DemoCheckbox.vue'
import DemoSelect from './DemoSelect.vue'
import DemoSwitch from './DemoSwitch.vue'
import { translate, type DemoLocale } from './locale'

const props = defineProps<{ theme: 'dark' | 'light', locale: DemoLocale }>()
const t = (pt: string, en: string) => translate(props.locale, pt, en)
const previewTheme = defineModel<MarkdownEditorPreviewTheme>('previewTheme', { required: true })

// ---------- aparência ----------
const THEME_LABELS: Record<string, string> = { claude: 'Claude', editorial: 'Editorial', vscode: 'VS Code' }
const own = new Set<string>(MARKDOWN_EDITOR_THEMES)
const themeGroups = computed(() => [
  { label: t('Editor inteiro', 'Entire editor'), options: MARKDOWN_EDITOR_THEMES.map(value => ({ value, label: THEME_LABELS[value]! })) },
  {
    label: t('Só o preview (md-editor)', 'Preview only (md-editor)'),
    options: MARKDOWN_EDITOR_PREVIEW_THEMES.filter(value => !own.has(value)).map(value => ({ value, label: value }))
  }
])
const ACCENTS = [
  { value: '', label: 'Cor do tema' },
  { value: '#7c3aed', label: 'Violeta' },
  { value: '#2563eb', label: 'Azul' },
  { value: '#db2777', label: 'Rosa' },
  { value: '#d97706', label: 'Âmbar' }
]
const accent = ref('')
const settings = reactive({ fontSize: 14, lineNumbers: true, previewWhileEditing: true, tabSize: 2, wordWrap: true })
const FONT_SIZE = { max: 22, min: 11 }

// ---------- documentos e salvamento (simula um backend) ----------
const documents = computed(() => localizedSamples(props.locale))
const documentId = ref(documents.value[0]!.id)
const edited = reactive<Partial<Record<string, string>>>({})
const stored = reactive<Partial<Record<string, string>>>({})
const content = computed({
  get: () => {
    const id = documentId.value
    return edited[id] ?? stored[id] ?? documents.value.find(document => document.id === id)!.content
  },
  set: (value: string) => {
    if (value !== content.value) edited[documentId.value] = value
  }
})

const editorRevision = ref(0)
watch(() => props.locale, () => {
  // Recria o editor intacto para atualizar também as prévias internas, como a capa.
  if (edited[documentId.value] === undefined) editorRevision.value++
})

const autosave = ref(true)
const failing = ref(false)
const log = ref<{ failed: boolean, text: string, time: string }[]>([])
const REASONS = { autosave: 'autosave', manual: 'manual', switch: 'troca de documento' }

async function save(value: string, { documentId: id, reason }: MarkdownEditorSaveContext) {
  await new Promise(resolve => setTimeout(resolve, 500))
  const failed = failing.value
  const entry = { failed, text: `${id} · ${REASONS[reason]}`, time: new Date().toLocaleTimeString(props.locale) }
  log.value = [entry, ...log.value].slice(0, 5)
  if (failed) throw new Error('Falha simulada')
  stored[id!] = value
}

// ---------- plugins ----------
const available = [
  ...allPlugins(),
  referencesPlugin({ href: id => `#card-${id}` }),
  tasksPlugin({ owner: 'ana' })
]
const PLUGIN_LABELS: Record<string, string> = {
  'callouts': 'Callouts',
  'copy-markdown': 'Copiar markdown',
  'date-time': 'Data e hora',
  'emoji': 'Emoji',
  'export-pdf': 'Exportar PDF',
  'extra-blocks': 'Blocos extras',
  'hero': 'Capa',
  'references': 'Referências (#128)',
  'table-editor': 'Editor de tabela',
  'tasks': 'Tarefas (exemplo)',
  'templates': 'Modelos',
  'text-transform': 'Transformar texto'
}
const enabled = ref(available.filter(p => p.name !== 'tasks').map(p => p.name))
const plugins = computed(() => available.filter(p => enabled.value.includes(p.name)))
const inToolbar = ref(false)

function togglePlugin(name: string, on: boolean) {
  enabled.value = on ? [...enabled.value, name] : enabled.value.filter(n => n !== name)
}

// Upload de exemplo: converte para data URL. No seu projeto, envie ao backend e devolva as URLs.
function uploadImages(files: File[], callback: (urls: string[]) => void) {
  void Promise.all(files.map(file => new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result as string)
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(file)
  }))).then(callback)
}
</script>

<template>
  <div class="playground">
    <div class="playground-main">
      <nav
        class="segmented"
        :aria-label="t('Documentos', 'Documents')"
      >
        <button
          v-for="d in documents"
          :key="d.id"
          type="button"
          :aria-pressed="d.id === documentId"
          @click="documentId = d.id"
        >
          {{ d.name }}
        </button>
      </nav>

      <MarkdownEditor
        :key="editorRevision"
        v-model="content"
        height="calc(100vh - 212px)"
        :document-id="documentId"
        :theme="theme"
        :preview-theme="previewTheme"
        :accent="accent || undefined"
        :editor-settings="settings"
        :language="locale"
        :plugins="plugins"
        :plugins-placement="inToolbar ? 'toolbar' : 'menu'"
        :autosave="autosave"
        draft
        :on-save="save"
        :on-upload-img="uploadImages"
        :placeholder="t('Escreva ou digite / para inserir um bloco', 'Write or type / to insert a block')"
      />

      <details class="disclosure">
        <summary>{{ t('Markdown salvo no v-model', 'Markdown in v-model') }}</summary>
        <pre>{{ content }}</pre>
      </details>
      <details class="disclosure">
        <summary>{{ t('MarkdownView (somente leitura)', 'MarkdownView (read-only)') }}</summary>
        <MarkdownView
          :model-value="content"
          :theme="theme"
          :preview-theme="previewTheme"
          :accent="accent || undefined"
          :language="locale"
          :plugins="plugins"
        />
      </details>
    </div>

    <aside
      class="panel"
      :aria-label="t('Ajustes', 'Settings')"
    >
      <section>
        <h2>{{ t('Aparência', 'Appearance') }}</h2>
        <DemoSelect
          v-model="previewTheme"
          :label="t('Tema', 'Theme')"
          :groups="themeGroups"
        />
        <div class="field">
          <span class="field-label">{{ t('Destaque', 'Accent') }}</span>
          <div
            class="swatches"
            role="radiogroup"
            :aria-label="t('Cor de destaque', 'Accent color')"
          >
            <button
              v-for="color in ACCENTS"
              :key="color.value"
              type="button"
              role="radio"
              class="swatch"
              :class="{ 'swatch--theme': !color.value }"
              :style="{ '--swatch': color.value || undefined }"
              :title="color.label"
              :aria-label="color.label"
              :aria-checked="accent === color.value"
              @click="accent = color.value"
            />
          </div>
        </div>
        <div class="field">
          <span class="field-label">{{ t('Tamanho do texto', 'Text size') }}</span>
          <div class="stepper">
            <button
              type="button"
              :aria-label="t('Diminuir o texto', 'Decrease text size')"
              :disabled="settings.fontSize <= FONT_SIZE.min"
              @click="settings.fontSize--"
            >
              <Minus :size="13" />
            </button>
            <output>{{ settings.fontSize }}</output>
            <button
              type="button"
              :aria-label="t('Aumentar o texto', 'Increase text size')"
              :disabled="settings.fontSize >= FONT_SIZE.max"
              @click="settings.fontSize++"
            >
              <Plus :size="13" />
            </button>
          </div>
        </div>
      </section>

      <section>
        <h2>{{ t('Edição', 'Editing') }}</h2>
        <DemoSwitch
          v-model="settings.lineNumbers"
          :label="t('Números de linha', 'Line numbers')"
        />
        <DemoSwitch
          v-model="settings.wordWrap"
          :label="t('Quebra de linha', 'Word wrap')"
        />
        <DemoSwitch
          v-model="settings.previewWhileEditing"
          :label="t('Diagrama ao editar', 'Diagram while editing')"
          :hint="t('Mostra diagrama e fórmula embaixo do código', 'Shows the diagram or formula below its source')"
        />
      </section>

      <section>
        <h2>{{ t('Salvamento', 'Saving') }}</h2>
        <DemoSwitch
          v-model="autosave"
          label="Autosave"
        />
        <DemoSwitch
          v-model="failing"
          :label="t('Simular falha', 'Simulate a failure')"
          :hint="t('O servidor recusa e o editor tenta de novo', 'The server rejects the request and the editor retries')"
        />
        <ul
          v-if="log.length"
          class="log"
        >
          <li
            v-for="(entry, i) in log"
            :key="i"
            :class="{ 'is-failed': entry.failed }"
          >
            <time>{{ entry.time }}</time> {{ entry.text }}{{ entry.failed ? t(' · falhou', ' · failed') : '' }}
          </li>
        </ul>
        <p
          v-else
          class="log-empty"
        >
          {{ t('Edite o texto para ver os salvamentos aqui.', 'Edit the text to see save activity here.') }}
        </p>
      </section>

      <section>
        <h2>Plugins</h2>
        <DemoSwitch
          v-model="inToolbar"
          :label="t('Direto na toolbar', 'Show on toolbar')"
          :hint="t('Desligado, ficam no menu ⋯', 'When off, tools appear in the ⋯ menu')"
        />
        <div class="checks">
          <DemoCheckbox
            v-for="p in available"
            :key="p.name"
            :label="PLUGIN_LABELS[p.name] ?? p.name"
            :model-value="enabled.includes(p.name)"
            @update:model-value="togglePlugin(p.name, $event)"
          />
        </div>
      </section>
    </aside>
  </div>
</template>
