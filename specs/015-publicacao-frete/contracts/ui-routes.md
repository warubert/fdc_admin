# Contrato de interface: rotas, textos e comportamento

## Navegação (`identity/domain/navigation.ts`)

Ordem: Visão geral, Categorias, Produtos, Materiais, **Vitrine** (`/vitrine`,
`storefront.content.read`, ícone `Store`), **Frete** (`/frete`, `shipping.read`, ícone `Truck`),
Equipe. Os links do menu chamam `confirmDiscard()` antes de navegar (research R5).

| Papel | Vitrine | Publicar/Retirar | Frete | Editar frete |
| --- | --- | --- | --- | --- |
| owner | sim | sim | sim | sim |
| administrator | sim | sim | sim | sim |
| catalog_manager | sim | sim | não | não |
| customer_manager | não | não | não | não |
| auditor | sim | não | sim | não (leitura) |
| inventory_manager | não | não | não | não |

## Seção "Vitrine" em `/produtos/{id}`

Renderizada só com `storefront.content.read`, depois do cabeçalho do produto e antes das fotos.
Título de seção `h2` "Vitrine".

| Estado | Texto | Ações (com `storefront.content.manage`) |
| --- | --- | --- |
| carregando | "Carregando o estado na vitrine…" | — |
| não publicado, ativo | "Não publicado" + "O produto não aparece na loja pública." | "Publicar na vitrine" |
| não publicado, não ativo | "Não publicado" + "Só um produto ativo pode ser publicado." | — |
| publicado e visível | "Publicado e visível" + "Publicado em {dd/mm/aaaa hh:mm}." | "Retirar da vitrine" |
| publicado e oculto | "Publicado, mas oculto na loja" + "O produto não está ativo no catálogo; volta a aparecer quando for ativado." + data | "Retirar da vitrine" |
| erro de leitura | mensagem do erro + "Tentar novamente" | — |

- Publicar: botão com `aria-busy` e desabilitado durante o envio; sucesso → status da página
  "Produto publicado na vitrine.".
- Retirar: `UnpublishDialog` — título "Retirar da vitrine?", texto "{nome} deixa de aparecer na
  loja pública. Você pode publicá-lo de novo depois.", botões "Cancelar" e "Retirar"; sucesso →
  "Produto retirado da vitrine.".
- Mensagens de erro (`storefrontMessages.ts`):
  - `product_not_publishable`: "Só um produto ativo pode ser publicado. O estado foi atualizado."
  - `invalid_transition` (retirar): "O produto já não estava publicado. O estado foi atualizado."
  - `not_found`: "Produto não encontrado."; `forbidden`: "Você não tem permissão para esta ação.";
    `unavailable`/`network`: "Serviço indisponível. Tente novamente em instantes.";
    `unexpected`/`validation`: "Não foi possível concluir. Tente novamente."
- A seção relê o estado quando `catalogStatus` do produto muda (ativar/arquivar/reativar).

## `/vitrine` — Produtos publicados

- `h1` "Vitrine"; `h2` "Produtos publicados"; texto do total: "1 produto publicado" / "N produtos
  publicados".
- Lista (tabela em telas largas, cartões em 360 px) com: nome (link para `/produtos/{id}`), estado
  no catálogo ("Rascunho", "Ativo", "Arquivado"), "Visível"/"Oculto", "Publicado em".
- Vazia: "Nenhum produto publicado. A loja pública não mostra nenhum produto; publique-os pela
  página de cada produto."
- Paginação: 25 por página, `?pagina=N`, `ListPagination`.
- Sem `storefront.content.read`: `AccessDenied`, sem consulta. Troca de loja: relê a página 1.

## `/frete` — Frete

- `h1` "Frete"; texto de apoio: "Regras usadas pela loja pública para cotar a entrega. O prazo é
  uma estimativa em dias corridos.".
- Última atualização: "Atualizado em {dd/mm/aaaa hh:mm}." quando `updatedAt` não for nulo.
- Sem regiões (leitura): "Nenhuma região configurada. A loja pública não entrega em nenhum CEP."
- **Leitura** (`shipping.read` sem `shipping.manage`): dias de preparo; por região: nome, "CEP
  {00000-000} a {00000-000}", e por modalidade: nome, tarifa ("R$ 15,00"), "Frete grátis a partir
  de R$ X" ou "Sem frete grátis", "{min} a {max} dias" (ou "{n} dias" quando iguais).
- **Formulário** (`shipping.manage`):
  - "Dias de preparo" (0 a 30).
  - Cada região num `fieldset` com legenda "Região {n}": "Nome", "CEP inicial", "CEP final",
    modalidades, "Remover região", "Adicionar modalidade" (oculto/desabilitado com 5).
  - Cada modalidade: "Nome", "Tarifa (R$)", "Frete grátis a partir de (R$)" (opcional, dica "Em
    branco: sem frete grátis"), "Prazo mínimo (dias)", "Prazo máximo (dias)", "Remover
    modalidade" (ausente quando é a única).
  - "Adicionar região" (desabilitado com 200 regiões); "Salvar" (com `aria-busy` durante o envio).
  - Erros no campo com `aria-invalid` e `aria-describedby`; ao falhar a validação, o foco vai ao
    primeiro campo inválido e um resumo `role="alert"` diz "Corrija os campos destacados.".
  - Sobreposição no campo da faixa (CEP inicial e final da região): "A faixa se sobrepõe à da
    região {nomes}."
  - Sucesso: status "Frete salvo."; o formulário reinicia com a resposta.
  - Erros do servidor (resumo `role="alert"`, formulário preservado):
    `shipping_regions_overlap`: "Há faixas de CEP sobrepostas. Confira as regiões e tente de
    novo."; `validation` sem código: "O servidor recusou a configuração. Confira os valores e
    tente de novo."; `payload_too_large`: "A configuração é grande demais para ser salva.";
    `forbidden`, `unavailable`, `network`, `unexpected` como na seção da vitrine.
  - Alterações não salvas: `useUnsavedChanges` + `beforeunload`.
- Sem `shipping.read`: `AccessDenied`, sem consulta. Troca de loja: descarta e relê.
- Mensagens de validação local (`shippingMessages.ts`): "Informe {campo}.", "Use um número
  inteiro.", "Use um valor de 0 a 30." / "de 0 a 60.", "Use até 80 caracteres." / "60",
  "Já existe uma região com esse nome.", "Já existe uma modalidade com esse nome nesta região.",
  "Use um CEP com 8 dígitos.", "O CEP inicial deve ser menor ou igual ao final.", "O prazo mínimo
  deve ser menor ou igual ao máximo.", "Use até duas casas decimais.", "Use um valor até R$
  9.999.999,99.", "Use um valor válido em reais."
