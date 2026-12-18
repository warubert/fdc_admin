# Implementation Plan: Estoque de materiais — saldo, histórico, movimentos e disponibilidade

**Branch**: `feat/estoque-materiais` | **Date**: 2026-12-18 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/007-estoque-materiais/spec.md`

## Summary

Criar a página de estoque do material (`/materiais/[materialId]/estoque`), aberta pela ação
"Estoque" da página do material, com saldo na unidade-base, histórico paginado de movimentos
(quantidade informada na unidade escolhida, equivalência na base, motivos manuais, de compra e da
produção), disponibilidade (físico, reservado, disponível — que pode ser negativo — e reservas
ativas) e o diálogo "Registrar movimento" (entrada, saída ou ajuste; unidade-base ou conversão
habilitada; quantidade com até seis casas como texto exato; sete motivos manuais; observação;
custo unitário opcional com `inventory.costs.read`). Cada intenção gera uma `Idempotency-Key` uma
vez e a reutiliza na nova tentativa com os mesmos dados. O estoque de materiais tem domínio
(`frontend/src/materialStock/`) e slice (`materialStock`) próprios, separados do cadastro de
materiais (`materials`) e do estoque de variantes (`stock`), como o ADR-007 separa `Materials` de
`Inventory`.

## Technical Context

**Language/Version**: TypeScript 5.9, Node conforme `.nvmrc`

**Primary Dependencies**: Next.js 16, React 19, Redux Toolkit 2 + react-redux 9, openapi-fetch
(clientes tipados já gerados e versionados: `src/api/generated/materials.ts` para saldo e
movimentos; `src/api/generated/inventory.ts` para disponibilidade), Tailwind CSS v4. Nenhuma
dependência nova; nenhum contrato muda.

**Storage**: N/A (estado só em memória; ADR-013)

**Testing**: Vitest + Testing Library (jsdom), testes ao lado dos módulos, fakes de gateway em
`application/testing/`, `twoStores`/`renderMaterials` para troca de loja

**Target Platform**: navegador (Admin same-site com a API em `localhost`)

**Project Type**: aplicação web (frontend em `frontend/`)

**Performance Goals**: página carrega material, saldo, primeira página do histórico e
disponibilidade em paralelo; registrar a entrada e conferir o saldo em < 1 min (SC-001)

**Constraints**: quantidades, saldos, fatores e custos só como texto decimal (Princípio V; nada de
`Number(`, `parseFloat`, `parseInt`, `toFixed`, `Intl.NumberFormat` em `materialStock/`); o saldo
previsto usa aritmética decimal exata sobre texto (R4); nenhum status ou código de erro não
documentado presumido (Princípio II); 320 px sem rolagem horizontal; sem log de credenciais

**Scale/Scope**: 1 domínio novo (~16 módulos), 1 rota nova, alterações pontuais em ~6 módulos
existentes

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Princípio | Como o plano cumpre | Status |
| --------- | ------------------- | ------ |
| I. Backend como autoridade | Permissões só orientam a UI; saldo após o movimento vem de `balance_after`; disponibilidade e reservas vêm do servidor e só são exibidas; saldo previsto é orientação; `409`/`422` decidem | ✅ |
| II. Contratos OpenAPI | Só `GET /inventory/materials/{id}/stock`, `GET`/`POST .../movements` (materiais v1.2.0) e `GET .../availability` (estoque v1.3.0), via clientes tipados existentes; `409` genérico não é refinado; material lido pelo `GET /materials/{id}` existente | ✅ |
| III. Tenant e troca de contexto | Slice `materialStock` limpo em `tenantContextReset`/`sessionEnded`; `settle` descarta respostas de contexto antigo; a página volta a `/materiais` pelo `listRequired` existente | ✅ |
| IV. Credenciais | Nada é logado; cliente autenticado existente; chave de idempotência não é persistida | ✅ |
| V. Integridade de dados | `Idempotency-Key` por intenção, reutilizada na nova tentativa com os mesmos dados, nunca repetida sozinha; quantidade e custo com até seis casas como texto exato; motivos manuais restritos; material separado de variante | ✅ |
| VI. Testes primeiro | Cada tarefa começa por teste que falha (domínio → gateway → thunks/slice → UI → rota) | ✅ |
| VII. Escopo incremental | Sem limiar de estoque baixo, valorização, reavaliação, ordens de produção ou coluna de saldo na lista; custo unitário incluído por decisão do clarify | ✅ |
| VIII. TDD/DDD/Clean/SOLID | Camadas domain/application/infrastructure/state/ui; regras puras; gateway por porta; slice por domínio; reutiliza funções puras existentes sem alterá-las | ✅ |
| Restrições técnicas / UX mínima | Carregando, falha com nova tentativa, histórico vazio, sem reservas, sem permissão, material inativo; 320 px; datas UTC no fuso da loja | ✅ |

Re-check pós-design (Phase 1): sem violações; Complexity Tracking vazio.

## Fronteiras e camadas (Princípio VIII)

- **Domínio `materialStock`** (novo, sem React, Redux ou HTTP):
  - `domain/materialStock.ts`: tipos `MaterialBalance`, `MaterialMovement`,
    `MaterialMovementRequest`, `MaterialAvailability`, `MaterialReservation`; reexporta
    `MovementType`, `MOVEMENT_TYPES`, `MANUAL_REASONS`, `ManualReason`, `isManualReason` de
    `inventory/domain/stock` (mesmos sete motivos de `UserMovementReason`).
  - `domain/decimalText.ts`: `isDecimalText` (padrões do contrato: até seis casas, com sinal
    opcional; texto da disponibilidade com casas livres), `addDecimalText(a, b)` exata por
    `BigInt` escalado (R4), `isNegativeDecimalText`, `formatSignedDecimalText` ("+1,5", "−2,5",
    "0") sobre `formatDecimalText` de `materials/domain/conversion`.
  - `domain/materialMovementDraft.ts`: rascunho do diálogo (`type`, `unitCode`, `quantityText`,
    `reason`, `note`, `unitCostText`) → `MaterialMovementRequest` ou erros por campo; usa
    `parseMaterialQuantityInput` (modo `positive` em entrada/saída, `signed` em ajuste),
    `parseUnitCostInput` (de `inventory/domain/unitCost`) e `NOTE_MAX_LENGTH`;
    `acceptsUnitCost(type, quantityText)`; `signedQuantity(request)`;
    `projectedBalance(currentText, request, baseUnit)` → texto ou `null` quando a unidade não é a
    base (R4); `unitOptions(material, conversions)` a partir de `conversionRows`.
  - `domain/materialIntent.ts`: `MaterialMovementIntent`, `sameMaterialRequest`,
    `nextMaterialIntent(previous, request, newKey)` (mesma regra da etapa 7, R3).
  - `domain/materialStockFormat.ts`: `formatMaterialQuantity("12.5", "m")` → "12,5 m";
    `formatMovementQuantity` ("+150 cm"); `baseEquivalent` (só quando `inputUnit ≠ baseUnit`);
    `materialReasonLabel` (manuais + `purchase_receipt`, `production_consumption`,
    `production_loss`, `production_return`; desconhecido → "Outro motivo");
    `reservationOriginLabel`; reutiliza `formatOccurredAt`/`movementTypeLabel` de
    `inventory/domain/stockFormat`.
- **Aplicação**: `application/ports.ts` (`MaterialStockGateway`, `MaterialStockDeps` com
  `requestScope` e `newIdempotencyKey`), `application/materialStockThunks.ts`
  (`loadMaterialBalance`, `loadMaterialMovements`, `loadMaterialAvailability`,
  `recordMaterialMovement`), `application/testing/fakeMaterialStockGateway.ts`. A chave nova é
  obtida pelo `issueIdempotencyKey` já existente em `inventory/application/stockThunks`.
- **Infraestrutura**: `infrastructure/httpMaterialStockGateway.ts`
  ([contrato](contracts/material-stock-gateway.md)).
- **Estado**: `state/materialStockSlice.ts`, `state/materialStockSelectors.ts`
  ([data-model](data-model.md)).
- **UI** ([contrato de UI](contracts/ui-material-stock.md)): `ui/MaterialStockScreen.tsx`,
  `ui/MaterialBalanceSummary.tsx`, `ui/MaterialAvailabilitySection.tsx`,
  `ui/MaterialMovementsTable.tsx`, `ui/MaterialMovementDialog.tsx`,
  `ui/materialStockMessages.ts`, `ui/materialStockRoute.ts`.
- **Dependências entre domínios**: `materialStock` importa de `materials` o thunk `loadMaterial`,
  selectors do material aberto, `isMaterialId`, `conversionRows`, `formatDecimalText`,
  `UNIT_SYMBOLS`/`UnitCode`, `parseMaterialQuantityInput` e o sinal `listRequired`; de `inventory`
  os tipos/constantes de motivos, `parseUnitCostInput`, `NOTE_MAX_LENGTH`, `formatOccurredAt`,
  `movementTypeLabel`, `issueIdempotencyKey`; de `materials/state` também `selectMaterialListRequired` e
  `materialListApplied`, usados por um hook local de saída após a troca de loja (research R7; os
  hooks existentes não são extraídos); de `catalog` só `CatalogError`, `Result`,
  `catalogHttp`, `catalogThunkCreator`/`settle`/`DISCARDED` e `pageOffset`, como `inventory` já faz.
  `materials/ui/MaterialDetailScreen` ganha a ação "Estoque" (link para a rota nova).

## Alterações em módulos existentes

| Arquivo | Mudança |
| ------- | ------- |
| `frontend/src/store/store.ts` | registrar `materialStockSlice`; `StoreDeps` inclui `MaterialStockDeps`; `materialStockGateway` HTTP padrão |
| `frontend/src/materials/ui/MaterialDetailScreen.tsx` (+ teste) | ação "Estoque" (link para `/materiais/[id]/estoque`) só com `inventory.stock.read` |
| `frontend/src/app/(painel)/materiais/[materialId]/estoque/page.tsx` (novo) | rota (Suspense + `MaterialStockScreen`), no padrão das demais |
| `frontend/src/materials/application/testing/materialsStore.ts`, `materials/ui/testing/renderMaterials.tsx`, `twoStores.tsx` | aceitar `materialStockGateway` falso e `newIdempotencyKey` determinístico |
| `frontend/src/identity/domain/navigation.ts` | nenhuma: "Materiais" continua exigindo `materials.read`; a rota nova fica sob a mesma área (verificar `isActive` por prefixo) |
| `docs/frontend_admin_plano.md` | ponto 6 resolvido para materiais; "Evidências da etapa 9" (gates e roteiro), sem marcar a etapa como concluída antes do aceite do lojista |

## Project Structure

### Documentation (this feature)

```text
specs/007-estoque-materiais/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   ├── material-stock-gateway.md
│   └── ui-material-stock.md
├── checklists/requirements.md
├── decisoes-autonomas.md
└── tasks.md            # /speckit-tasks
```

### Source Code (repository root)

```text
frontend/src/
├── materialStock/
│   ├── domain/
│   │   ├── materialStock.ts
│   │   ├── decimalText.ts            (+ teste)
│   │   ├── materialMovementDraft.ts  (+ teste)
│   │   ├── materialIntent.ts         (+ teste)
│   │   └── materialStockFormat.ts    (+ teste)
│   ├── application/
│   │   ├── ports.ts
│   │   ├── materialStockThunks.ts    (+ teste)
│   │   └── testing/fakeMaterialStockGateway.ts
│   ├── infrastructure/
│   │   └── httpMaterialStockGateway.ts (+ teste)
│   ├── state/
│   │   ├── materialStockSlice.ts     (+ teste)
│   │   └── materialStockSelectors.ts (+ teste)
│   └── ui/
│       ├── materialStockMessages.ts  (+ teste)
│       ├── materialStockRoute.ts
│       ├── MaterialBalanceSummary.tsx
│       ├── MaterialAvailabilitySection.tsx (+ teste)
│       ├── MaterialMovementsTable.tsx      (+ teste)
│       ├── MaterialMovementDialog.tsx      (+ teste)
│       ├── rolePermissions.test.tsx
│       └── MaterialStockScreen.tsx         (+ testes por história: .test, .record, .readonly,
│                                            .tenantSwitch, .session)
├── materials/ui/MaterialDetailScreen.tsx   (ação "Estoque" + teste)
├── app/(painel)/materiais/[materialId]/estoque/page.tsx (novo)
└── store/store.ts                          (alterado)
```

**Structure Decision**: aplicação web única em `frontend/`; o novo domínio `materialStock` segue
o layout de `inventory` e `materials` (DDD por contexto, Clean Architecture por pasta). Fica
separado de `inventory` (que é o estoque de variantes, com quantidades inteiras) porque
quantidade, unidade e motivos têm tipos diferentes (R1).

## Estratégia de testes (TDD)

1. Domínio: `decimalText` (soma exata com sinais e casas diferentes, zero, negativo, formatação),
   `materialMovementDraft` (quantidade por tipo, unidade obrigatória e dentro das opções,
   "Outro" exige observação, 500 caracteres, custo só em entrada/ajuste positivo e com permissão,
   saldo previsto só na base), `materialIntent` (mesma chave para pedido igual, nova se mudar
   qualquer campo, inclusive a unidade), `materialStockFormat` (rótulos, equivalência, motivo
   desconhecido, fuso).
2. `httpMaterialStockGateway.test.ts`: cada linha do contrato do gateway; cabeçalho
   `Idempotency-Key`; corpo exato (`quantity`, `unit_code`, sem `note` vazio, sem `unit_cost`
   ausente); `200` e `201` como sucesso; disponibilidade negativa aceita; respostas fora do
   formato → `unexpected`; `503` → `unavailable`.
3. Thunks, slice e selectors: saldo, histórico paginado com `hasNext`, disponibilidade;
   respostas atrasadas descartadas após `tenantContextReset`; `requestId` obsoleto ignorado;
   registro sem repetição, atualiza o saldo com `balance_after`.
4. UI: tabela do histórico (equivalência, rótulos de produção e compra), disponibilidade (negativa
   como falta, truncada, vazia, falha), diálogo (unidades, campos por tipo, custo por permissão,
   mensagens por erro, chave reutilizada e nova após edição, descarte), página (endereço,
   indisponível, somente leitura, material inativo, sem `inventory.stock.read`, troca de loja com
   consulta lenta via `twoStores`, sessão encerrada), ação "Estoque" na página do material.

## Complexity Tracking

Nenhuma violação.
