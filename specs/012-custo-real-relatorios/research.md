# Research: Custo real e relatórios (Etapa 14)

Todas as incógnitas do Technical Context resolvidas abaixo. Fontes: contratos de custeio v1.1.0 e
produção (`reports/output`), ADR-022 ("Custo real e variação"), ADR-023 (relatório de produção),
código do backend irmão (`../fdc_backend`, `src/resources.rs` e `src/costing/actual.rs`), specs
010 e 011 e o código existente em `frontend/src/costing` e `frontend/src/production`.

## R1 — Contratos e tipos gerados

- **Decision**: nenhuma alteração de contrato. Os tipos gerados `src/api/generated/costing.ts` e
  `src/api/generated/production.ts` já contêm `actual-cost`, `variance`,
  `reports/production-orders`, `reports/variants` e `reports/output` (conferido por busca). O
  `api:generate` deve continuar regenerando-os byte a byte.
- **Rationale**: Princípio II; evita diff em tipos gerados.
- **Alternatives**: regenerar e versionar de novo — desnecessário, sem diferença.

## R2 — Fronteiras: onde mora cada coisa

- **Decision**: custo real, variação e os dois relatórios de custo ficam no domínio `costing`
  (dono no backend é o Costing, ADR-022): nova porta `ActualCostGateway` (quatro consultas). O
  relatório de produção fica no domínio `production` (dono é o Production, ADR-023): nova porta
  `OutputReportGateway` (uma consulta). Portas novas e separadas, sem alterar
  `VariantCostGateway`/`OverheadRateGateway`/`ProductionGateway` existentes (SOLID: casos novos não
  alteram comportamento existente; fakes atuais não mudam).
- **Rationale**: Princípio VIII (DDD por contexto do backend; ISP).
- **Alternatives**: estender as portas existentes — obrigaria a alterar todos os fakes e testes.

## R3 — Estado

- **Decision**: dois slices novos:
  - `actualCosts` (costing): por `orderId`, duas entradas carregáveis — `actualCost` e `variance`
    — cada uma `{ status: idle|loading|succeeded|failed, value, error, requestId }`, com
    `not_started` representado pelo erro `{ kind: 'conflict', code: 'not_started' }` e exibido como
    estado informativo (não como falha genérica).
  - `costReports` (costing) e `outputReports` (production): uma entrada carregável por relatório
    (`orders`, `variants` / `output`) com a chave da consulta (`queryKey` = período + variante +
    página) e a página (`items`, `limit`, `offset`, `total`).
  Todos limpos em `tenantContextReset` e `sessionEnded`; respostas com `requestId` obsoleto ou
  `queryKey` diferente da atual são ignoradas.
- **Rationale**: ADR-013 e padrão das etapas 12–13 (dados da API em slice por domínio para o
  descarte na troca de loja ser central e testável). Formulário do período fica em estado local.
- **Alternatives**: estado local na tela — repetiria a lógica de descarte por tela e fugiria do
  padrão dos slices `variantCosts`/`productionOrders`.

## R4 — Período dos relatórios

- **Decision**: domínio puro `reportPeriod.ts`: datas `AAAA-MM-DD` válidas (calendário real),
  início ≤ fim, e no máximo **366 dias inclusivos** (`fim − início + 1 ≤ 366`), exatamente a regra
  do backend (`ReportPeriod::new`, `MAX_REPORT_DAYS = 366`, inclusive). Padrão ao abrir sem
  parâmetros: os últimos 30 dias inclusivos até hoje em UTC (`início = hoje − 29`). Datas fora do
  formato na URL → período padrão com correção do endereço (`router.replace`), como
  `parsePageParam`. O cálculo de dias usa aritmética inteira de calendário (dias desde a época),
  sem `Date` com fuso local; "hoje" é a data UTC.
- **Rationale**: FR-012; não enviar o que o backend recusa nem recusar o que ele aceita.
- **Alternatives**: 365 dias de diferença (mais restritivo); sem validação no cliente.

## R5 — Paginação dos relatórios

