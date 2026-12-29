## Repita uma ação em vários pontos

Abra **Plano de lançamento**, selecione a palavra `pendente` e pressione Ctrl+D para adicionar outras ocorrências à seleção. Use Ctrl+Shift+L para selecionar todas as ocorrências de uma vez.

## Use referências do seu aplicativo

```ts
import { referencesPlugin } from '@/components/MarkdownEditor'

const plugins = [referencesPlugin({ href: id => '/cards/' + id })]
```

Passe o mesmo plugin ao editor e ao visualizador para renderizar `#128` como link nos dois componentes.

## Compartilhe o resultado

Abra **Relatório de métricas**, confira as fórmulas no Preview e use **Exportar PDF** para abrir o diálogo de impressão. Para integração sem toolbar, experimente o exemplo de [MarkdownView](#docs/referencia).
