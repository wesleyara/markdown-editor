<script setup lang="ts">
import type { ExposeParam } from 'md-editor-v3'
import type { Component } from 'vue'

import { closeSearchPanel } from '@codemirror/search'
import { EditorView, keymap } from '@codemirror/view'
import {
  Bold,
  Check,
  ChevronDown,
  CircleAlert,
  Code,
  CodeXml,
  Ellipsis,
  Eye,
  FileText,
  Heading,
  Heading1,
  Heading2,
  Heading3,
  Heading4,
  Heading5,
  Heading6,
  Image,
  Italic,
  Link,
  List,
  ListOrdered,
  ListTodo,
  ListTree,
  LoaderCircle,
  Maximize2,
  Minimize2,
  Minus,
  PenLine,
  Pilcrow,
  Plus,
  Quote,
  Save,
  Sigma,
  SquareCode,
  Strikethrough,
  Subscript,
  Superscript,
  Table,
  Underline,
  Video,
  Workflow
} from '@lucide/vue'
import { MdEditor, MdPreview } from 'md-editor-v3'
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, useId, useTemplateRef, watch } from 'vue'

import type { BlockType } from '../core/formatting'
import type { LiveMode } from '../core/runtime'
import type { MarkdownEditorDropdownItem } from '../models/markdown-editor-dropdown-menu.models'
import type {
  MarkdownEditorEmits,
  MarkdownEditorProps,
  MarkdownEditorToolbarEntry,
  MarkdownEditorViewMode
} from '../models/markdown-editor.models'
import type {
  BuiltinTool,
  EditorCommand,
  InsertGenerator,
  LocalizedText,
  ToolbarContext,
  ToolbarEntry,
  ToolbarGroup,
  ToolbarMenuItem,
  ToolbarPlugin,
  ToolbarPluginPlacement
} from '../models/markdown-toolbar.models'
import type { OutlineItem } from '../utils/document-stats'
import type { PaletteItem } from './MarkdownEditorPalette.vue'
import type { ResolvedSlashItem } from './MarkdownEditorSlashMenu.vue'

import { useEditorPreferences } from '../composables/useEditorPreferences'
import { useMarkdownDraft } from '../composables/useMarkdownDraft'
import { useMarkdownSave } from '../composables/useMarkdownSave'
import { builtinCommands, commandBindings, commandKeys, formatKey, matchesKey } from '../core/commands'
import { applyInsert, setBlockType } from '../core/formatting'
import { livePreview } from '../core/live-preview'
import { createRuntime, derivedId, getGlobalPlugins, removeRuntime } from '../core/runtime'
import { insertBlock } from '../plugins/helpers'
import { pluginActions } from '../utils/actions'
import { activeAppearance, appearanceAttrs, nativePreviewTheme } from '../utils/appearance'
import { documentOutline, documentStats } from '../utils/document-stats'
import { applyEditorSettings, DEFAULT_EDITOR_SETTINGS } from '../utils/editor-settings'
import { getMessages } from '../utils/i18n'
import { bilingual, localize } from '../utils/localize'
import * as md from '../utils/markdown-toolbar'
import { setupMarkdownEditor } from '../utils/setup'
import { isToolbarMenu } from '../utils/toolbar'
import { vUniqueDiagramIds } from '../utils/unique-diagram-ids'
import MarkdownEditorBlockHandle from './MarkdownEditorBlockHandle.vue'
import MarkdownEditorBubbleMenu from './MarkdownEditorBubbleMenu.vue'
import MarkdownEditorDropdownMenu from './MarkdownEditorDropdownMenu.vue'
import MarkdownEditorFullscreen from './MarkdownEditorFullscreen.vue'
import MarkdownEditorImageLightbox from './MarkdownEditorImageLightbox.vue'
import MarkdownEditorOutline from './MarkdownEditorOutline.vue'
import MarkdownEditorLanguageMenu from './MarkdownEditorLanguageMenu.vue'
import MarkdownEditorPalette from './MarkdownEditorPalette.vue'
import MarkdownEditorSlashMenu from './MarkdownEditorSlashMenu.vue'
import MarkdownEditorTooltip from './MarkdownEditorTooltip.vue'

defineOptions({ inheritAttrs: false })

setupMarkdownEditor()

const props = withDefaults(defineProps<MarkdownEditorProps>(), {
  height: '240px',
  onUploadImg: undefined,
  theme: 'light',
  previewTheme: 'editorial',
  accent: undefined,
  editorSettings: () => ({}),
  language: 'en-US',
  placeholder: '',
  imageLightbox: true,
  toolbarButtons: () => [],
  plugins: () => [],
  headingMenuItems: () => [],
  insertMenuItems: () => [],
  hideTools: () => [],
  prettier: false,
  pluginsPlacement: 'menu',
  echarts: false,
  mode: undefined,
  defaultMode: 'editor',
  modes: () => ['editor', 'notion', 'preview'],
  preferencesKey: 'default',
  statusBar: true,
  commands: () => [],
  shortcuts: () => ({}),
  documentId: undefined,
  onSave: undefined,
  autosave: false,
  draft: false
})

const emit = defineEmits<MarkdownEditorEmits>()

const editorRef = useTemplateRef<ExposeParam>('editorRef')
const root = useTemplateRef('root')
const surface = useTemplateRef('surface')
const lightbox = useTemplateRef('lightbox')
const t = computed(() => getMessages(props.language))
const plugins = computed(() => [...getGlobalPlugins(), ...props.plugins])
const text = (value: LocalizedText) => localize(value, props.language)

// ---------- modo ----------

