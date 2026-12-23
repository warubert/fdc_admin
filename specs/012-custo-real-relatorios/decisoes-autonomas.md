# Decisões autônomas — Etapa 14 (Custo real e relatórios)

Decisões tomadas sem consulta ao usuário depois do clarify, com fase, contexto, opções, escolha e justificativa.

## D1 — Plan: limite de 366 dias inclusivos e período padrão de 30 dias
- **Fase**: plan (R4)
- **Contexto**: o contrato diz "at most 366 days" sem dizer se conta os dois extremos.
- **Opções**: diferença ≤ 366; diferença ≤ 365 (inclusivo); sem validação no cliente.
- **Escolha**: `fim − início + 1 ≤ 366`, conferido no backend (`ReportPeriod::new`, `MAX_REPORT_DAYS = 366`, inclusive). Período padrão: últimos 30 dias inclusivos até hoje (UTC).
- **Justificativa**: igual à regra do backend: o painel não manda pedidos que o backend recusaria nem recusa pedidos que ele aceitaria.

## D2 — Plan: 50 linhas por página com o `total` da API
- **Fase**: plan (R5)
- **Opções**: 25 (padrão das listas de custeio); 50 (padrão do contrato); 100 (máximo).
- **Escolha**: 50, com página limitada a `ceil(total/50)` e deslocamento ≤ 10.000; página além do total é corrigida uma única vez.
- **Justificativa**: padrão documentado do `ReportLimit`; tabelas legíveis em 320 px; aceite "paginação limitada".

## D3 — Plan: portas novas em vez de estender as existentes
- **Fase**: plan (R2)
- **Escolha**: `ActualCostGateway` (costing) e `OutputReportGateway` (production), injetados em `CostingDeps`/`ProductionDeps`.
- **Justificativa**: casos novos não alteram comportamento nem fakes existentes (SOLID/ISP); cada relatório fica no domínio dono no backend.

## D4 — Plan: `not_started` como código de conflito, não como novo `kind`
- **Fase**: plan (R10)
- **Escolha**: `{ kind: 'conflict', code: 'not_started' }`, exibido como estado informativo.
- **Justificativa**: não altera `CatalogErrorKind`, que é compartilhado por todos os domínios; segue o padrão dos códigos refinados de `409`.

## D5 — Plan: valores do custo real com as casas que a API envia
- **Fase**: plan (R8)
- **Contexto**: valores do custo real são BRL, mas chegam com até seis casas (linhas arredondadas a 6, ADR-022).
- **Opções**: cortar em duas casas; mostrar as casas recebidas.
- **Escolha**: `formatMoney`, que completa até duas casas e preserva as demais (como o custo estimado da etapa 12, "R$ 87,087500").
- **Justificativa**: Princípio V (sem arredondamento no cliente) e consistência com a etapa 12.

## D6 — Plan: percentual nulo diferenciado pelo padrão zero
- **Fase**: plan (R8)
- **Escolha**: "Sem percentual" quando o padrão do componente é zero exato (regex, sem ponto flutuante); "Indisponível" nos demais nulos.
- **Justificativa**: ADR-022 documenta as duas causas de nulo; mostrar a causa evita confundir "não calculável" com "falta custo".

## D7 — Plan: SKU só para a variante do contexto
- **Fase**: plan (R7)
- **Escolha**: com `?produto&variante` e `catalog.products.read`, carrega o produto pelas rotas existentes e mostra o SKU só nas linhas daquela variante; demais linhas "Variante sem identificação".
- **Justificativa**: clarify Q1/Q4; nenhuma varredura de catálogo nem endpoint presumido.

## D8 — Plan: trabalho na `main`, sem branch
- **Fase**: plan
- **Contexto**: a etapa anterior usou `feat/producao`, mas as regras do projeto proíbem criar branch sem pedido explícito.
- **Escolha**: artefatos e código na árvore de trabalho da `main`, sem commit; a branch/PR fica para o usuário.
- **Justificativa**: AGENTS.md e constituição ("não criar branch sem solicitação explícita").

