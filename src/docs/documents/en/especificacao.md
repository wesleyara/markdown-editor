---
title: Integration specification
subtitle: Document synchronization
tags: [api, architecture]
status: draft
version: 1.2
---

## Integration flow

```mermaid
sequenceDiagram
    participant E as Editor
    participant A as API
    participant D as Database
    E->>A: Send Markdown and revision
    A->>D: Persist the document
    D-->>A: Confirm the new revision
    A-->>E: Confirm save
```

## Example payloads

```json
{
  "documentId": "guide",
  "revision": 7,
  "markdown": "# Integration guide"
}
```

```ts
interface SavedDocument {
  documentId: string
  revision: number
  updatedAt: string
}
```

| Result | Expected behavior |
| --- | --- |
| Saved | Display the current revision |
| Offline | Keep the draft available |
| Revision conflict | Ask for a content review |

:::info Try it
Change the language of a code block or click the diagram to edit its source.
:::