const preferences = useEditorPreferences(() => props.preferencesKey)
const allowed = (mode: MarkdownEditorViewMode | undefined) => (mode && props.modes.includes(mode) ? mode : undefined)
const innerMode = ref<MarkdownEditorViewMode>(
  allowed(preferences.mode) ?? allowed(props.defaultMode) ?? props.modes[0] ?? 'editor'
)
const viewMode = computed(() => props.mode ?? innerMode.value)
/** Para onde voltar ao sair do preview. */
let lastEditingMode: MarkdownEditorViewMode = viewMode.value === 'preview' ? 'editor' : viewMode.value

function setMode(mode: MarkdownEditorViewMode) {
  if (mode === viewMode.value) return
  if (viewMode.value !== 'preview') lastEditingMode = viewMode.value
  innerMode.value = mode
  preferences.mode = mode
  emit('update:mode', mode)
  if (mode !== 'preview') void nextTick(() => getView()?.focus())
}

const liveMode = computed<LiveMode>(() => {
  const editing = viewMode.value === 'preview' ? lastEditingMode : viewMode.value
  if (editing === 'notion') return 'notion'
  return preferences.source ? 'source' : 'live'
})

function toggleSource() {
  if (viewMode.value === 'editor') preferences.source = !preferences.source
  else {
    preferences.source = true
    setMode('editor')
  }
}

const MODE_META = computed<Record<MarkdownEditorViewMode, { icon: Component, label: string }>>(() => ({
  editor: { icon: PenLine, label: t.value.editorMode },
  notion: { icon: FileText, label: t.value.notionMode },
  preview: { icon: Eye, label: t.value.preview }
}))

// ---------- instância do CodeMirror ----------

// Cada instância precisa do próprio id: o md-editor deriva dele os ids do mermaid/DOM.
const editorId = `mde-${useId()}`
const settings = computed(() => ({ ...DEFAULT_EDITOR_SETTINGS, ...props.editorSettings }))
const runtime = createRuntime(editorId, {
  accent: props.accent,
  language: props.language,
  plugins: plugins.value,
  previewTheme: props.previewTheme,
  settings: settings.value,
  theme: props.theme
})
const getView = () => editorRef.value?.getEditorView?.()

/** Conta as atualizações do editor (texto, seleção, rolagem): os menus flutuantes se reposicionam. */
const tick = ref(0)
const cursor = shallowRef({ column: 1, line: 1, selected: 0 })
const touch = () => {
  tick.value++
}

runtime.onUpdate = (view) => {
  const { main } = view.state.selection
  const line = view.state.doc.lineAt(main.head)
  const next = { column: main.head - line.from + 1, line: line.number, selected: view.state.selection.ranges.reduce((n, r) => n + r.to - r.from, 0) }
  if (next.column !== cursor.value.column || next.line !== cursor.value.line || next.selected !== cursor.value.selected) cursor.value = next
  touch()
}

// ---------- salvar e rascunho ----------

const draft = useMarkdownDraft({
  documentId: () => props.documentId,
  enabled: () => props.draft,
  value: () => props.modelValue
})
const saving = useMarkdownSave({
  autosave: () => props.autosave,
  documentId: () => props.documentId,
  onSave: () => props.onSave,
  onStatus: (status) => {
    if (status === 'saved' || status === 'idle') draft.clear()
    emit('save-status', status)
  },
  value: () => props.modelValue
})
const { savedAt, status: saveStatus } = saving

function update(value: string) {
  emit('update:modelValue', value)
  saving.edited(value)
  if (saving.isDirty()) draft.store(value)
}

function restoreDraft() {
  const value = draft.found.value?.value
  if (value === undefined) return
  draft.found.value = null
  update(value)
}

const formatTime = (at: number) =>
  new Date(at).toLocaleTimeString(props.language, { hour: '2-digit', minute: '2-digit' })
const draftTime = computed(() =>
  draft.found.value ? new Date(draft.found.value.at).toLocaleString(props.language, { dateStyle: 'short', timeStyle: 'short' }) : ''
)
const saveLabel = computed(() => {
  switch (saveStatus.value) {
    case 'dirty': return t.value.dirty
    case 'error': return t.value.saveError
    case 'saving': return t.value.saving
    default: return savedAt.value ? `${t.value.savedAt} ${formatTime(savedAt.value)}` : t.value.saved
  }
})
const canSave = computed(() => !!props.onSave)

function onFocusOut(event: FocusEvent) {
  if (root.value?.contains(event.relatedTarget as Node | null)) return
  // Trocar de janela também dispara; o salvamento em si é idempotente.
  saving.onBlur()
}

// ---------- contexto das ações ----------

function ensureEditing() {
  // No preview o editor fica escondido; voltamos pra ele antes de inserir.
  if (viewMode.value === 'preview') setMode(allowed(lastEditingMode) ?? 'editor')
}

function run(generator: InsertGenerator) {
  ensureEditing()
  const view = getView()
  if (view) applyInsert(view, generator)
  else editorRef.value?.insert(generator)
}

const ctx: ToolbarContext = {
  insert: run,
  getValue: () => props.modelValue,
  setValue: update,
  focus: () => editorRef.value?.focus(),
  getTheme: () => props.theme,
  getLanguage: () => props.language,
  getView,
  getMode: () => viewMode.value,
  setMode,
  runCommand(id) {
    const command = commands.value.find(c => c.id === id)
    if (!command) return false
    command.run(ctx)
    return true
  },
  save: () => saving.save('manual')
}

function toBlock(type: BlockType, fallback: InsertGenerator) {
  ensureEditing()
  const view = getView()
  if (view) setBlockType(view, type)
  else run(fallback)
}

function toNewBlock(before: string, select = '', after = '') {
  ensureEditing()
  insertBlock(ctx, before, select, after)
}

