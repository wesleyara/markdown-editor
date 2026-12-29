import especificacao from './documents/especificacao.md?raw'
import metricas from './documents/metricas.md?raw'
import lancamento from './documents/lancamento.md?raw'
import compatibilidade from './documents/compatibilidade.md?raw'

export const sampleDocuments = [
  {
    id: 'guia',
    name: 'Guia do editor',
    content: `---
title: Guia do editor
subtitle: Um passeio pelos blocos, atalhos e modos de edição
author: Time de Produto
date: 2026-12-29
tags: [editor, markdown]
status: rascunho
version: 2.0
---

# Escreva e veja o resultado na hora

O texto continua sendo **markdown puro**, mas aparece *renderizado* enquanto você digita. Clique em um trecho como \`código\`, <u>sublinhado</u>, <mark>marca-texto</mark> ou ~~riscado~~ para ver as marcas.

Digite \`/\` em uma linha vazia para inserir blocos, ou selecione uma palavra e aperte <kbd>Ctrl</kbd> + <kbd>D</kbd> para marcar a próxima igual. Veja o [md-editor-v3](https://github.com/imzbf/md-editor-v3) e a tarefa #128.

## Listas

- Rascunhar a proposta
  - Levantar os requisitos
  - Validar com o time
- Publicar a versão final

1. Primeiro passo
2. Segundo passo

- [x] Unificar os plugins
- [ ] Revisar os temas
- [ ] Aplicar nos projetos

## Destaques

:::tip Dica
Os callouts são editáveis no lugar, com **formatação** dentro.
:::

:::warn Atenção
Documentos antigos com \`!!!\` continuam funcionando.
:::

> Um bom editor desaparece: sobra só o texto.

## Código e dados

\`\`\`ts
interface Greeting { name: string }

// Saúda alguém pelo nome
export function hello({ name }: Greeting): string {
  return \`Olá, \${name}!\`
}
\`\`\`

| Plano | Usuários | Preço |
| :--- | :---: | ---: |
| Inicial | 5 | R$ 0 |
| Equipe | 25 | R$ 90 |

\`\`\`mermaid
flowchart LR
  A[Escrever] --> B{Pronto?}
  B -->|sim| C[Publicar]
  B -->|não| A
\`\`\`

A energia é $E = mc^2$, e em bloco:

$$
\\int_0^1 x^2 \\, dx = \\frac{1}{3}
$$

![Imagem de exemplo](/sample.svg)

---

<details>
<summary>Bloco recolhível</summary>

Conteúdo que só aparece quando aberto.

</details>
`
  },
  {
    id: 'ata',
    name: 'Ata de reunião',
    content: `# Reunião de planejamento

## Participantes

- Ana
- Bruno

## Decisões

- [x] Adotar o novo editor
- [ ] Definir a data de lançamento
`
  },
  { id: 'especificacao', name: 'Especificação', content: especificacao },
  { id: 'metricas', name: 'Métricas', content: metricas },
  { id: 'lancamento', name: 'Lançamento', content: lancamento },
  { id: 'compatibilidade', name: 'Compatibilidade', content: compatibilidade }
]


// A versão inicial é escolhida por idioma. Os documentos editados ficam sob controle da demo.
const englishContent = import.meta.glob<string>('./documents/en/*.md', {
  eager: true,
  import: 'default',
  query: '?raw'
})

const englishNames: Record<string, string> = {
  guia: 'Editor guide',
  ata: 'Meeting notes',
  especificacao: 'Specification',
  metricas: 'Metrics',
  lancamento: 'Launch plan',
  compatibilidade: 'Compatibility'
}

export function localizedSamples(locale: 'pt-BR' | 'en-US') {
  if (locale === 'pt-BR') return sampleDocuments
  return sampleDocuments.map(document => ({
    ...document,
    name: englishNames[document.id] ?? document.name,
    content: englishContent[`./documents/en/${document.id}.md`] ?? document.content
  }))
}
