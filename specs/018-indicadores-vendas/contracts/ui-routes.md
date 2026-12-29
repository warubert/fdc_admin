# Contrato de interface: área "Indicadores"

## Rota

`/indicadores` → `app/(painel)/indicadores/page.tsx` monta `SalesMetricsScreen` dentro de
`Suspense` (por `useSearchParams`), como `/pedidos`.

Parâmetros: `de`, `ate` (`AAAA-MM-DD`, fuso da loja), `produtos` (1–50; omitido quando 10). Ver
[data-model](../data-model.md#metricsquery-domainmetricsqueryts).

## Menu

Item "Indicadores" logo após "Pedidos", ícone `ChartColumn`, só com `sales.orders.read`
(`navigationAreas`). Ativo em `/indicadores`.

## Estrutura da página (de cima para baixo)

1. Cabeçalho: eyebrow "VENDAS", título "Indicadores".
2. Aviso (texto fixo, sempre visível): "Venda é pedido confirmado, expedido ou não. O dia do pedido
   é o da criação. O pagamento é feito fora da plataforma: estes números não indicam dinheiro
   recebido."
3. Formulário de período (`ReportPeriodForm`, legenda "Datas no fuso da loja; período de até 366
   dias.", `apiError` para o `422`) e o seletor "Produtos na lista" (5, 10, 20, 50 + valor do
   endereço).
4. Linha do período consultado: "Período: 01/12/2026 a 30/12/2026 · Fuso: America/Sao_Paulo"
   (datas do servidor com `formatDateText` de `shared/domain/dateText.ts`, sem `Date` nem
   conversão de fuso; `from`/`to`/`timezone` da resposta).
5. **Resumo** (`<section aria-labelledby>` "Resumo"): lista de definição com "Vendas (pedidos
   confirmados)" (inteiro), "Total das vendas", "Subtotal dos itens", "Descontos", "Frete dos
   pedidos" (`formatMoney`) e "Ticket médio" (`formatMoney` ou "Sem vendas no período").
   Sem vendas: parágrafo `role="status"` "Nenhuma venda no período." acima dos números.
6. **Pedidos por estado**: tabela Estado | Pedidos | Total, quatro linhas com
   `ORDER_STATUS_LABELS`, na ordem do servidor.
7. **Evolução diária**: tabela Data | Vendas | Total | (coluna da barra, cabeçalho visualmente
   oculto "Proporção do total"), uma linha por dia (`formatDateText`, `dd/mm/aaaa`); barra
   `aria-hidden`.
8. **Produtos mais vendidos**: tabela Produto | Unidades | Valor dos itens; nome como link para
   `/produtos/{id}` só com `product_id` e `catalog.products.read`. Sem itens: "Nenhum produto
   vendido no período."

## Estados

| Situação | Exibição |
| --- | --- |
| sem `sales.orders.read` | `AccessDenied`, nenhuma consulta |
| troca de loja em andamento | nada consultado; ao concluir, tela remontada |
| carregando | `role="status"` "Carregando indicadores…"; blocos 4–8 ocultos |
| período recusado no formulário | erro no campo, sem consulta |
| `422` | mensagem no topo do formulário (R9), datas mantidas, blocos 4–8 ocultos |
| `403` | `AccessDenied` |
| `429` | "Muitas requisições. Tente de novo em N s." + "Tentar de novo" desabilitado até a espera |
| `503` / rede / inesperado / fora do contrato | mensagem (R9) + "Tentar de novo" |
| pronto sem vendas | zeros, "Sem vendas no período" no ticket médio, quatro estados, todos os dias, "Nenhum produto vendido no período." |

## Textos proibidos

Nenhum texto da página contém, como palavra inteira, "recebido(a/s)", "pago(a/s)",
"faturado(a/s)", "faturamento", "receita(s)", "arrecadado(a/s)", "arrecadação" ou "lucro(s)",
exceto a negação no aviso do item 2 (research R8). "Aguardando pagamento" é permitido.

## Tela pequena

A 360 px: o formulário quebra em linhas; o resumo vira uma coluna; as tabelas cabem na largura
(textos curtos, números alinhados à direita, barra encolhe); a página não rola na horizontal.
