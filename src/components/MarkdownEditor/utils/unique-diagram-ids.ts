import type { ObjectDirective } from 'vue'

let copies = 0
const owned = new WeakSet<Element>()

/** Troca o id do diagrama (e tudo que aponta para ele: setas, sombras, estilos) por um só desta cópia. */
export function isolateDiagram(svg: SVGSVGElement) {
  const { id } = svg
  if (!id || owned.has(svg)) return
  owned.add(svg)
  const own = `${id}-c${++copies}`
  for (const el of [svg, ...svg.querySelectorAll('*')]) {
    for (const attr of el.attributes) {
      if (attr.value.includes(id)) attr.value = attr.value.replaceAll(id, own)
    }
    if (el.localName === 'style') el.textContent = el.textContent.replaceAll(id, own)
  }
}

const observers = new WeakMap<HTMLElement, MutationObserver>()

/** O md-editor guarda em cache o SVG de cada diagrama e repete o mesmo HTML em toda visualização. Com
 * ids repetidos, `url(#…)` aponta para a primeira cópia da página; se ela estiver oculta (o editor
 * atrás do Preview, por exemplo), caixas e setas somem. Aqui cada cópia ganha ids próprios. */
export const vUniqueDiagramIds: ObjectDirective<HTMLElement> = {
  mounted(el) {
    const isolate = () => el.querySelectorAll<SVGSVGElement>('.md-editor-mermaid svg[id]').forEach(isolateDiagram)
    const observer = new MutationObserver(isolate)
    observer.observe(el, { childList: true, subtree: true })
    observers.set(el, observer)
    isolate()
  },
  beforeUnmount(el) {
    observers.get(el)?.disconnect()
  }
}
