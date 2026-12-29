/** Catálogo do seletor de emojis, por aba. */
export interface EmojiTab {
  key: string
  label: string
  icon: string
  emojis: Array<{ e: string, n: string }>
}

const list = (value: string): EmojiTab['emojis'] =>
  value.split('|').map((item) => {
    const [e = '', n = ''] = item.split(' ')
    return { e, n: n.replaceAll('_', ' ') }
  })

export const emojiTabs: EmojiTab[] = [
  {
    key: 'status',
    label: 'Status',
    icon: '✅',
    emojis: list('✅ feito|🚧 em_andamento|⚠️ atenção|❌ bloqueado|🐛 bug|💡 ideia|🚀 deploy|👀 revisar|🔴 prioridade_alta|🟡 prioridade_média|🟢 prioridade_baixa|🔥 urgente|⏳ aguardando|✔️ ok|🔒 bloqueio|🔓 liberado|📌 fixado|🎯 meta|🏁 concluído|🧪 teste|🔧 ajuste|🛠️ manutenção|♻️ refatorar|📝 anotação')
  },
  {
    key: 'faces',
    label: 'Rostos',
    icon: '😀',
    emojis: list('😀 sorriso|😄 feliz|😁 radiante|😂 rindo|🙂 sorrindo|😉 piscando|😊 contente|😍 apaixonado|🤩 deslumbrado|😎 legal|🤔 pensando|🤨 desconfiado|😐 neutro|😅 aliviado|😬 constrangido|😢 triste|😭 chorando|😡 bravo|🤯 mente_explodindo|😴 sono|🥳 festa|🤝 acordo|🙄 revirando_olhos|😱 chocado')
  },
  {
    key: 'hands',
    label: 'Gestos',
    icon: '👍',
    emojis: list('👍 joinha|👎 negativo|👏 palmas|🙌 comemorar|🙏 obrigado|💪 força|👌 ok|✌️ paz|🤞 dedos_cruzados|👋 olá|🤙 ligar|👉 apontar_direita|👈 apontar_esquerda|👆 apontar_cima|👇 apontar_baixo|✋ parar|🫡 continência|🤷 dúvida|🙋 levantar_a_mão|🫶 coração_com_as_mãos')
  },
  {
    key: 'objects',
    label: 'Objetos',
    icon: '💻',
    emojis: list('💻 computador|🖥️ monitor|📱 celular|⌨️ teclado|🖱️ mouse|💾 salvar|📁 pasta|📄 documento|📊 gráfico|📈 crescimento|📉 queda|📅 calendário|⏰ alarme|🔔 notificação|📎 anexo|🔗 link|🔍 busca|🔑 chave|📦 pacote|🧩 peça|⚙️ engrenagem|🗂️ arquivos|📧 e-mail|💬 conversa')
  },
  {
    key: 'symbols',
    label: 'Símbolos',
    icon: '⭐',
    emojis: list('⭐ estrela|✨ brilho|❤️ coração|💙 coração_azul|💚 coração_verde|💛 coração_amarelo|🧡 coração_laranja|💜 coração_roxo|💯 cem|➕ mais|➖ menos|✖️ vezes|➡️ seta_direita|⬅️ seta_esquerda|⬆️ seta_cima|⬇️ seta_baixo|🔄 atualizar|❓ pergunta|❗ exclamação|ℹ️ informação|🚫 proibido|⛔ pare|🆕 novo|🔝 topo')
  },
  {
    key: 'nature',
    label: 'Natureza',
    icon: '🌱',
    emojis: list('🌱 broto|🌳 árvore|🌸 flor|🌞 sol|🌙 lua|⭐ estrela|🌈 arco-íris|☁️ nuvem|⚡ raio|❄️ neve|🔥 fogo|💧 gota|🌊 onda|🍀 trevo|🐶 cachorro|🐱 gato|🦄 unicórnio|🐢 tartaruga|🦋 borboleta|🐝 abelha|☕ café|🍕 pizza|🎉 festa|🎁 presente')
  }
]
