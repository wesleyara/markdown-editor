Use `allPlugins()` para habilitar capa, callouts, tabelas, templates e outras ferramentas. Passe `{ exclude: ["templates"] }` para excluir um plugin.

Veja como [criar extensões](#docs/estender).

## Ferramentas disponíveis

| Ferramenta | Como experimentar |
| --- | --- |
| Capa | Insira os campos de título, autoria, versão e tags pelo menu Inserir. |
| Callouts | Insira um destaque e confira a renderização nos três modos. |
| Editor de tabela | Insira uma tabela e clique nela para abrir o editor visual. |
| Blocos extras | Experimente o bloco recolhível e o marca-texto. |
| Transformar texto | Selecione uma frase e aplique a transformação na barra de ferramentas. |
| Emoji e data | Use o menu Inserir para procurar um emoji ou inserir a data. |
| Modelos | Insira uma estrutura pronta no documento. |
| Copiar Markdown e PDF | Use o menu de ferramentas para copiar o texto ou abrir a visualização de impressão. |

## Configure por instância

Passe os plugins em `:plugins`. Use `plugins-placement="toolbar"` para colocá-los diretamente na barra. A POC permite ativar e desativar cada ferramenta no painel **Plugins**.