runtime.ctx = ctx
runtime.editBlock = (view, block) => {
  const edit = plugins.value.map(p => p.blockEditors?.[block.kind]).find(Boolean)
  if (!edit) return false
  edit(ctx, {
    source: block.source,
    replace: (markdown) => {
      // O documento pode ter mudado com o diálogo aberto: só troca se o bloco ainda está ali.
      if (view.state.sliceDoc(block.from, block.to) !== block.source) return
      view.dispatch({ changes: { from: block.from, to: block.to, insert: markdown }, userEvent: 'input' })
    }
  })
  return true
}

// ---------- comandos, atalhos e paleta ----------

const overlay = ref<'commands' | 'shortcuts' | null>(null)

const commands = computed<EditorCommand[]>(() => [
  ...builtinCommands(t.value, {
    openPalette: () => { overlay.value = 'commands' },
    openShortcuts: () => { overlay.value = 'shortcuts' },
    toggleOutline: () => { preferences.outline = !preferences.outline },
    togglePreview: () => setMode(viewMode.value === 'preview' ? allowed(lastEditingMode) ?? 'editor' : allowed('preview') ?? viewMode.value),
    toggleSource
  }, canSave.value),
  ...props.modes.map((mode): EditorCommand => ({
    id: `view.mode.${mode}`, title: `${t.value.groupView}: ${MODE_META.value[mode].label}`, icon: MODE_META.value[mode].icon,
    group: t.value.groupView, run: () => setMode(mode)
  })),
  ...plugins.value.flatMap(p => p.commands ?? []),
  ...props.commands
])

const keyLabels = (command: EditorCommand) => commandKeys(command, props.shortcuts).map(k => formatKey(k))
/** Rótulo com o atalho, para os tooltips: `Negrito (Ctrl+B)`. */
function hint(label: string, id: string) {
  const command = commands.value.find(c => c.id === id)
  const [key] = command ? keyLabels(command) : []
  return key ? `${label} (${key})` : label
}

const paletteItems = computed<PaletteItem[]>(() => {
  const list = commands.value
    .filter(c => !c.hidden || overlay.value === 'shortcuts')
    .map((c): PaletteItem => ({
      group: localize(c.group, props.language) ?? t.value.groupTools, icon: c.icon, key: c.id, keys: keyLabels(c), label: text(c.title), run: () => { c.run(ctx) }
    }))
  const fromPlugins = pluginActions(plugins.value, { insert: t.value.insert, tools: t.value.groupTools }, props.language)
    .map((a): PaletteItem => ({ group: a.group, icon: a.icon, key: a.key, keys: [], label: a.label, run: () => { a.run(ctx) } }))
  // Itens da mesma seção juntos, na ordem em que cada seção aparece.
  const groups = new Map<string, PaletteItem[]>()
  for (const item of [...list, ...fromPlugins]) groups.set(item.group, [...(groups.get(item.group) ?? []), item])
  return [...groups.values()].flat()
})

function closeOverlay() {
  overlay.value = null
  if (viewMode.value !== 'preview') getView()?.focus()
}

/** Atalhos que valem com o foco em qualquer parte do editor (inclusive no preview). */
function onKeydown(event: KeyboardEvent) {
  if (event.defaultPrevented) return
  const command = commands.value.find(c =>
    /^(?:file|view)\./.test(c.id) && commandKeys(c, props.shortcuts).some(key => matchesKey(event, key))
  )
  if (!command) return
  event.preventDefault()
  command.run(ctx)
}

// ---------- extensões reconfiguráveis ----------

const buildKeymap = () => keymap.of(commandBindings(commands.value, ctx, props.shortcuts))
const buildLive = () => (liveMode.value === 'source' ? EditorView.editorAttributes.of({ class: 'mde-source' }) : livePreview(liveMode.value, runtime))
const buildPlugins = () => plugins.value.flatMap(p => p.extensions ?? [])
runtime.initial = { keymap: buildKeymap(), live: buildLive(), plugins: buildPlugins() }

watch(liveMode, () => {
  runtime.slash.open = false
  const extension = buildLive()
  runtime.initial.live = extension
  getView()?.dispatch({ effects: runtime.compartments.live.reconfigure(extension) })
})
watch([commands, () => props.shortcuts], () => {
  getView()?.dispatch({ effects: runtime.compartments.keymap.reconfigure(buildKeymap()) })
})
watch(plugins, (value) => {
  runtime.state.plugins = value
  getView()?.dispatch({ effects: runtime.compartments.plugins.reconfigure(buildPlugins()) })
})
watch(
  () => [props.accent, props.language, props.previewTheme, props.theme] as const,
  ([accent, language, previewTheme, theme]) => {
    Object.assign(runtime.state, { accent, language, previewTheme, theme })
    markActive()
  }
)
watch(settings, (value) => {
  runtime.state.settings = value
  const view = getView()
  if (view) applyEditorSettings(view, value)
}, { deep: true })
// Outro documento: o Ctrl+Z não pode trazer o texto do anterior.
watch(() => props.documentId, () => {
  void nextTick(() => {
    const view = getView()
    if (!view) return
    editorRef.value?.resetHistory?.()
    closeSearchPanel(view)
    view.dispatch({ selection: { anchor: 0 } })
    view.scrollDOM.scrollTop = 0
  })
}, { flush: 'post' })

/** Os diálogos dos plugins saem com a aparência do editor em uso. */
function markActive() {
  activeAppearance.value = { accent: props.accent, previewTheme: props.previewTheme, theme: props.theme }
}

onMounted(() => {
  markActive()
  surface.value?.addEventListener('scroll', touch, { capture: true, passive: true })
  window.addEventListener('resize', touch)
})
onBeforeUnmount(() => {
  surface.value?.removeEventListener('scroll', touch, { capture: true })
  window.removeEventListener('resize', touch)
  removeRuntime(editorId)
})