- **Decision**: tamanho de página fixo de **50** (padrão do contrato, `ReportLimit` 1–100),
  `offset = (página − 1) × 50`, com o `total` devolvido pela API: há próxima quando
  `offset + items.length < total`; a página é limitada a `ceil(total / 50)` — se a página da URL
  passar do total (dados mudaram), a tela substitui o endereço pela última página válida **uma
  vez** (sem laço). Deslocamento nunca passa de 10.000 (`MAX_LIST_OFFSET`, máximo do contrato):
  páginas além disso não são pedidas. Função pura `reportPagination.ts`.
- **Rationale**: aceite do plano ("paginação limitada respeitada"), FR-013, SC-004.
- **Alternatives**: 100 por página (tabelas longas em 320 px); `hasNextPage` sem total (o
  contrato dá `total`).

## R6 — Endereços (rotas e parâmetros)

- **Decision**:
  - Subpágina da ordem: `/producao/{ordem}/custo` (`OrderSection` ganha `'custo'`), preservando
    `?produto&variante`.
  - `/custos/relatorios/ordens?de&ate&variante&produto&pagina`
  - `/custos/relatorios/variantes?de&ate&variante&produto&pagina` (aqui `variante`/`produto` só
    destacam a linha com SKU; não filtram, pois o contrato não tem filtro).
  - `/producao/relatorio?de&ate&variante&produto&pagina`
  - `variante` sem `produto` em `ordens`/`relatorio` filtra sem identificar (vindo de "Ver
    ordens"); com ambos, filtra e mostra o SKU do contexto (vindo da página da variante).
  - Parâmetros vazios são omitidos; `pagina` só a partir da 2. Funções puras em
    `costing/ui/costingRoute.ts` e `production/ui/productionRoute.ts`.
- **Rationale**: clarify (Q1–Q4) e FR-018.
- **Alternatives**: área "Relatórios" (rejeitada no clarify).

## R7 — Identificação da variante (SKU)

- **Decision**: hook `catalog/ui/useContextVariantSku.ts` (o catálogo é dono da variante; evita
  que `production` dependa da UI de `costing`). O SKU só aparece quando o endereço traz `produto` e `variante` e o usuário tem
  `catalog.products.read`; é obtido carregando o produto pelo id (rota existente
  `GET /admin/catalog/products/{id}` + variantes, como `useVariantContext`/`loadProduct` +
  `locateVariant` das etapas 11–13). Se a variante não pertencer ao produto, ou a consulta falhar,
  o rótulo é "Variante sem identificação". Nos relatórios, só as linhas cujo `variant_id` é igual
  ao da URL recebem o SKU (e destaque visual + texto "Variante desta página"); as demais mostram
  "Variante sem identificação". Nenhuma varredura do catálogo.
- **Rationale**: clarify Q1/Q4; Princípio II (nenhum endpoint presumido).

## R8 — Formatação de valores

- **Decision**: valores monetários do custo real, variação e relatórios (componentes, totais,
  custo por peça, retrabalho, taxas, padrão, variação) com `formatMoney` de
  `shared/domain/decimalDisplay.ts` — completa até duas casas e **preserva** as seis casas que a
  API envia (ex.: "R$ 87,087500"), sem arredondar; percentuais com `formatPercent`; quantidades e
  horas com `formatDecimalText` (materials) e o símbolo da unidade-base do material quando
  conhecido; minutos de preparação com o formatador de minutos existente (`formatMinutes`); peças
  como inteiros. Nulos: "Indisponível" (componente, total, custo por peça, retrabalho, variação);
  percentual nulo: "Sem percentual" quando o padrão do componente é `"0"`/zero exato (verificado
  por regex de zero decimal, sem ponto flutuante) e "Indisponível" nos demais casos.
  Varredura de proibidos: nenhum `Number(`, `parseFloat`, `parseInt`, `toFixed` ou
  `Intl.NumberFormat` nos módulos novos (fora de testes).
- **Rationale**: Princípio V, FR-019/FR-020, regra das etapas 12–13.

## R9 — Datas

- **Decision**: `frozen_at` e `closed_at` são instantes exibidos no fuso da loja
  (`formatOccurredAt`/`STORE_TIME_ZONE` de `inventory`); `work_date` é data civil (`formatDateText`);
  o `day` do relatório de produção e as datas do período são datas **UTC**, exibidas como data
  civil, com a legenda "Datas em UTC" no formulário e no cabeçalho da tabela.
- **Rationale**: FR-021; restrição "datas: UTC na API, fuso na apresentação".

## R10 — Erros

- **Decision**: mapa de status por operação (como `costingHttp`/`productionHttp`):
  - `getActualCost`/`getVariance`: 401, 403, 404, 409 (`not_started` → `{ kind: 'conflict', code:
    'not_started' }`; outros códigos → `conflict` sem código), 429/503 conforme o mapa comum existente.
  - relatórios: 401, 403, 422 (`validation`), comuns.
  Mensagens próprias em português; mensagens da API nunca exibidas. `401` segue o fluxo existente
  (renova uma vez e repete só `GET`). Sem repetição automática; "Tentar de novo" é ação do
  usuário. `429` não é documentado nessas rotas: no custeio segue a convenção existente de
  `costingHttp` (`429` → `unexpected`, mensagem genérica com "Tentar de novo"); no relatório de
  produção segue a de `productionHttp` (`{ kind: 'unavailable', rateLimited: true, retryAfter }`,
  "Muitas requisições. Aguarde N segundos…", D8 da etapa 13). `503` → `unavailable` com mensagem
  de indisponibilidade e "Tentar de novo" nos dois.
- **Rationale**: FR-003, FR-005, FR-024.

## R11 — Nomes das referências nas linhas e pendências

- **Decision**: material, centro de trabalho e máquina pelos índices já usados na produção
  (`useProductionReferences`/`loadMaterialReferences`, `loadWorkCenterReferences`,
  `loadMachineReferences`); colaborador por `useEmployeeIndex`, consultado só com
  `resources.employees.read`; sem a permissão, "Colaborador oculto". Referência sem nome no índice
  → "Material não identificado", "Máquina não identificada", "Centro não identificado". Pendências:
  `material_without_cost` → material de `reference_id`; `labor_rate_missing` → centro de trabalho
  de `reference_id` + data; `machine_rate_missing` → máquina de `reference_id` + data;
  `overhead_rate_missing` → data, com link para `/custos/overhead` só para quem tem `costing.read`
  (sempre verdadeiro nesta tela). Semântica conferida em `fdc_backend/src/costing/actual.rs`.
  Ids (`source_id`, `movement_id`, `rate_id`) nunca exibidos.
- **Rationale**: FR-007, FR-008, Princípio IV.

## R12 — Permissões

- **Decision**: funções puras:
  - `canSeeActualCost(m) = costing.read ∧ production.read` (subpágina, aba "Custo", consultas);
  - `canReadCostReports(m) = costing.read ∧ production.read` (relatórios de custo e seus cartões
    na página inicial de Custos);
  - `canReadOutputReport(m) = production.read`.
  A área "Custos" continua com sua regra atual; a página inicial `/custos` ganha os cartões dos
  relatórios de custo só com `canReadCostReports`. A lista geral `/producao` ganha o link
  "Relatório de produção". A página de ordens da variante ganha os links filtrados conforme as
  permissões. Sem a permissão, a rota mostra `AccessDenied` e nenhuma consulta é feita.
- **Rationale**: FR-001, FR-002, SC-003.

## R13 — Troca de loja e sessão

- **Decision**: slices limpos em `tenantContextReset`/`sessionEnded`; consultas recebem o
  `signal` do `requestScope`; a subpágina de custo usa a `OrderFrame` existente (volta a
  `/producao` após a troca); as páginas de relatório de custo voltam a `/custos` e a de produção a
  `/producao` após a troca (`useLeftAfterTenantSwitch`/`useLeaveAfterTenantSwitch` existentes).
- **Rationale**: Princípio III, FR-022.

## R14 — Acesso ao padrão congelado

- **Decision**: na variação, link "Ver custo padrão usado" para `standardCostHref(produto,
  variante, standard_cost_id)` somente quando o contexto da variante é coerente com a ordem e o
  usuário pode ver o custo da variante (`canSeeVariantCost`); senão, texto informativo sem link.
- **Rationale**: FR-011; a página do padrão exige produto e variante na rota.
