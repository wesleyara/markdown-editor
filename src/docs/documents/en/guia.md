---
title: Editor guide
subtitle: A tour of blocks, shortcuts, and editing modes
author: Product Team
date: 2026-12-29
tags: [editor, markdown]
status: draft
version: 2.0
---

# Write and see the result as you work

Your document is **Markdown** and renders *while you type*. Click a formatted span to inspect its markers. Try `inline code`, <u>underlining</u>, <mark>highlighting</mark>, or ~~strikethrough~~.

Type `/` on an empty line to insert a block. Select a word and press <kbd>Ctrl</kbd> + <kbd>D</kbd> to select its next occurrence. See [md-editor-v3](https://github.com/imzbf/md-editor-v3) and task #128.

## Lists

- Draft the proposal
  - Gather requirements
  - Review with the team
- Publish the final version

1. First step
2. Second step

- [x] Unify the plugins
- [ ] Review the themes
- [ ] Integrate the editor

## Callouts

:::tip Tip
You can edit callouts in place and use **formatting** inside them.
:::

:::warn Note
Documents using the older `!!!` syntax still work.
:::

> Keep the focus on what you are writing.

## Code and data

```ts
interface Greeting { name: string }

export function hello({ name }: Greeting): string {
  return `Hello, ${name}!`
}
```

| Plan | Users | Price |
| :--- | ---: | ---: |
| Starter | 5 | R$ 0 |
| Team | 25 | R$ 90 |

```mermaid
flowchart LR
  A[Write] --> B{Ready?}
  B -->|yes| C[Publish]
  B -->|no| A
```

The inline formula is $E = mc^2$. Here is a displayed equation:

$$
\int_0^1 x^2 \, dx = \frac{1}{3}
$$

![Sample image](/sample.svg)

---

<details>
<summary>Collapsible block</summary>

This content appears when the block is open.

</details>