// ---------- tela cheia ----------

const expanded = ref(false)
const fullscreenTarget = shallowRef<HTMLElement | null>(null)

/** A própria instância é movida para o diálogo (nada é duplicado: histórico, seleção, modo e
 * salvamento continuam os mesmos) e volta antes de ele fechar. */
async function setExpanded(value: boolean) {
  const view = getView()
  const scroll = view?.scrollDOM.scrollTop ?? 0
  if (value) {
    expanded.value = true
  } else {
    fullscreenTarget.value = null
    await nextTick()
    expanded.value = false
  }
  await nextTick()
  requestAnimationFrame(() => {
    view?.requestMeasure()
    if (view) view.scrollDOM.scrollTop = scroll
    if (viewMode.value !== 'preview') view?.focus()
    touch()
  })
}

// ---------- mídia ----------

const videoInput = useTemplateRef<HTMLInputElement>('videoInput')
const imageInput = useTemplateRef<HTMLInputElement>('imageInput')

// O upload reaproveita `onUploadImg`; vídeos entram como `![video](url)`.
function onMediaPicked(event: Event, kind: 'image' | 'video') {
  const input = event.target as HTMLInputElement
  const files = Array.from(input.files ?? [])
  input.value = ''
  if (!files.length || !props.onUploadImg) return
  props.onUploadImg(files, (items) => {
    const markdown = items
      .map(item => (typeof item === 'string' ? { alt: '', url: item } : item))
      .map(item => `![${kind === 'video' ? 'video' : item.alt || ''}](${item.url})`)
      .join('\n')
    run(() => ({ targetValue: `${markdown}\n`, select: false }))
  })
}

function onSurfaceClick(event: MouseEvent) {
  const target = event.target as HTMLElement
  if (props.imageLightbox && target.tagName === 'IMG' && target.closest('.md-editor-preview, .mde-lp-image')) {
    lightbox.value?.open((target as HTMLImageElement).src)
  }
}

// ---------- sumário e contagem ----------

const stats = computed(() => documentStats(props.modelValue))
const outline = computed(() => (preferences.outline ? documentOutline(props.modelValue) : []))
const formatNumber = (n: number) => n.toLocaleString(props.language)

function goToHeading(item: OutlineItem, index: number) {
  if (viewMode.value === 'preview') {
    const headings = surface.value?.querySelectorAll('.mde-preview .md-editor-preview :is(h1, h2, h3, h4, h5, h6):not(.mde-hero-title)')
    headings?.[index]?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    return
  }
  const view = getView()
  if (!view || item.line > view.state.doc.lines) return
  const line = view.state.doc.line(item.line)
  view.dispatch({ selection: { anchor: line.to }, effects: EditorView.scrollIntoView(line.from, { y: 'start', yMargin: 16 }) })
  view.focus()
}

// ---------- toolbar ----------
const TABLE = bilingual('| Coluna 1 | Coluna 2 |\n| --- | --- |\n|  |  |', '| Column 1 | Column 2 |\n| --- | --- |\n|  |  |')
const MERMAID = bilingual('```mermaid\nflowchart LR\n  A[Início] --> B[Fim]\n```', '```mermaid\nflowchart LR\n  A[Start] --> B[End]\n```')
const FORMULA = 'E = mc^2'

/** Com upload disponível, escolhe o arquivo; sem ele, insere a sintaxe para colar a URL. */
function insertImage() {
  if (props.onUploadImg) imageInput.value?.click()
  else run(md.image)
}

const hidden = computed(
  () => new Set<string>([...props.hideTools, ...plugins.value.flatMap(p => p.hideTools ?? [])])
)

function builtinItem(
  key: BuiltinTool,
  label: string,
  icon: Component,
  action: () => void
): MarkdownEditorDropdownItem {
  return { key, label, icon, onSelect: action }
}

function customItems(items: ToolbarMenuItem[], prefix = ''): MarkdownEditorDropdownItem[] {
  return items.map(item => ({
    key: prefix + item.key,
    label: text(item.label),
    icon: item.icon,
    onSelect: () => item.onSelect(ctx)
  }))
}

function customEntry(entry: ToolbarEntry, prefix = ''): MarkdownEditorToolbarEntry {
  const base = {
    key: prefix + entry.key,
    title: text(entry.title),
    icon: entry.icon,
    label: localize(entry.label, props.language)
  }
  return isToolbarMenu(entry)
    ? { kind: 'menu', ...base, items: customItems(entry.items) }
    : { kind: 'button', ...base, action: () => entry.onClick(ctx) }
}

// No menu "More tools": botões viram itens e dropdowns viram submenus.
function customMenuItem(entry: ToolbarEntry, prefix = ''): MarkdownEditorDropdownItem {
  const base = { key: prefix + entry.key, label: text(entry.title), icon: entry.icon }
  return isToolbarMenu(entry)
    ? { ...base, children: customItems(entry.items, `${base.key}:`) }
    : { ...base, onSelect: () => entry.onClick(ctx) }
}

// Chaves dos itens de plugin ficam como `plugin:<name>:<key>` para não colidir com as nativas.
const pluginPrefix = (p: ToolbarPlugin) => `plugin:${p.name}:`

const pluginsIn = (placement: ToolbarPluginPlacement) =>
  plugins.value.filter(p => (p.placement ?? props.pluginsPlacement) === placement)

// Entradas com `group` vão para o fim do grupo nativo indicado, de onde quer que venham.
function entriesInGroup(group: ToolbarGroup): MarkdownEditorToolbarEntry[] {
  return [
    ...props.toolbarButtons.filter(e => e.group === group).map(e => customEntry(e)),
    ...plugins.value.flatMap(p =>
      (p.buttons ?? []).filter(e => e.group === group).map(e => customEntry(e, pluginPrefix(p)))
    )
  ]
}