## D9 — Analyze rodada 1: `429` por convenção de cada domínio
- **Fase**: analyze
- **Contexto**: nenhuma das cinco rotas documenta `429`; o research deixava o tratamento condicional.
- **Opções**: unificar; seguir a convenção de cada domínio.
- **Escolha**: custeio → `unexpected` (como `costingHttp`); relatório de produção → indisponível com `rateLimited` e `retryAfter` (como `productionHttp`, D8 da etapa 13).
- **Justificativa**: não altera as convenções existentes nem tipos compartilhados (Princípio VII).

## D10 — Analyze rodada 1: hook do SKU no domínio `catalog`
- **Fase**: analyze
- **Contexto**: o plano deixava em aberto "shared ou costing/ui"; em `costing/ui`, o relatório de produção dependeria da UI de custos.
- **Escolha**: `frontend/src/catalog/ui/useContextVariantSku.ts`.
- **Justificativa**: o catálogo é dono da variante; evita dependência entre `production` e `costing` na UI (DDD).

## D11 — Analyze rodada 1: 50 linhas por página também no spec
- **Fase**: analyze
- **Contexto**: o spec falava em "no máximo 100 por página (padrão do painel)" e o plano fixa 50.
- **Escolha**: spec alinhado a 50 (padrão do contrato), com o máximo de 100 e o deslocamento máximo de 10.000 citados.
- **Justificativa**: coerência entre artefatos; D2.

## D12 — Implement: percentual com variação nula
- **Fase**: implement
- **Contexto**: o spec separa "Indisponível" (componente indisponível/zero peças) de "Sem percentual" (padrão zero); com variação nula **e** padrão zero as duas causas coincidem.
- **Opções**: "Sem percentual"; "Indisponível".
- **Escolha**: "Indisponível" quando a variação é nula (`percentText` recebe a variação).
- **Justificativa**: não sugere que o valor existe; o backend devolve percentual nulo nos dois casos.

## D13 — Implement: estado "carregado" dos slices é `ready`
- **Fase**: implement
- **Contexto**: o data-model citava `succeeded`; o projeto usa `Loadable` com `ready`.
- **Escolha**: `ready`.
- **Justificativa**: consistência com os slices existentes.

## D14 — Implement: `404` do relatório de produção é erro inesperado
- **Fase**: implement
- **Contexto**: o contrato de `GET /production/reports/output` não documenta `404`; o mapa de produção traduz `404` em `not_found`, e um teste existente cobria todas as operações.
- **Escolha**: `unexpected` para essa operação, com a exceção explícita no teste.
- **Justificativa**: contrato da etapa (report-gateways); nenhum teste removido ou enfraquecido.

## D15 — Implement: apoios compartilhados além da lista do plano
- **Fase**: implement
- **Contexto**: os três relatórios repetiriam endereço, estado por consulta e estados de tela.
- **Escolha**: `shared/domain/reportQueryString.ts`, `shared/state/reportEntry.ts`, `shared/ui/ReportResults.tsx` e `costing/ui/CostQueryState.tsx`; no relatório de produção a coluna se chama "Dia (UTC)" (R9); a checagem de `costing.read` da subpágina "Custo" fica antes da moldura da ordem.
- **Justificativa**: evita duplicação sem novo comportamento; sem permissão, nenhuma requisição.

## D16 — Implement: taxa em linha de material
- **Fase**: implement (roteiro manual)
- **Contexto**: o backend nunca devolve taxa em linhas de consumo/perda; a tela mostrava "Indisponível", como se faltasse um dado.
- **Opções**: manter "Indisponível"; mostrar "—".
- **Escolha**: "—" quando a linha não tem horas nem taxa; lançamento de horas sem taxa continua "Indisponível". Teste novo escrito antes da correção.
- **Justificativa**: "Indisponível" é reservado a valor que deveria existir; o contrato já usa "—" para campo que não se aplica.
