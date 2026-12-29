# Decisões autônomas — Indicadores de vendas (etapa 23)

Decisões tomadas sem consulta ao usuário depois do clarify (fase, contexto, opções, escolha e
justificativa).

## D1 — Sem branch dedicada (Fase 2)

- **Contexto**: o Spec Kit não tem hook de branch e as regras (constituição, `frontend/AGENTS.md`)
  proíbem criar branch sem pedido explícito.
- **Opções**: criar `feat/etapa-23-indicadores`; seguir na árvore atual (`main`, limpa).
- **Escolha**: seguir na árvore atual, como nas etapas 21 e 22.
- **Justificativa**: branch, commit e PR ficam para o usuário.

## D2 — Módulo próprio `salesMetrics/` com porta separada (Fase 4)

- **Contexto**: os indicadores vêm do contrato de pedidos, mas não operam pedidos.
- **Opções**: acrescentar `getSalesMetrics` ao `OrdersGateway`; módulo próprio com porta própria.
- **Escolha**: módulo `frontend/src/salesMetrics/` com `SalesMetricsGateway` (research R1).
- **Justificativa**: responsabilidade única; não mexe no fake nem nos testes da etapa 21.

## D3 — Slice mínimo `salesMetrics` em vez de estado local (Fase 4)

- **Contexto**: a constituição pede estado de tela no componente, mas os domínios da Parte 2 guardam
  os dados lidos num slice por domínio e usam `useLoad`.
- **Opções**: estado local com mecanismo próprio de carga/descarte; slice `{ key, data }` zerado na
  troca de loja.
- **Escolha**: slice mínimo (research R2); período e quantidade ficam no endereço, não no store.
- **Justificativa**: segue o padrão existente e torna o isolamento de loja testável como reducer.

## D4 — Endereço: período bem formado mas recusado não é substituído (Fase 6)

- **Contexto**: o spec dizia que valores inválidos no endereço viram os padrões; o desenho mostrava
  erro para período invertido ou maior que 366 dias.
- **Opções**: substituir pelo padrão; manter as datas e mostrar o erro do formulário sem consultar.
- **Escolha**: datas ausentes ou mal formadas → padrão; bem formadas mas recusadas → erro no
  formulário, sem consulta (FR-002 ajustado). `produtos` mal formado (ex.: `07`) ou fora de 1–50 → 10.
- **Justificativa**: não descarta silenciosamente o que o usuário escreveu; mesmo comportamento dos
  relatórios existentes (`useReportQuery`).

## D5 — Termos proibidos procurados como palavras inteiras (Fase 6)

- **Contexto**: buscar "paga" como trecho casaria com "Aguardando pagamento", rótulo obrigatório.
- **Opções**: trocar o rótulo do estado; buscar palavras inteiras.
- **Escolha**: expressão de palavras inteiras (research R8); "pagamento" é permitido por nomear o
  estado e o aviso.
- **Justificativa**: mantém os rótulos da etapa 21 e uma verificação que ainda pode falhar.

## D6 — Seletor de produtos com 5, 10, 20 e 50 (Fase 4)

- **Contexto**: o contrato aceita de 1 a 50; o spec pede a escolha nessa faixa.
- **Opções**: campo numérico com validação; `select` com valores fixos.
- **Escolha**: `select` com 5/10/20/50, acrescentando o valor do endereço quando ele é válido mas não
  está na lista (research R11).
- **Justificativa**: mais simples, sem estado de erro extra, sem perder um valor válido do endereço.

## D7 — Fuso de "hoje" e formato das datas (Fase 4)

- **Contexto**: o contrato de identidade não expõe o fuso da loja.
- **Escolha**: "hoje" calculado em `America/Sao_Paulo` (`STORE_TIME_ZONE`, como na etapa 21) por
  `storeDate`; o fuso devolvido pela API é o exibido; datas exibidas com `formatDateText` (sem `Date`).