const ungrouped = (entries: ToolbarEntry[] = []) => entries.filter(e => !e.group)

const headingIcons = [Heading1, Heading2, Heading3, Heading4, Heading5, Heading6]

const groups = computed<MarkdownEditorToolbarEntry[][]>(() => {
  const visible = <T extends { key: string }>(list: T[]) =>
    list.filter(e => !hidden.value.has(e.key))

  const headingItems = visible([
    ...headingIcons.map((icon, i) =>
      builtinItem(
        `h${i + 1}` as BuiltinTool,
        `${t.value.heading} ${i + 1}`,
        icon,
        () => toBlock(`h${i + 1}` as BlockType, md.heading((i + 1) as 1 | 2 | 3 | 4 | 5 | 6))
      )
    ),
    builtinItem('sub', t.value.sub, Subscript, () => run(md.sub)),
    builtinItem('sup', t.value.sup, Superscript, () => run(md.sup))
  ]).concat(
    customItems(props.headingMenuItems),
    plugins.value.flatMap(p => customItems(p.headingMenuItems ?? [], pluginPrefix(p)))
  )

  const insertItems = visible([
    builtinItem('quote', t.value.quote, Quote, () => toBlock('quote', md.quote)),
    builtinItem('codeInline', t.value.codeInline, Code, () => run(md.codeInline)),
    builtinItem('codeBlock', t.value.codeBlock, SquareCode, () => toNewBlock('```\n', '', '\n```')),
    builtinItem('link', t.value.link, Link, () => run(md.link)),
    builtinItem('image', t.value.image, Image, insertImage),
    ...(props.onUploadImg
      ? [
          {
            key: 'video',
            label: t.value.video,
            icon: Video,
            onSelect: () => videoInput.value?.click()
          }
        ]
      : []),
    builtinItem('table', t.value.table, Table, () => toNewBlock(text(TABLE))),
    builtinItem('mermaid', t.value.mermaid, Workflow, () => toNewBlock(text(MERMAID))),
    builtinItem('katex', t.value.katex, Sigma, () => toNewBlock('$$\n', FORMULA, '\n$$'))
  ]).concat(
    customItems(props.insertMenuItems),
    plugins.value.flatMap(p => customItems(p.insertMenuItems ?? [], pluginPrefix(p)))
  )

  const button = (
    key: BuiltinTool,
    title: string,
    icon: Component,
    commandId: string
  ): MarkdownEditorToolbarEntry => ({
    kind: 'button',
    key,
    title,
    hint: hint(title, commandId),
    icon,
    action: () => {
      ensureEditing()
      ctx.runCommand(commandId)
    }
  })

  const all: MarkdownEditorToolbarEntry[][] = [
    visible([
      button('bold', t.value.bold, Bold, 'format.bold'),
      button('italic', t.value.italic, Italic, 'format.italic'),
      button('underline', t.value.underline, Underline, 'format.underline'),
      button('strikeThrough', t.value.strikeThrough, Strikethrough, 'format.strikeThrough')
    ]).concat(entriesInGroup('format')),
    visible<MarkdownEditorToolbarEntry>([
      {
        kind: 'menu',
        key: 'headings',
        title: t.value.headings,
        icon: Heading,
        items: headingItems
      }
    ]),
    visible([
      button('unorderedList', t.value.unorderedList, List, 'block.bulletList'),
      button('orderedList', t.value.orderedList, ListOrdered, 'block.orderedList'),
      button('task', t.value.task, ListTodo, 'block.task')
    ]).concat(entriesInGroup('lists')),
    entriesInGroup('insert').concat(
      visible<MarkdownEditorToolbarEntry>([
        {
          kind: 'menu',
          key: 'insert',
          title: t.value.insert,
          icon: Plus,
          label: t.value.insert,
          items: insertItems
        }
      ])
    ),
    ungrouped(props.toolbarButtons).map(e => customEntry(e)),
    // Plugins com placement 'toolbar': um grupo cada, na ordem do array.
    ...pluginsIn('toolbar').map(p =>
      ungrouped(p.buttons).map(e => customEntry(e, pluginPrefix(p)))
    ),
    // Plugins com placement 'menu': todos juntos no menu "More tools" (título e ícone definidos aqui).
    [
      {
        kind: 'menu',
        key: 'plugins',
        title: t.value.moreTools,
        icon: Ellipsis,
        items: pluginsIn('menu').flatMap(p =>
          ungrouped(p.buttons).map(e => customMenuItem(e, pluginPrefix(p)))
        )
      }
    ]
  ]

  // Menus sem nenhum item somem junto; grupos vazios não geram divisória.
  return all
    .map(group => group.filter(e => e.kind === 'button' || e.items.length > 0))
    .filter(group => group.length > 0)
})

// ---------- menu `/` e barra flutuante ----------

