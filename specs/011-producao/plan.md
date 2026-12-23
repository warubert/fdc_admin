# Implementation Plan: Produção — ordens, execução e entregas

**Branch**: `feat/producao` | **Date**: 2026-12-23 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/011-producao/spec.md`

## Summary

Nova área "Produção" (`/producao`) com a lista geral de ordens (sem SKU, filtros por estado e
prazo) e, a partir da variante (coluna "Produção" na tabela de variantes), a lista de ordens da
variante com "Nova ordem". A ordem abre em `/producao/{id}` (resumo: dados, ações de estado,
disponibilidade, materiais, reservas, pausas e operações) com subpáginas `apontamentos` (consumo,
perda, mão de obra, máquina e refugo, com estorno), `materiais` (uso) e `entregas` (entregas,
estorno, conclusão e encerramento). Criação, apontamentos, entregas e estornos usam
`Idempotency-Key` por intenção; transições seguem o contrato, sem chave e sem repetição
automática (clarify). Decimais como texto exato; nenhum custo. Novo domínio
`frontend/src/production/`; tipos gerados de produção entram no `api:generate` e na CI.

## Technical Context

**Language/Version**: TypeScript 5.9, Node conforme `.nvmrc`

**Primary Dependencies**: Next.js 16, React 19, Redux Toolkit 2 + react-redux 9, openapi-fetch
com tipos gerados por openapi-typescript (novo `src/api/generated/production.ts` a partir de
`docs/openapi-admin-production.yaml` v1.2.0; contratos não mudam), Tailwind CSS v4, lucide-react.
Nenhuma dependência nova.

**Storage**: N/A (estado só em memória; ADR-013)

**Testing**: Vitest + Testing Library (jsdom), testes ao lado dos módulos; gateway falso em
`production/application/testing/`; utilitários de render com store e `twoStores` (padrão de
`engineering/ui/testing/` e `costing/ui/testing/`)

**Target Platform**: navegador (Admin same-site com a API em `localhost`)

**Project Type**: aplicação web (frontend em `frontend/`)

**Performance Goals**: página da ordem carrega ordem, disponibilidade e índices de nomes em
paralelo; jornada de produção do gate completada sem sair do painel (SC-001)

**Constraints**: decimais só como texto (nada de `Number(`, `parseFloat`, `parseInt`, `toFixed`,
`Intl.NumberFormat` em `frontend/src/production` fora de testes; peças inteiras pelo padrão de
`movementDraft`, R7); só códigos `409` documentados por operação (R6); nenhuma repetição
automática de escrita (R5); nenhuma consulta de produção sem `production.read` e nenhuma de
colaboradores sem `resources.employees.read` (R11, R12); ids nunca exibidos; 320 px sem rolagem
horizontal; relatório de produção, custo real e variação fora (etapa 14)

**Scale/Scope**: 1 domínio novo (~45 módulos com testes), 6 rotas novas, alterações pontuais em
~8 módulos existentes

## Constitution Check

_GATE: Must pass before Phase 0 research. Re-check after Phase 1 design._

| Princípio | Como o plano cumpre | Status |
| --- | --- | --- |
| I. Backend como autoridade | Transições, necessidade, disponibilidade, reservas, uso de materiais, peças boas e conclusão vêm da API; ações por estado (R13) só orientam a UI; `409` é definitivo e recarrega a ordem | ✅ |
| II. Contratos OpenAPI | Só rotas do contrato de produção v1.2.0 (sem relatórios) via cliente tipado; códigos por operação (R6); `Idempotency-Key` só onde o contrato define (clarify, R5); tipos gerados versionados (R2); lacuna de variante por id tratada sem presumir endpoint (R4) | ✅ |
| III. Tenant e troca de contexto | `productionOrders`/`productionRecords` limpos em `tenantContextReset`/`sessionEnded`; `requestScope` aborta consultas; `requestId` descarta respostas antigas; páginas voltam a `/producao` ou `/produtos` (R15) | ✅ |
| IV. Credenciais e dados | Colaboradores só com `resources.employees.read`, índice em estado local (R11); ids de usuário e mensagens da API não exibidos; nada logado | ✅ |
| V. Integridade de dados | Decimais exatos com até seis casas (R7); peças inteiras; chave por intenção reutilizada só com o mesmo pedido (R5); duplo envio bloqueado; `429`/`503` sem perda de dados | ✅ |
| VI. Testes primeiro | Cada tarefa começa por teste que falha (domínio → gateway → thunks/slices → UI → rotas) | ✅ |
| VII. Escopo incremental | Só a etapa 13 (sem relatórios, custo real ou variação); nenhuma dependência; extensões mínimas e opcionais (`renderProduction`, área do menu) | ✅ |
| VIII. TDD/DDD/Clean/SOLID | Camadas domain/application/infrastructure/state/ui; regras puras (ações por estado, rascunhos, intenção, formatação, permissões); porta única por agregado; reuso de índices e utilitários existentes | ✅ |
| Restrições técnicas / UX mínima | Carregando, falha, vazio, sem permissão, `404`; 320 px; datas civis e instantes no fuso da loja (R8) | ✅ |

Re-check pós-design (Phase 1): sem violações; Complexity Tracking vazio.

## Fronteiras e camadas (Princípio VIII)

- **Domínio `production`** (novo) — detalhes em [data-model.md](data-model.md):
  `domain/productionOrder.ts` (tipos de ordem, operação, reserva, disponibilidade, pausas),
  `domain/productionRecord.ts` (apontamentos, entregas, uso de materiais, `RecordKind`),
  `domain/orderActions.ts` (R13), `domain/orderDraft.ts`, `domain/recordDrafts.ts`,
  `domain/reasonDraft.ts` (R16), `domain/productionIntent.ts` (R5), `domain/productionError.ts`
  (R6), `domain/productionPermissions.ts` (R12), `domain/productionFormat.ts` (rótulos e
  formatação, R7/R8/R13), `domain/workDate.ts` (padrão e máximo da data de trabalho, R8).
- **Aplicação**: `application/ports.ts` (`ProductionGateway`, `ProductionDeps`),
  `application/productionThunk.ts`, `application/orderThunks.ts`, `application/recordThunks.ts`,
  `application/employeeReferences.ts` (R11), `application/testing/` (gateway falso, fixtures,
  store).
- **Infraestrutura** ([contrato](contracts/production-gateway.md)):
  `infrastructure/productionHttp.ts`, `infrastructure/productionDto.ts`,
  `infrastructure/httpProductionGateway.ts`.
- **Estado**: `state/productionOrdersSlice.ts`, `state/productionRecordsSlice.ts`,
  `state/productionSelectors.ts` (R9).
- **UI** ([contrato de UI](contracts/ui-production.md)): `ui/OrdersScreen.tsx` (lista geral),
  `ui/VariantOrdersScreen.tsx`, `ui/OrderTable.tsx`, `ui/OrderDialog.tsx` (criar/editar),
  `ui/OrderScreen.tsx` (resumo), `ui/OrderHeader.tsx` (título, variante, navegação de
  subpáginas), `ui/OrderActions.tsx`, `ui/AvailabilitySection.tsx`, `ui/PlannedMaterialsTable.tsx`,
  `ui/ReservationsTable.tsx`, `ui/OperationsTable.tsx`, `ui/ReasonDialog.tsx` (cancelar, pausar,
  estornar, concluir, encerrar), `ui/RecordsScreen.tsx`, `ui/RecordSection.tsx`,
  `ui/ConsumptionDialog.tsx`, `ui/LossDialog.tsx`, `ui/LaborDialog.tsx`, `ui/MachineDialog.tsx`,
  `ui/ScrapDialog.tsx`, `ui/MaterialUsageScreen.tsx`, `ui/OutputsScreen.tsx`,
  `ui/OutputDialog.tsx`, `ui/VariantProductionCell.tsx`, `ui/useOrderContext.ts` (ordem, variante
  pelos parâmetros, R4), `ui/useProductionWrite.ts` (envio, intenção, resultado incerto),
  `ui/productionMessages.ts`, `ui/productionRoute.ts`, `ui/productionStyles.ts`,
  `ui/testing/renderProduction.tsx`, `ui/testing/twoStores.tsx`.
- **Dependências entre domínios**: de `catalog` `catalogThunkCreator`/`settle`,
  `COMMON_ERRORS`/`isRecord`/`StatusMap`, `parsePageParam`/`pageOffset`/`hasNextPage`,
  `loadProduct`/`locateVariant`, estilos de tabela; de `engineering` `useVariantContext`,
  `useLeaveAfterTenantSwitch`, `loadMaterialReferences`, `loadWorkCenterReferences`,
  `loadMachineReferences`, `loadMaterialUnits`, selectors de `specificationReferences`; de
  `resources` `loadIndexPages`, `employeeGateway`, permissões; de `inventory`
  `formatOccurredAt`, `STORE_TIME_ZONE`; de `materials` `formatDecimalText`, `UNIT_LABELS`/
  `UNIT_SYMBOLS`; de `shared` `parseDecimalInput`, `formatDateText`, `Dialog`, estilos; de
  `identity` permissões, membership ativa, `AccessDenied`, `useConfirmDiscard`,
  `tenantContextReset`/`sessionEnded`, `selectIsSwitchingTenant`. O implementador confere os nomes
  exatos exportados antes de usar.

## Alterações em módulos existentes

| Arquivo | Mudança |
| --- | --- |
| `frontend/package.json` | `api:generate` gera também `src/api/generated/production.ts` |
| `frontend/src/api/generated/production.ts` (novo, gerado) | tipos do contrato de produção |
| `.github/workflows/frontend.yml` | `git ls-files --error-unmatch` inclui `production.ts` |
| `frontend/AGENTS.md` | lista de tipos gerados verificados inclui `production.ts` |
| `frontend/src/identity/domain/navigation.ts` (+ teste) | área "Produção" (`/producao`, `production.read`) |
| `frontend/src/identity/ui/AdminShell.tsx` (+ teste) | ícone da área "Produção" |
| `frontend/src/catalog/ui/VariantTable.tsx` (+ teste) | propriedade opcional `renderProduction` (coluna "Produção") |
| `frontend/src/catalog/ui/ProductVariantsSection.tsx` (+ teste) | `renderProduction` com `VariantProductionCell`, só com `production.read` |
| `frontend/src/store/store.ts` (+ teste) | registrar `productionOrders`, `productionRecords` e `ProductionDeps` com gateway HTTP padrão |
| `frontend/src/app/(painel)/producao/page.tsx`, `producao/[ordemId]/page.tsx`, `.../apontamentos/page.tsx`, `.../materiais/page.tsx`, `.../entregas/page.tsx` (novos) | cinco rotas |
| `frontend/src/app/(painel)/produtos/[produtoId]/variantes/[varianteId]/producao/page.tsx` (novo) | ordens da variante |
| `docs/frontend_admin_plano.md` | "Evidências da etapa 13"; leitura do aceite de idempotência (clarify); etapa não marcada concluída antes do aceite do lojista |

## Project Structure

### Documentation (this feature)

```text
specs/011-producao/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   ├── production-gateway.md
│   └── ui-production.md
├── checklists/requirements.md
├── decisoes-autonomas.md
└── tasks.md            # /speckit-tasks
```

### Source Code (repository root)

```text
frontend/src/
├── production/
│   ├── domain/          productionOrder, productionRecord, orderActions, orderDraft, recordDrafts,
│   │                    reasonDraft, productionIntent, productionError, productionPermissions,
│   │                    productionFormat, workDate (+ testes)
│   ├── application/     ports, productionThunk, orderThunks, recordThunks, employeeReferences
│   │                    (+ testes), testing/
│   ├── infrastructure/  productionHttp, productionDto, httpProductionGateway (+ testes)
│   ├── state/           productionOrdersSlice, productionRecordsSlice, productionSelectors (+ testes)
│   └── ui/              telas, tabelas, diálogos, hooks, mensagens, rotas, estilos, testing/
│                        (+ testes por história)
├── app/(painel)/producao/page.tsx, [ordemId]/page.tsx, [ordemId]/apontamentos/page.tsx,
│   [ordemId]/materiais/page.tsx, [ordemId]/entregas/page.tsx
├── app/(painel)/produtos/[produtoId]/variantes/[varianteId]/producao/page.tsx
├── catalog/ui/VariantTable.tsx, ProductVariantsSection.tsx                       (alterados)
├── identity/domain/navigation.ts, identity/ui/AdminShell.tsx                     (alterados)
├── api/generated/production.ts                                                   (gerado)
└── store/store.ts                                                                (alterado)
```

**Structure Decision**: aplicação web única em `frontend/`; o domínio `production` segue o
layout de `costing`, `valuation` e `engineering` (DDD por contexto, Clean Architecture por
pasta), espelhando o contexto Production do ADR-023.

## Estratégia de testes (TDD)

1. Domínio: `orderActions` como tabela (8 estados × ações; operação 4 estados × estado da ordem;
   `canQueryAvailability`), rascunhos (`orderDraft`: quantidade vazia, 0, 1.000.001, decimal,
   letras, prazo inválido, nota 1.001 caracteres e `trim`, prazo invertido no filtro;
   `recordDrafts`: decimal 7 casas, zero, negativo, vírgula → ponto, ponto ambíguo, unidade fora da
   lista, motivo vazio/501, data futura UTC, máquina fora do centro, operação pendente;
   `reasonDraft`: concluir com e sem peças faltantes, nota opcional), `productionIntent` (mesma
   chave com mesmos dados, nova com qualquer diferença, booleano e opcional ausente),
   `productionFormat` (rótulos, `formatDecimalText` sem arredondar, "Sem prazo", disponível
   negativo), `workDate` (fuso da loja vs UTC na virada do dia), permissões.
2. Gateway: cada linha de [production-gateway.md](contracts/production-gateway.md): caminho,
   parâmetros (ausentes omitidos), corpo exato (opcionais omitidos; `PUT` com nulos explícitos),
   `Idempotency-Key` só nas rotas que a definem, status de sucesso, códigos `409` só os
   documentados, DTO fora do formato → `unexpected`, ids de usuário descartados.
3. Thunks, slices e selectors: carregamento/falha por chave; `requestId` obsoleto ignorado;
   descarte após `tenantContextReset`; reset em `sessionEnded`; `writing` por ordem; escritas sem
   repetição e recarga do que mudou (R10); páginas com `hasNext` e `total`.
4. UI por história: US1 (lista geral com filtros, vazio, erro, paginação; lista da variante;
   criar com `409`s e duplo clique gerando um POST; editar com `stale_revision`; atualizar ficha;
   planejar com `specification_not_current`); US2 (disponibilidade com falta e negativo; liberar
   com confirmação e cada `409`; reservas; cancelar com motivo; sem cancelar em iniciada); US3
   (iniciar, pausar com motivo, retomar, ações de operação, `order_not_in_progress`); US4 (cada
   formulário, opções filtradas, `reason_required` no campo, estorno com confirmação e
   `already_reversed`, resultado incerto reutilizando a chave, sem formulário de mão de obra sem
   `resources.employees.read`, uso de materiais); US5 (entregas, `output_exceeds_planned`,
   `operations_not_completed`, estorno com `insufficient_stock`, concluir com motivo, encerrar com
   nota); US6 (área no menu e coluna por papel; `rolePermissions`: owner, administrator,
   production_manager, auditor, catalog_manager, inventory_manager, materials_manager,
   procurement_manager — nenhuma requisição sem permissão; troca de loja com consulta lenta via
   `twoStores`; sessão encerrada; `401` sem repetir mutação).
5. Varredura: nenhum `console`, `Number(`, `parseFloat`, `parseInt`, `toFixed` ou
   `Intl.NumberFormat` em `frontend/src/production` (fora de testes); nenhuma referência a
   `reports/output`.

## Complexity Tracking

Sem violações.