- **Justificativa**: mesma premissa da etapa 21; evita erro de dia entre 21h e 0h.

## Analyze

- Rodada 1: 7 itens (0C/2H/3M/2L), todos corrigidos. Rodada 2: 1 LOW (formatação), corrigido.
  Nenhum LOW pendente.

## D8 — `requestId` no slice `salesMetrics` (implement)

- **Contexto**: o data-model previa `{ key, data }`; com duas consultas em voo, a resposta atrasada
  da anterior gravaria por cima e a tela ficaria sem números.
- **Opções**: gravar qualquer `fulfilled`; guardar o `requestId` da consulta mais recente.
- **Escolha**: `{ key, data, requestId }`; `fulfilled` de outra consulta é ignorado (com teste).
- **Justificativa**: mesmo mecanismo do slice `orders`; `selectSalesMetrics` não muda.

## D9 — Período padrão também vai para o endereço (implement)

- **Contexto**: o data-model marca `normalized` só quando `de`/`ate` foram informados, mas FR-002,
  T020 e o quickstart pedem o período no endereço.
- **Escolha**: `parseMetricsParams` segue o data-model; a tela também faz `router.replace` quando o
  endereço não tem datas. A consulta não se repete, porque a chave é a mesma.
- **Justificativa**: atende os dois documentos sem mudar o domínio.

## D10 — Tabelas próprias, textos e testes existentes (implement)

- **Contexto**: o contrato de interface pede números à direita e tabelas que caibam em 360 px sem
  virar cartões (seriam 366 cartões no diário); `DataTable` alinha tudo à esquerda e vira cartões.
- **Escolha**: tabelas simples com classes em `salesMetrics/ui/metricsStyles.ts`, sem alterar
  `DataTable`; "hoje" lido do relógio do store por `readStoreToday`; testes de navegação, de slices do
  store e o store de gravação adaptados à nova área (nenhuma verificação removida).
- **Justificativa**: menor mudança; "Indicadores" entre "Pedidos" e "Equipe" é o comportamento novo.

## D11 — Link do produto depois de escolher a loja (converge rodada 1, T043)

- **Contexto**: no roteiro, o primeiro link de produto aberto depois de escolher a loja voltava para
  `/produtos`: a marca `listRequired` do catálogo só era limpa pelas telas de produto (PB-001).
- **Opções**: registrar como pendência; mudar a regra no catálogo; limpar a marca na tela de
  indicadores, como `ProductsScreen`.
- **Escolha**: `SalesMetricsScreen` despacha `productListApplied` (com teste).
- **Justificativa**: cumpre FR-008 sem alterar o catálogo. Outras entradas diretas para a página do
  produto fora desta etapa não foram revistas.

## D12 — Ambiente do roteiro manual (implement)

- **Contexto**: backend (`fdc_admin_stage15`) e `next dev` já estavam no ar antes desta fase; só havia
  vendas de um produto.
- **Escolha**: usar os processos existentes sem pará-los (e, por isso, sem apagar `.next/dev` após o
  `npm ci`; o painel recompilou e funcionou); criar pela API pública um pedido fictício de um segundo
  produto e confirmá-lo pela API administrativa (pedido nº 12 da Loja Alfa). Nenhuma conta nova.
- **Justificativa**: não interromper processos de outra origem; massa mínima pedida pelo quickstart.

## D13 — Teste do `429` instável na suíte completa (implement)

- **Contexto**: uma execução de `npm test` mostrou "31 s" no primeiro desenho: o contador existente
  (`useRateLimitCountdown`) usa o instante da montagem até o primeiro tique.
- **Opções**: mudar o contador compartilhado; o teste esperar o valor assentar.
- **Escolha**: `vi.waitFor` com a mesma expressão (30 ou 29 s); o contador não muda.
- **Justificativa**: comportamento anterior e passageiro, fora do escopo; a verificação continua a
  mesma.