const slashItems = computed<ResolvedSlashItem[]>(() => {
  const m = t.value
  const keysOf = (id: string) => {
    const command = commands.value.find(c => c.id === id)
    return command ? keyLabels(command)[0] : undefined
  }
  const basic = (tool: BuiltinTool | null, id: BlockType, label: string, icon: Component, keywords: string): ResolvedSlashItem & { tool: BuiltinTool | null } => ({
    tool, key: id, label, icon, keywords, group: m.groupBasic, description: keysOf(`block.${id}`),
    run: (c) => {
      const view = c.getView()
      if (view) setBlockType(view, id, false)
    }
  })
  const other = (tool: BuiltinTool | null, group: string, key: string, label: string, icon: Component, keywords: string, action: () => void) =>
    ({ tool, key, label, icon, keywords, group, run: action })

  const natives = [
    basic(null, 'paragraph', m.paragraph, Pilcrow, 'texto paragrafo text paragraph'),
    basic('h1', 'h1', `${m.heading} 1`, Heading1, 'h1 titulo heading'),
    basic('h2', 'h2', `${m.heading} 2`, Heading2, 'h2 titulo heading'),
    basic('h3', 'h3', `${m.heading} 3`, Heading3, 'h3 titulo heading'),
    basic('unorderedList', 'bulletList', m.unorderedList, List, 'ul bullet marcador lista'),
    basic('orderedList', 'orderedList', m.orderedList, ListOrdered, 'ol numerada numbered'),
    basic('task', 'task', m.task, ListTodo, 'todo checkbox tarefa checklist'),
    basic('quote', 'quote', m.quote, Quote, 'blockquote citacao'),
    other(null, m.groupBasic, 'divider', m.divider, Minus, 'hr linha separador', () => toNewBlock('---')),
    other('codeBlock', m.groupAdvanced, 'codeBlock', m.codeBlock, SquareCode, 'code fence codigo', () => toNewBlock('```\n', '', '\n```')),
    other('image', m.groupMedia, 'image', m.image, Image, 'foto picture upload', insertImage),
    ...(props.onUploadImg ? [other('video', m.groupMedia, 'video', m.video, Video, 'filme mp4', () => videoInput.value?.click())] : []),
    other('table', m.groupAdvanced, 'table', m.table, Table, 'grid tabela', () => toNewBlock(text(TABLE))),
    other('mermaid', m.groupAdvanced, 'mermaid', m.mermaid, Workflow, 'mermaid fluxograma flowchart', () => toNewBlock(text(MERMAID))),
    other('katex', m.groupAdvanced, 'katex', m.katex, Sigma, 'latex math equacao', () => toNewBlock('$$\n', FORMULA, '\n$$'))
  ].filter(item => !item.tool || !hidden.value.has(item.tool))

  const own = plugins.value.flatMap(p => (p.slashItems ?? []).map((item): ResolvedSlashItem => ({
    key: pluginPrefix(p) + item.key, label: text(item.label), description: localize(item.description, props.language),
    group: localize(item.group, props.language) ?? m.groupTools, icon: item.icon, keywords: item.keywords?.join(' '), run: item.onSelect
  })))
  const derived = pluginActions(plugins.value, { insert: m.groupAdvanced, tools: m.groupTools }, props.language)
  const custom = [...props.toolbarButtons.filter(e => !isToolbarMenu(e)), ...props.insertMenuItems].map((entry): ResolvedSlashItem => ({
    key: `custom:${entry.key}`, label: text('title' in entry ? entry.title : entry.label), icon: entry.icon, group: m.groupTools,
    run: c => ('onSelect' in entry ? entry.onSelect(c) : 'onClick' in entry && entry.onClick(c))
  }))

  const groups = new Map<string, ResolvedSlashItem[]>()
  for (const item of [...natives, ...own, ...derived, ...custom]) groups.set(item.group, [...(groups.get(item.group) ?? []), item])
  return [...groups.values()].flat()
})

const bubbleGroups = computed(() => {
  const pick = (...ids: string[]) => ids.map(id => commands.value.find(c => c.id === id)).filter(c => c !== undefined)
  return [
    pick('format.bold', 'format.italic', 'format.underline', 'format.strikeThrough', 'format.codeInline', 'format.link'),
    pick('block.h1', 'block.h2', 'block.h3', 'block.bulletList', 'block.task', 'block.quote')
  ]
})

/** Na página limpa do Notion ficam só as ferramentas de plugin; a formatação vem da seleção e do `/`. */
const visibleGroups = computed(() =>
  viewMode.value === 'notion' ? groups.value.map(g => g.filter(e => e.key === 'plugins')).filter(g => g.length) : groups.value
)

// ---------- a toolbar cabe numa linha ----------

/** O que recolher, nesta ordem, quando falta largura. Antes de tudo somem os rótulos dos botões. */
const FOLDS = [
  { anchor: 'unorderedList', icon: List, title: () => t.value.lists },
  { anchor: 'bold', icon: Bold, title: () => t.value.groupFormat }
]
/** 0 = tudo à vista; 1 = sem rótulos; 2+ = um grupo de `FOLDS` por vez vira menu; o último quebra linha. */
const fold = ref(0)
const toolbar = useTemplateRef('toolbar')
const tools = useTemplateRef('tools')

const fittedGroups = computed<MarkdownEditorToolbarEntry[][]>(() => visibleGroups.value.map((group) => {
  const target = FOLDS.slice(0, Math.max(0, fold.value - 1)).find(f => group.some(e => e.key === f.anchor))
  if (!target) return group
  const items = group.flatMap((e): MarkdownEditorDropdownItem[] => e.kind === 'button'
    ? [{ key: e.key, icon: e.icon, label: e.title, onSelect: e.action }]
    : [{ children: e.items, icon: e.icon, key: e.key, label: e.title }])
  return [{ icon: target.icon, items, key: `fold:${target.anchor}`, kind: 'menu', title: target.title() }]
}))

function overflows() {
  const last = tools.value?.lastElementChild
  return !!last && last.getBoundingClientRect().right > tools.value!.getBoundingClientRect().right + 0.5
}

async function fitToolbar() {
  fold.value = 0
  await nextTick()
  while (fold.value <= FOLDS.length + 1 && overflows()) {
    fold.value++
    await nextTick()
  }
}

let toolbarWidth = 0
const toolbarObserver = typeof ResizeObserver === 'undefined'
  ? null
  : new ResizeObserver(([entry]) => {
    const width = Math.round(entry!.contentRect.width)
    if (width === toolbarWidth) return
    toolbarWidth = width
    void fitToolbar()
  })
