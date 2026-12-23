# Implementation Plan: Custos e valorização do estoque

**Branch**: `feat/custos-valorizacao` | **Date**: 2026-12-21 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/010-custos-valorizacao/spec.md`

## Summary

A página do produto ganha a coluna "Custo" (link "Custo de {SKU}" por variante) e a seção "Custo
do produto" (resumo com faixas, contagens e margens), ambas só com `costing.read`. A página de
custo da variante (`/produtos/{id}/variantes/{vid}/custo`) mostra a estimativa com composição,
pendências e totais, o preço, as margens, o padrão vigente, o histórico de padrões e a ação
"Fixar custo padrão" (`costing.manage`, `Idempotency-Key` por intenção); cada padrão abre em
`.../custo/padroes/{padraoId}` com a composição congelada. A nova área "Custos" do menu leva a
`/custos/estoque` (totais gerais da loja e lista de materiais valorizados) e a `/custos/overhead`
(taxa vigente, histórico, inclusão e cancelamento de taxa futura). As páginas de estoque da
variante e do material ganham, abaixo do histórico atual, a seção "Valorização" (saldo valorizado,
histórico valorizado, valorização inicial e reavaliação). Custos são exibidos com seis casas e BRL
com duas, só completando zeros, sem arredondar; custo ausente aparece como "Indisponível"/"Sem
custo", nunca zero. Dois domínios novos: `frontend/src/costing/` e `frontend/src/valuation/`; tipos
gerados de custeio entram no `api:generate` e na CI.

## Technical Context

**Language/Version**: TypeScript 5.9, Node conforme `.nvmrc`

**Primary Dependencies**: Next.js 16, React 19, Redux Toolkit 2 + react-redux 9, openapi-fetch
com tipos gerados por openapi-typescript (novo `src/api/generated/costing.ts` a partir de
`docs/openapi-admin-costing.yaml` v1.1.0; valorização já em `inventory.ts` v1.3.0; contratos não
mudam), Tailwind CSS v4, lucide-react. Nenhuma dependência nova.

**Storage**: N/A (estado só em memória; ADR-013)

**Testing**: Vitest + Testing Library (jsdom), testes ao lado dos módulos, gateways falsos em
`costing/application/testing/` e `valuation/application/testing/`, utilitários de render com store
e `twoStores` (padrão de `engineering/ui/testing/`) para telas e troca de loja

**Target Platform**: navegador (Admin same-site com a API em `localhost`)

**Project Type**: aplicação web (frontend em `frontend/`)

**Performance Goals**: página de custo carrega custo, histórico de padrões e índices de nomes em
paralelo; conferir custo e fixar padrão em < 2 min a partir do produto (SC-001)

**Constraints**: decimais só como texto (Princípio V; nada de `Number(`, `parseFloat`, `parseInt`,
`toFixed`, `Intl.NumberFormat` em `frontend/src/costing`, `frontend/src/valuation` e
`frontend/src/shared/domain/decimalDisplay.ts`); o cliente nunca soma, recalcula ou arredonda
custos (FR-003); só códigos de erro documentados por operação (Princípio II, R6); nenhuma
repetição automática de escrita; nenhuma consulta de custo sem a permissão (SC-002); 320 px sem
rolagem horizontal; rotas de custo real e relatórios fora (FR-023)

**Scale/Scope**: 2 domínios novos (~45 módulos com testes), 5 rotas novas, alterações pontuais em
~10 módulos existentes

## Constitution Check

_GATE: Must pass before Phase 0 research. Re-check after Phase 1 design._

| Princípio                       | Como o plano cumpre                                                                                                                                                                                                                               | Status |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ |
| I. Backend como autoridade      | Estimativa, totais, margens, faixas e contagens vêm prontos da API; o padrão é recalculado pelo servidor (`POST` sem corpo); vigência da taxa decidida pelo backend (R10); permissões só orientam a UI                                            | ✅     |
| II. Contratos OpenAPI           | Só operações dos contratos de custeio v1.1.0 e de estoque v1.3.0 (mais catálogo, materiais e recursos já usados), via cliente tipado; códigos refinados só os documentados (R6); tipos gerados versionados (R2); lacuna da lista registrada (R13) | ✅     |
| III. Tenant e troca de contexto | Slices `variantCosts`, `overheadRates` e `valuations` limpos em `tenantContextReset`/`sessionEnded`; `settle` descarta respostas antigas; páginas da variante voltam a `/produtos` (R14)                                                          | ✅     |
| IV. Credenciais e dados         | Nada logado; autores (IDs de usuário) não exibidos; mensagens da API não exibidas (R6)                                                                                                                                                            | ✅     |
| V. Integridade de dados         | Exibição com 6/2 casas só completando zeros (R3); entradas exatas (R4); `Idempotency-Key` por intenção e mesma chave na nova tentativa (R5); custo ausente ≠ zero                                                                                 | ✅     |
| VI. Testes primeiro             | Cada tarefa começa por teste que falha (domínio → gateway → thunks/slices → UI → rotas)                                                                                                                                                           | ✅     |
| VII. Escopo incremental         | Sem custo real, variação, relatórios (etapa 14) nem produção (etapa 13); nenhuma dependência; extensões mínimas e opcionais (`renderCost`, `anyOfPermissionSets`)                                                                                 | ✅     |
| VIII. TDD/DDD/Clean/SOLID       | Camadas domain/application/infrastructure/state/ui em cada domínio; regras puras (formatação, permissões, rótulos de pendência, estado da taxa, validação, intenção); portas por agregado; reuso por abstração                                    | ✅     |
| Restrições técnicas / UX mínima | Carregando, falha com "Tentar de novo", vazio, sem permissão, `404`, variante arquivada; 320 px; instantes no fuso da loja e datas como dia (R15)                                                                                                 | ✅     |

Re-check pós-design (Phase 1): sem violações; Complexity Tracking vazio.

## Fronteiras e camadas (Princípio VIII)

- **Compartilhado**: `shared/domain/decimalDisplay.ts` (R3) e `shared/domain/dateText.ts`
  (`formatDateText("2026-12-21")` → `21/12/2026`, R15).
- **Domínio `costing`** (novo) — detalhes em [data-model.md](data-model.md):
  `domain/variantCost.ts` (tipos de estimativa, linhas, totais, margens, padrão, resumo),
  `domain/overheadRate.ts` (tipos, `overheadRateState`, `derivedEnd`, `canCancel`, R10),
  `domain/overheadRateDraft.ts` (validação do formulário, R4), `domain/costingIntent.ts` (R5),
  `domain/costingError.ts` (R6), `domain/costingPermissions.ts`, `domain/pendencyLabel.ts`
  (rótulo e referência de cada pendência), `domain/marginText.ts` (motivo de margem
  indisponível).
- **Aplicação**: `application/ports.ts` (`VariantCostGateway`, `OverheadRateGateway`,
  `CostingDeps`), `application/costingThunk.ts` (fábrica com `settle`, como
  `engineeringThunk`), `application/variantCostThunks.ts`, `application/overheadRateThunks.ts`,
  `application/testing/`.
- **Infraestrutura** ([contrato](contracts/costing-gateway.md)): `infrastructure/costingHttp.ts`,
  `infrastructure/costingDto.ts`, `infrastructure/httpVariantCostGateway.ts`,
  `infrastructure/httpOverheadRateGateway.ts`.
- **Estado**: `state/variantCostsSlice.ts` (custo por variante, histórico de padrões, snapshot,
  resumo por produto), `state/overheadRatesSlice.ts`, `state/costingSelectors.ts`.
- **UI** ([contrato de UI](contracts/ui-costs.md)): `ui/VariantCostScreen.tsx`,
  `ui/StandardCostScreen.tsx`, `ui/CostComposition.tsx` (itens, operações, overhead, totais —
  usado na estimativa e no snapshot), `ui/PendencyList.tsx`, `ui/MarginSummary.tsx`,
  `ui/StandardCostHistory.tsx`, `ui/FixStandardCostDialog.tsx`, `ui/VariantCostCell.tsx`,
  `ui/ProductCostSummarySection.tsx`, `ui/OverheadScreen.tsx`, `ui/OverheadRateDialog.tsx`,
  `ui/CancelOverheadRateDialog.tsx`, `ui/CostsHomeScreen.tsx`, `ui/costingMessages.ts`,
  `ui/costingRoute.ts`, `ui/costingStyles.ts`, `ui/testing/renderCosting.tsx`.
- **Domínio `valuation`** (novo): `domain/valuation.ts` (tipos `ItemValuation`,
  `ValuationEntry`, `ValuationTotals`, `entryTypeLabel`, ações aplicáveis
  `canOpeningValue`/`canRevalue`), `domain/valuationDraft.ts` (validação de valorização inicial e
  reavaliação, R4), `domain/valuationIntent.ts` (R5), `domain/valuationError.ts` (R6),
  `domain/valuationPermissions.ts`; `application/ports.ts` (`ValuationGateway`,
  `ValuationDeps`), `application/valuationThunk.ts`, `application/valuationThunks.ts`,
  `application/testing/`; `infrastructure/valuationHttp.ts`, `infrastructure/valuationDto.ts`,
  `infrastructure/httpValuationGateway.ts` ([contrato](contracts/valuation-gateway.md));
  `state/valuationsSlice.ts`, `state/valuationSelectors.ts`; `ui/ItemValuationSection.tsx`,
  `ui/ValuationEntriesTable.tsx`, `ui/OpeningValuationDialog.tsx`, `ui/RevaluationDialog.tsx`,
  `ui/StockValuationScreen.tsx` (`/custos/estoque`), `ui/valuationMessages.ts`,
  `ui/testing/renderValuation.tsx`.
- **Dependências entre domínios**: `costing` e `valuation` importam de `catalog`
  `catalogThunkCreator`/`settle`, `COMMON_ERRORS`/`isRecord`/`StatusMap`, `parsePageParam`/
  `pageOffset`/`hasNextPage`, `loadProduct`/`locateVariant`, estilos de tabela; de `engineering`
  `useVariantContext`, `useLeaveAfterTenantSwitch`, `loadMaterialReferences`,
  `loadWorkCenterReferences`, `loadMachineReferences`, `loadMaterialUnits` e selectors de
  `specificationReferences`; de `inventory` `formatOccurredAt`, `reasonLabel`; de `materialStock`
  `materialReasonLabel`, `isDecimalText`; de `materials` `UNIT_LABELS`/`UNIT_SYMBOLS`,
  `formatDecimalText` (quantidades); de `shared` `parseDecimalInput`, `Dialog`, estilos; de
  `identity` permissões, membership ativa, `AccessDenied`, `useConfirmDiscard`,
  `tenantContextReset`/`sessionEnded`, `selectIsSwitchingTenant`.

## Alterações em módulos existentes

| Arquivo                                                                                                    | Mudança                                                                                                                     |
| ---------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| `frontend/package.json`                                                                                    | `api:generate` gera também `src/api/generated/costing.ts`                                                                   |
| `frontend/src/api/generated/costing.ts` (novo, gerado)                                                     | tipos do contrato de custeio                                                                                                |
| `.github/workflows/frontend.yml`                                                                           | `git ls-files --error-unmatch` inclui `costing.ts`                                                                          |
| `frontend/AGENTS.md`                                                                                       | lista de tipos gerados verificados inclui `costing.ts`                                                                      |
| `frontend/src/identity/domain/navigation.ts` (+ teste)                                                     | campo opcional `anyOfPermissionSets`; área "Custos" (`/custos`) (R8)                                                        |
| `frontend/src/identity/ui/AdminShell.tsx` (+ teste)                                                        | ícone da área "Custos"                                                                                                      |
| `frontend/src/catalog/ui/VariantTable.tsx` (+ teste)                                                       | propriedade opcional `renderCost` (coluna "Custo") (R11)                                                                    |
| `frontend/src/catalog/ui/ProductVariantsSection.tsx` / `ProductDetailScreen.tsx` (+ testes)                | `renderCost` com `VariantCostCell` e `ProductCostSummarySection`, só com `costing.read`                                     |
| `frontend/src/inventory/ui/VariantStockScreen.tsx` (+ teste)                                               | monta `ItemValuationSection` abaixo do histórico, só com `inventory.stock.read` + `inventory.costs.read` (R12)              |
| `frontend/src/materialStock/ui/MaterialStockScreen.tsx` (+ teste)                                          | idem para material                                                                                                          |
| `frontend/src/store/store.ts` (+ teste)                                                                    | registrar `variantCosts`, `overheadRates`, `valuations` e `CostingDeps`/`ValuationDeps` com gateways HTTP padrão            |
| `frontend/src/app/(painel)/produtos/[produtoId]/variantes/[varianteId]/custo/**/page.tsx` (novos)          | duas rotas                                                                                                                  |
| `frontend/src/app/(painel)/custos/page.tsx`, `custos/estoque/page.tsx`, `custos/overhead/page.tsx` (novos) | três rotas                                                                                                                  |
| `docs/frontend_admin_plano.md`                                                                             | "Evidências da etapa 12"; lacuna da lista de valorização (variantes sem identificação); etapa não concluída antes do aceite |

## Project Structure

### Documentation (this feature)

```text
specs/010-custos-valorizacao/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   ├── costing-gateway.md
│   ├── valuation-gateway.md
│   └── ui-costs.md
├── checklists/requirements.md
├── decisoes-autonomas.md
└── tasks.md            # /speckit-tasks
```

### Source Code (repository root)

```text
frontend/src/
├── shared/domain/       decimalDisplay, dateText (+ testes)
├── costing/
│   ├── domain/          variantCost, overheadRate, overheadRateDraft, costingIntent, costingError,
│   │                    costingPermissions, pendencyLabel, marginText (+ testes)
│   ├── application/     ports, costingThunk, variantCostThunks, overheadRateThunks (+ testes),
│   │                    testing/
│   ├── infrastructure/  costingHttp, costingDto, httpVariantCostGateway,
│   │                    httpOverheadRateGateway (+ testes)
│   ├── state/           variantCostsSlice, overheadRatesSlice, costingSelectors (+ testes)
│   └── ui/              telas, composição, diálogos, célula, resumo, mensagens, rotas, estilos,
│                        testing/ (+ testes por história)
├── valuation/
│   ├── domain/          valuation, valuationDraft, valuationIntent, valuationError,
│   │                    valuationPermissions (+ testes)
│   ├── application/     ports, valuationThunk, valuationThunks (+ testes), testing/
│   ├── infrastructure/  valuationHttp, valuationDto, httpValuationGateway (+ testes)
│   ├── state/           valuationsSlice, valuationSelectors (+ testes)
│   └── ui/              seção, tabela, diálogos, tela da loja, mensagens, testing/ (+ testes)
├── app/(painel)/produtos/[produtoId]/variantes/[varianteId]/custo/
│   ├── page.tsx
│   └── padroes/[padraoId]/page.tsx
├── app/(painel)/custos/page.tsx, estoque/page.tsx, overhead/page.tsx
├── catalog/ui/VariantTable.tsx, ProductVariantsSection.tsx, ProductDetailScreen.tsx (alterados)
├── inventory/ui/VariantStockScreen.tsx, materialStock/ui/MaterialStockScreen.tsx  (alterados)
├── identity/domain/navigation.ts, identity/ui/AdminShell.tsx                     (alterados)
├── api/generated/costing.ts                                                      (gerado)
└── store/store.ts                                                                (alterado)
```

**Structure Decision**: aplicação web única em `frontend/`; os domínios `costing` e `valuation`
seguem o layout de `engineering` e `materialStock` (DDD por contexto, Clean Architecture por
pasta), espelhando a separação Costing × Inventory dos ADRs 018 e 022.

## Estratégia de testes (TDD)

1. Domínio: `decimalDisplay` (`"33.333333"`, `"33.33"`→`"33,330000"`, `"0"`→`"0,000000"`,
   `"1234567.5"` com milhar, negativo com "−", texto com mais de 6 casas preservado, nunca
   arredonda), `dateText`, `overheadRateState`/`derivedEnd`/`canCancel` (cancelada, vigente,
   futura, encerrada, última com e sem próxima página), `overheadRateDraft` (vazio, negativo, 7
   casas, 10 dígitos inteiros, vírgula → ponto, data fora de 2000-01-01..9999-12-31),
   `valuationDraft` (custo 7 casas, valor 3 casas, negativo, valor igual ao atual, motivo vazio e
   501 caracteres, `trim`), intenções (mesma chave com mesmos dados, nova chave após mudança),
   `pendencyLabel` (quatro tipos, nome ausente → id abreviado), `marginText` (sem preço,
   incompleto, sem padrão, preço zero), permissões, `entryTypeLabel`, `canOpeningValue`/
   `canRevalue`.
2. Gateways: cada linha de [costing-gateway.md](contracts/costing-gateway.md) e
   [valuation-gateway.md](contracts/valuation-gateway.md): caminho, parâmetros (`limit`, `offset`,
   `item_kind`, `has_cost`), corpo exato (fixar sem corpo; taxa com `hourly_rate` e
   `effective_from`; valorização com `unit_cost` e `unit_code` opcional; reavaliação com
   `stock_value` e `reason`), cabeçalho `Idempotency-Key`, mapa de status, códigos refinados só os
   documentados, `200`/`201` como sucesso, resposta fora do formato → `unexpected`, `variant_id`
   divergente → `unexpected`.
3. Thunks, slices e selectors: carregamento e falha por chave (variante, produto, item);
   descarte após `tenantContextReset`; reset em sessão encerrada; `requestId` obsoleto ignorado;
   escritas sem repetição e recarga após sucesso; página com `hasNext`.
4. UI: estimativa completa, incompleta (pendências, "Indisponível" em linha/componente/total),
   sem ficha; operação sem máquina × máquina sem taxa; margens (negativa, indisponível com
   motivo); padrão vigente com ficha não vigente; histórico paginado; fixar (confirmação, um
   `POST`, duplo clique, cada `409`, resultado incerto com mesma chave, oculto sem
   `costing.manage`, oculto com incompleta/arquivada); snapshot (composição, outra variante → indisponível,
   id inválido sem consulta); coluna e resumo no produto (com/sem `costing.read`, sem consulta
   sem permissão, truncado, contagens); overhead (vigente, nenhuma vigente, histórico com estados e
   fim, inclusão com validação e `409`, cancelamento, leitura sem `costing.manage`); valorização
   na página de estoque (com/sem permissão, sem custo, histórico, valorizar com unidade, reavaliar,
   `409`, material inativo, recarga após movimento); `/custos/estoque` (totais gerais, lista de
   materiais, filtro, vazio, sem permissão); área "Custos" no menu por papel; perfis
   (`rolePermissions`: owner, production_manager, auditor, inventory_manager, catalog_manager,
   materials_manager, procurement_manager); troca de loja com consulta lenta (`twoStores`);
   sessão encerrada.
5. Varredura: nenhum `console`, `Number(`, `parseFloat`, `parseInt`, `toFixed` ou
   `Intl.NumberFormat` em `frontend/src/costing`, `frontend/src/valuation` e
   `frontend/src/shared/domain/decimalDisplay.ts` (fora de testes).

## Complexity Tracking

Sem violações.
