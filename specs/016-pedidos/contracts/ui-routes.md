# Contrato de interface: rotas e telas

## Menu

- Área "Pedidos" (`id: 'orders'`, `href: '/pedidos'`, `requiredPermission: 'sales.orders.read'`),
  entre "Frete" e "Equipe"; ícone `ShoppingBag` (lucide-react) em `AREA_ICONS`.

## `/pedidos` — `OrdersScreen`

- Sem `sales.orders.read`: `AccessDenied`, nenhuma consulta.
- Título "Pedidos" (eyebrow "VENDAS").
- Formulário de filtros (rótulos): "Estado do pedido" (select: Todos + 4 estados), "Atendimento"
  (select: Todos + 4), "Criado de" e "até" (`type="date"`), "Número" (`inputmode="numeric"`),
  botões "Filtrar" e "Limpar". Erros no campo (`aria-invalid` + mensagem): data final anterior à
  inicial, data inválida, número inválido.
- Filtro de cliente ativo (só via endereço `cliente=`): etiqueta "Cliente selecionado" com botão
  "Remover filtro de cliente".
- Tabela (cartões em tela pequena, `data-label`): "Número" (link "Pedido nº N" para o detalhe),
  "Criado em", "Contato", "Itens", "Total", "Pedido", "Pagamento", "Atendimento".
- Estados: "Carregando pedidos…" (`role=status`); erro com "Tentar de novo" (`role=alert`); vazio
  sem filtros "Nenhum pedido ainda."; vazio com filtros "Nenhum pedido encontrado com esses
  filtros."; página além do fim "Não há mais pedidos."; paginação "Página anterior"/"Próxima
  página" com `pagina` no endereço.

## `/pedidos/[pedidoId]` — `OrderDetailScreen`

- Sem `sales.orders.read`: `AccessDenied`. `404`: "Pedido não encontrado." com link "Voltar aos
  pedidos". Erro: mensagem e "Tentar de novo".
- Cabeçalho: "Pedido nº N", link "Voltar aos pedidos", três rótulos: "Pedido: …", "Pagamento: …",
  "Atendimento: …".
- Seções (`<section aria-labelledby>`): "Resumo" (criado em, prazo de pagamento enquanto houver,
  confirmado em, cancelado em, motivo e observação do cancelamento), "Itens" (tabela: Produto,
  Variante, SKU, Opções, Qtd., Preço unitário, Subtotal, Desconto, Total, Altura), "Totais"
  (Subtotal, Desconto, Frete, Total; cupom "Cupom CÓDIGO"), "Contato" (nome, e-mail, telefone),
  "Entrega" (endereço completo; modalidade, valor, "Previsão: de D1 a D2"), "Expedição"
  (transportadora, código, situação, expedido em; lista ordenada de eventos com tipo, instante,
  descrição, transportadora/código).
- Com cliente: link "Ver pedidos deste cliente" → `/pedidos?cliente={customerId}`.
- Ações (só com `sales.orders.manage` e conforme `canOffer*`): "Confirmar pedido", "Cancelar
  pedido", "Expedir pedido", "Acrescentar evento". Botões desabilitados durante uma ação ou
  durante a espera de `429`.
- Mensagem de resultado da ação em região `role=status`/`role=alert` acima das seções.

## Diálogos

- `ConfirmOrderDialog`: título "Confirmar pedido nº N"; texto "A loja aceita o pedido e o estoque
  fica reservado até a expedição. Esta ação não registra pagamento: o pagamento continua
  pendente."; botões "Confirmar" e "Voltar".
- `CancelOrderDialog`: "Motivo" (radio ou select com os 5 motivos da loja), "Observação" (textarea,
  obrigatória só com "Outro", contador até 500); botões "Cancelar pedido" e "Voltar".
- `ShipOrderDialog`: "Transportadora", "Código de rastreio", "Expedido em" (`datetime-local`,
  valor inicial agora); texto "Expedir baixa o estoque de todos os itens."; botões "Expedir" e
  "Voltar".
- `ShipmentEventDialog`: "Tipo" (6 tipos acrescentáveis), "Quando" (`datetime-local`, agora),
  "Descrição" (com o aviso "O comprador vê esta descrição."), e só com "Correção de transportadora
  ou código": "Transportadora" e "Código de rastreio"; botões "Acrescentar" e "Voltar".
- Diálogos com dados digitados usam a confirmação de descarte ao fechar (padrão `UnsavedChanges`
  quando há texto); erros do servidor aparecem dentro do diálogo, que continua aberto com os dados.

## Mensagens (orders/ui/orderMessages.ts)

| Erro | Mensagem |
| --- | --- |
| `conflict` + `order_transition_not_allowed` | "O estado atual do pedido não permite esta operação. O pedido foi atualizado." |
| `conflict` + `insufficient_stock` | "Falta estoque para expedir todos os itens. Nada foi baixado." |
| `conflict` + `shipment_closed` | "A expedição já foi encerrada (entregue ou devolvida). O pedido foi atualizado." |
| `conflict` + `idempotency_key_conflict` | "Este envio já foi usado com outros dados. Revise e envie de novo." |
| `conflict` sem código | "O pedido mudou. Atualize e tente de novo." |
| `validation` | "Os dados foram recusados. Confira os campos (instantes não podem ser futuros nem anteriores ao permitido)." |
| `not_found` | "Pedido não encontrado." |
| `forbidden` | "Você não tem permissão para esta operação." |
| `unavailable` com `retryAfterSeconds` | "Muitas requisições. Tente de novo em N s." |
| `unavailable` | "Serviço indisponível. Tente de novo." |
| `network` (ação) | "Não foi possível confirmar o resultado." (+ releitura ou "Tentar de novo" com a mesma chave) |
| `unexpected` | "Ocorreu um erro inesperado." |

## Sino (`notifications/ui/NotificationBell.tsx`, no cabeçalho do `AdminShell`)

- Só com `notifications.read`. Botão `aria-label="Avisos de pedidos"` +
  `aria-expanded`; contador visível com texto acessível "N avisos não lidos".
- Painel (`role="region"`, `aria-label="Avisos de pedidos"`): "Carregando avisos…"; erro "Não foi
  possível carregar os avisos." + "Tentar de novo"; vazio "Nenhum aviso de pedido."; itens com
  título ("Pedido novo"/"Pedido cancelado"), "nº N", data, marca de não lido. Com
  `sales.orders.read`, cada item é um link para `/pedidos/{orderId}`; sem, um botão que só marca
  como lido. Escape fecha e devolve o foco ao sino. Navegar respeita `UnsavedChanges`.

## Histórico do estoque

- `StockMovementsTable`: na coluna "Motivo", "Venda" com `orderId` e `canReadOrders` vira link
  "Venda (pedido)" com `aria-label="Venda, ver pedido"` para `/pedidos/{orderId}`.