onMounted(() => toolbar.value && toolbarObserver?.observe(toolbar.value))
onBeforeUnmount(() => toolbarObserver?.disconnect())
watch(visibleGroups, () => void fitToolbar(), { flush: 'post' })

defineExpose(ctx)
</script>

<template>
  <Teleport
    :to="fullscreenTarget"
    :disabled="!fullscreenTarget"
  >
    <div
      ref="root"
      class="mde-root"
      :class="[
        `mde-mode-${viewMode}`,
        { 'mde-expanded': !!fullscreenTarget, 'mde-fill': props.height === '100%' || !!fullscreenTarget }
      ]"
      v-bind="{ ...$attrs, ...appearanceAttrs(props) }"
      @focusin="markActive"
      @focusout="onFocusOut"
      @keydown="onKeydown"
      @pointerdown="markActive"
    >
      <div
        ref="toolbar"
        class="mde-toolbar"
        :class="{ 'mde-toolbar--compact': fold > 0, 'mde-toolbar--wrap': fold > FOLDS.length + 1 }"
      >
        <div
          v-if="viewMode !== 'preview'"
          ref="tools"
          class="mde-toolbar-group"
        >
          <slot
            name="toolbar-start"
            v-bind="ctx"
          />
          <template
            v-for="(group, gi) in fittedGroups"
            :key="gi"
          >
            <div
              v-if="gi > 0"
              class="mde-divider"
            />
            <template
              v-for="entry in group"
              :key="entry.key"
            >
              <button
                v-if="entry.kind === 'button'"
                type="button"
                class="mde-btn"
                :data-tip="entry.hint ?? entry.title"
                :aria-label="entry.title"
                @mousedown.prevent
                @click="entry.action"
              >
                <component
                  :is="entry.icon"
                  v-if="entry.icon"
                  class="mde-icon"
                />
                <span
                  v-if="entry.label"
                  class="mde-btn-label"
                >{{ entry.label }}</span>
              </button>
              <MarkdownEditorDropdownMenu
                v-else
                :items="entry.items"
              >
                <template #default="{ toggle, open }">
                  <button
                    type="button"
                    class="mde-btn"
                    :data-tip="entry.title"
                    :aria-label="entry.title"
                    aria-haspopup="menu"
                    :aria-expanded="open"
                    @click="toggle"
                  >
                    <component
                      :is="entry.icon"
                      v-if="entry.icon"
                      class="mde-icon"
                    />
                    <span
                      v-if="entry.label"
                      class="mde-btn-label"
                    >{{ entry.label }}</span>
                    <ChevronDown class="mde-icon mde-icon--sm" />
                  </button>
                </template>
              </MarkdownEditorDropdownMenu>
            </template>
          </template>
          <slot
            name="toolbar-end"
            v-bind="ctx"
          />
        </div>

        <div class="mde-toolbar-group mde-toolbar-group--end">
          <button
            v-if="viewMode === 'editor'"
            type="button"
            class="mde-btn"
            :class="{ 'mde-btn--on': preferences.source }"
            :data-tip="preferences.source ? t.sourceOff : t.sourceOn"
            :aria-label="t.sourceOn"
            :aria-pressed="preferences.source"
            @click="toggleSource"
          >
            <CodeXml class="mde-icon" />
          </button>
          <button
            v-if="!hidden.has('outline')"
            type="button"
            class="mde-btn"
            :class="{ 'mde-btn--on': preferences.outline }"
            :data-tip="hint(t.outline, 'view.outline')"
            :aria-label="t.outline"
            :aria-pressed="preferences.outline"
            @click="preferences.outline = !preferences.outline"
          >
            <ListTree class="mde-icon" />
          </button>
          <div
            v-if="props.modes.length > 1"
            class="mde-segmented"
          >
            <button
              v-for="mode in props.modes"
              :key="mode"
              type="button"
              class="mde-btn"
              :class="{ 'mde-btn--active': viewMode === mode }"
              :aria-pressed="viewMode === mode"
              :aria-label="MODE_META[mode].label"
              :data-tip="hint(MODE_META[mode].label, `view.mode.${mode}`)"
              @click="setMode(mode)"
            >
              <component
                :is="MODE_META[mode].icon"
                class="mde-icon"
              />
            </button>
          </div>
          <slot
            name="actions"
            v-bind="ctx"
          />
          <button
            v-if="canSave && !hidden.has('save')"
            type="button"
            class="mde-btn"
            :class="{ 'mde-btn--accent': saveStatus === 'dirty' || saveStatus === 'error' }"
            :data-tip="hint(t.save, 'file.save')"
            :aria-label="t.save"
            :disabled="saveStatus === 'idle' || saveStatus === 'saved' || saveStatus === 'saving'"
            @click="ctx.save()"
          >
            <Save class="mde-icon" />
          </button>
          <button
            v-if="!hidden.has('fullscreen')"
            type="button"
            class="mde-btn"
            :data-tip="expanded ? t.collapse : t.expand"
            :aria-label="expanded ? t.collapseLabel : t.expand"
            @click="setExpanded(!expanded)"
          >
            <component
              :is="expanded ? Minimize2 : Maximize2"
              class="mde-icon"
            />
          </button>
        </div>
      </div>

      <div
        v-if="draft.found.value"
        class="mde-banner"
        role="status"
      >
        <span>{{ t.draftFound }} {{ draftTime }}.</span>
        <button
          type="button"
          class="mde-btn mde-btn--primary"
          @click="restoreDraft"
        >
          {{ t.draftRestore }}
        </button>
        <button
          type="button"
          class="mde-btn"
          @click="draft.clear()"
        >
          {{ t.draftDiscard }}
        </button>
      </div>

      <input
        ref="videoInput"
        type="file"
        accept="video/mp4,video/webm"
        hidden
        @change="onMediaPicked($event, 'video')"
      >
      <input
        ref="imageInput"
        type="file"
        accept="image/*"
        multiple
        hidden
        @change="onMediaPicked($event, 'image')"
      >

      <div
        class="mde-body"
        :style="{ height: props.height }"
      >
        <div
          ref="surface"
          class="mde-surface-wrap"
          @click="onSurfaceClick"
        >
          <!-- v-show (e não v-if): o editor continua montado no modo preview, senão o CodeMirror é
               recriado e o histórico de desfazer/refazer (Ctrl+Z / Ctrl+Y) se perde. -->
          <MdEditor
            :code-foldable="false"
            v-show="viewMode !== 'preview'"
            ref="editorRef"
            :editor-id="editorId"
            :model-value="props.modelValue"
            :language="props.language"
            :theme="props.theme"
            :placeholder="props.placeholder"
            :preview-theme="nativePreviewTheme(props.previewTheme)"
            :preview="false"
            :toolbars="[]"
            :footers="[]"
            class="mde-surface"
            :on-upload-img="props.onUploadImg"
            :no-img-zoom-in="true"
            :no-prettier="!props.prettier"
            :no-echarts="!props.echarts"
            @update:model-value="update"
          />
          <!-- id próprio: com o mesmo `editor-id` do MdEditor, o preview ao desmontar limpa os listeners
               do barramento de eventos desse id e os botões de inserir deixam de funcionar. -->
          <MdPreview
            :code-foldable="false"
            v-if="viewMode === 'preview'"
            v-unique-diagram-ids
            :editor-id="derivedId(editorId, 'preview')"
            :model-value="props.modelValue"
            :language="props.language"
            :lang="props.language"
            :theme="props.theme"
            :preview-theme="nativePreviewTheme(props.previewTheme)"
            :no-img-zoom-in="true"
            :no-echarts="!props.echarts"
            :show-code-row-number="false"
            class="mde-preview mde-scroll"
            tabindex="0"
          />
        </div>
        <MarkdownEditorOutline
          v-if="preferences.outline"
          :items="outline"
          :title="t.outline"
          :empty-label="t.outlineEmpty"
          :active-line="viewMode === 'preview' ? 0 : cursor.line"
          @select="goToHeading"
        />
      </div>

      <div
        v-if="props.statusBar"
        class="mde-status"
      >
        <button
          v-if="canSave"
          type="button"
          class="mde-status-save"
          :class="`is-${saveStatus}`"
          :disabled="saveStatus !== 'error' && saveStatus !== 'dirty'"
          :data-tip="saveStatus === 'error' ? t.retry : hint(t.save, 'file.save')"
          @click="ctx.save()"
        >
          <LoaderCircle
            v-if="saveStatus === 'saving'"
            class="mde-icon mde-icon--sm mde-spin"
          />
          <CircleAlert
            v-else-if="saveStatus === 'error'"
            class="mde-icon mde-icon--sm"
          />
          <span
            v-else-if="saveStatus === 'dirty'"
            class="mde-status-dot"
          />
          <Check
            v-else
            class="mde-icon mde-icon--sm"
          />
          <span role="status">{{ saveLabel }}</span>
          <span
            v-if="saveStatus === 'error'"
            class="mde-status-retry"
          >{{ t.retry }}</span>
        </button>
        <span class="mde-status-spacer" />
        <span v-if="cursor.selected && viewMode !== 'preview'">{{ formatNumber(cursor.selected) }} {{ t.selected }}</span>
        <span
          v-if="viewMode === 'editor'"
          class="mde-status-optional"
        >{{ t.line }} {{ cursor.line }}, {{ t.column }} {{ cursor.column }}</span>
        <span>{{ formatNumber(stats.words) }} {{ t.words }}</span>
        <span class="mde-status-optional">{{ formatNumber(stats.characters) }} {{ t.characters }}</span>
        <span
          v-if="stats.minutes"
          class="mde-status-optional"
        >{{ stats.minutes }} {{ t.readingTime }}</span>
      </div>

      <template v-if="viewMode !== 'preview' && liveMode !== 'source'">
        <MarkdownEditorSlashMenu
          :runtime="runtime"
          :ctx="ctx"
          :items="slashItems"
          :root="root"
          :tick="tick"
          :title="t.insert"
          :empty-label="t.slashEmpty"
        />
        <MarkdownEditorLanguageMenu
          :runtime="runtime"
          :ctx="ctx"
          :root="root"
          :tick="tick"
          :messages="t"
        />
      </template>
      <template v-if="viewMode === 'notion' && root && surface">
        <MarkdownEditorBubbleMenu
          :ctx="ctx"
          :groups="bubbleGroups"
          :hint="(command: EditorCommand) => hint(text(command.title), command.id)"
          :root="root"
          :tick="tick"
        />
        <MarkdownEditorBlockHandle
          :ctx="ctx"
          :messages="t"
          :root="root"
          :surface="surface"
          :tick="tick"
        />
      </template>
      <MarkdownEditorPalette
        v-if="overlay"
        :key="overlay"
        :items="paletteItems"
        :mode="overlay"
        :title="overlay === 'commands' ? t.palette : t.shortcuts"
        :placeholder="t.palettePlaceholder"
        :empty-label="t.paletteEmpty"
        @close="closeOverlay"
      />
      <MarkdownEditorImageLightbox ref="lightbox" />
      <MarkdownEditorTooltip :root="root" />
    </div>
  </Teleport>
  <MarkdownEditorFullscreen
    :open="expanded"
    :theme="props.theme"
    @update:open="setExpanded($event)"
  >
    <div
      class="mde-fullscreen-target"
      @vue:mounted="fullscreenTarget = $event.el"
    />
  </MarkdownEditorFullscreen>
</template>
