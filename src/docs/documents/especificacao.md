---
title: Especificação de integração
subtitle: Sincronização de documentos
tags: [api, arquitetura]
status: rascunho
version: 1.2
---

## Fluxo de integração

```mermaid
sequenceDiagram
    participant E as Editor
    participant A as API
    participant B as Banco
    E->>A: Envia Markdown e revisão
    A->>B: Persiste o documento
    B-->>A: Confirma nova revisão
    A-->>E: Confirma salvamento
```

## Mensagens de exemplo

```json
{
  "documentId": "guia",
  "revision": 7,
  "markdown": "# Guia de integração"
}
```

```ts
interface SavedDocument {
  documentId: string
  revision: number
  updatedAt: string
}
```

| Resultado | Comportamento esperado |
| --- | --- |
| Salvo | Exibir a revisão atual |
| Fora de rede | Manter rascunho disponível |
| Conflito de revisão | Solicitar revisão do conteúdo |

:::info Experimente
Altere a linguagem no cabeçalho de um bloco ou clique no diagrama para editar sua fonte.
:::
