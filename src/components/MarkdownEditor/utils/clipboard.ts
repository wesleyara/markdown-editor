/** Copia texto para a área de transferência. `navigator.clipboard` só existe em contexto seguro
 * (HTTPS/localhost); acessando por IP da rede (http://192.168.x.x) ele é `undefined`, então caímos
 * num `<textarea>` + `execCommand('copy')`, que funciona em qualquer contexto. Rejeita se falhar. */
export async function copyText(text: string): Promise<void> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText && window.isSecureContext) {
    await navigator.clipboard.writeText(text)
    return
  }

  const area = document.createElement('textarea')
  area.value = text
  area.setAttribute('readonly', '')
  // fora da tela, mas selecionável (iOS exige que o elemento seja visível e editável-ish)
  area.style.cssText = 'position:fixed;top:0;left:0;width:1px;height:1px;opacity:0;font-size:16px'
  const previous = document.activeElement as HTMLElement | null
  document.body.appendChild(area)
  area.focus()
  area.select()
  area.setSelectionRange(0, text.length)
  try {
    if (!document.execCommand('copy')) throw new Error('copy command rejected')
  } finally {
    area.remove()
    previous?.focus?.()
  }
}
