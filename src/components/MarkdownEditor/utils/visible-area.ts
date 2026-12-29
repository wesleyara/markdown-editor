/** Faixa vertical em que um menu do editor aparece inteiro: a janela, menos o que um contêiner com
 * rolagem (um modal, por exemplo) corta em volta dele. */
export function visibleArea(root: HTMLElement) {
  let top = 0
  let bottom = window.innerHeight
  for (let el = root.parentElement; el && el !== document.body; el = el.parentElement) {
    if (!/auto|scroll|hidden|clip/.test(getComputedStyle(el).overflowY)) continue
    const rect = el.getBoundingClientRect()
    top = Math.max(top, rect.top)
    bottom = Math.min(bottom, rect.bottom)
  }
  return { bottom, top }
}
