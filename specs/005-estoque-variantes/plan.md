# Implementation Plan: Estoque — saldo, histórico e movimentos de cada variante

**Branch**: `feat/estoque-variantes` | **Date**: 2026-12-18 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/005-estoque-variantes/spec.md`

## Summary

Mostrar, na tabela de variantes da página do produto, o saldo de cada variante (coluna "Estoque",
com o link "Estoque") e criar a página de estoque da variante
(`/produtos/[produtoId]/variantes/[varianteId]/estoque`) com saldo, histórico paginado de
movimentos (inclusive os da produção) e o diálogo "Registrar movimento" (entrada, saída ou
ajuste com motivo, observação e custo unitário opcional). Cada intenção de movimento tem uma
chave de idempotência gerada uma vez e reutilizada nas novas tentativas com os mesmos dados; após
a confirmação, o saldo vem do `balance_after` da resposta e o histórico é recarregado. O estoque
tem domínio (`frontend/src/inventory/`) e slice (`stock`) próprios, separados de variantes e
preços. Também marca a etapa 6 como concluída no plano do Admin (já aplicado nesta branch) e
registra no plano as decisões dos pontos 3 e 6.

## Technical Context

**Language/Version**: TypeScript 5.9, Node conforme `.nvmrc`

**Primary Dependencies**: Next.js 16, React 19, Redux Toolkit 2 + react-redux 9, openapi-fetch
0.17 (cliente tipado de `src/api/generated/inventory.ts`, já gerado e versionado), Tailwind CSS
v4. Nenhuma dependência nova.

**Storage**: N/A (estado só em memória; ADR-013)

**Testing**: Vitest + Testing Library (jsdom), testes ao lado dos módulos (`*.test.ts(x)`), fakes
de gateway em `application/testing/`

**Target Platform**: navegador (Admin same-site com a API em `localhost`)

**Project Type**: aplicação web (frontend em `frontend/`)

**Performance Goals**: até 25 consultas de saldo por página de variantes, em paralelo, sem
bloquear a lista; registrar a entrada inicial e conferir saldo e histórico em < 1 min (SC-002)

**Constraints**: quantidades inteiras como `number` seguro (até 9 dígitos digitados; saldo do
contrato é inteiro); custo unitário só como texto decimal (Princípio V); nenhum status ou código
de erro não documentado presumido (Princípio II); 320 px sem rolagem horizontal; sem log de
credenciais

**Scale/Scope**: 1 domínio novo (~14 módulos), 1 rota nova, alterações pontuais em ~8 módulos
existentes

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Princípio | Como o plano cumpre | Status |
| --------- | ------------------- | ------ |
| I. Backend como autoridade | Permissões só orientam a UI; o saldo exibido após o movimento é o `balance_after` do servidor; o saldo previsto do ajuste é só orientação; `409`/`422` do servidor decidem | ✅ |
| II. Contratos OpenAPI | Só `GET /stock`, `GET`/`POST /movements` do contrato v1.3.0, via cliente tipado já gerado; `409` genérico não é refinado (D1); variante localizada pela lista paginada existente, sem presumir `GET` individual (R4) | ✅ |
| III. Tenant e troca de contexto | Slice `stock` limpo em `tenantContextReset`/`sessionEnded`; `settle` descarta respostas de contexto antigo; página de estoque volta à lista de produtos após a troca, como a página do produto | ✅ |
| IV. Credenciais | Nada é logado; cliente autenticado existente; chave de idempotência não é segredo nem é persistida | ✅ |
| V. Integridade de dados | `Idempotency-Key` gerada uma vez por intenção e reutilizada na nova tentativa com os mesmos dados; sem repetição automática; quantidades inteiras validadas; custo unitário texto exato até 6 casas; estoque separado de variante e preço | ✅ |
| VI. Testes primeiro | Cada tarefa começa por teste que falha (domínio → gateway → thunks/slice → UI → página) | ✅ |
| VII. Escopo incremental | Sem valorização, limiares, estoque baixo, materiais ou locais; custo unitário incluído por decisão do clarify; sem dependências novas | ✅ |
| VIII. TDD/DDD/Clean/SOLID | Camadas domain/application/infrastructure/state/ui; regras (quantidade, motivo, intenção, custo) em funções puras; gateway por porta; slice por domínio | ✅ |
| Restrições técnicas / UX mínima | Carregando, falha, histórico vazio, sem permissão; 320 px; datas UTC convertidas só na apresentação | ✅ |

Re-check pós-design (Phase 1): sem violações; uma entrada em Complexity Tracking (extração do
analisador decimal compartilhado).

## Fronteiras e camadas (Princípio VIII)

- **Domínio `inventory`** (novo, sem React, Redux ou HTTP):
  - `domain/stock.ts`: tipos `StockBalance`, `StockMovement`, `MovementType`, `ManualReason`,
    `RecordedReason`, `MovementRequest`; `MANUAL_REASONS`; `isRecordedReason`.
  - `domain/movementDraft.ts`: validação do rascunho do diálogo (quantidade por tipo, motivo,
    observação, custo) → `MovementRequest` ou erros por campo; `signedDelta`; `projectedBalance`;
    `acceptsUnitCost(type, delta)`.
  - `domain/idempotency.ts`: `MovementIntent` e `nextIntent(previous, request, newKey)` (reutiliza a
    chave quando o pedido é igual; gera nova quando muda).
  - `domain/unitCost.ts`: `parseUnitCostInput` (até 6 casas, research R3) sobre o analisador
    decimal compartilhado; `isUnitCost`.
  - `domain/stockFormat.ts`: `formatQuantity` ("12 un."), `formatDelta` ("+10", "−3"),
    `reasonLabel`, `movementTypeLabel`, `formatOccurredAt` (fuso `America/Sao_Paulo`, R6).
- **Compartilhado**: `shared/domain/decimalInput.ts` — analisador de texto decimal no formato
  brasileiro parametrizado por casas e pela regra do ponto com três dígitos; `pricing/domain/money.ts`
  passa a delegar a ele sem mudar comportamento (testes existentes de `money.test.ts` protegem).
- **Aplicação**: `application/ports.ts` (`StockGateway`, `InventoryDeps` com `newIdempotencyKey`),
  `application/stockThunks.ts` (`loadVariantStock`, `loadStockMovements`, `recordStockMovement` e o
  thunk síncrono `issueIdempotencyKey`, pelo qual a UI obtém `extra.newIdempotencyKey()`),
  `application/testing/fakeStockGateway.ts`.
- **Infraestrutura**: `infrastructure/httpStockGateway.ts` ([contrato](contracts/stock-gateway.md)).
- **Estado**: `state/stockSlice.ts`, `state/stockSelectors.ts` ([data-model](data-model.md)).
- **UI**: `ui/VariantStockCell.tsx`, `ui/VariantStockScreen.tsx`, `ui/StockMovementsTable.tsx`,
  `ui/MovementFormDialog.tsx`, `ui/stockMessages.ts`, `ui/stockStyles.ts`, `ui/stockRoute.ts`
  ([contrato de UI](contracts/ui-stock.md)).
- **Catálogo** (localização da variante, R4): `catalog/application/variantThunks.ts` ganha
  `locateVariant({ productId, variantId })`, que percorre a lista paginada existente (`limit`
  100) até achar a variante; `variantsSlice` guarda `located`.
- **Dependências entre domínios**: `inventory` importa de `catalog` apenas `CatalogError`, `Result`,
  `catalogHttp`, `settle`/`DISCARDED`/`catalogThunkCreator` e `loadVariantPage.pending` (limpar
  saldos da lista), como `pricing` já faz. `catalog/ui` (seção e tabela de variantes) compõe
  `inventory/ui/VariantStockCell`; a rota nova compõe `inventory/ui/VariantStockScreen`.

## Alterações em módulos existentes

| Arquivo | Mudança |
| ------- | ------- |
| `frontend/src/shared/domain/decimalInput.ts` (novo) + `pricing/domain/money.ts` | extrair o analisador decimal; `parsePriceInput` delega com 2 casas e milhar no ponto de três dígitos (comportamento igual) |
| `frontend/src/store/store.ts` | registrar `stockSlice`; `StoreDeps` inclui `InventoryDeps`; `stockGateway` HTTP e `newIdempotencyKey` (`crypto.randomUUID`) padrão |
| `frontend/src/catalog/ui/VariantTable.tsx` | coluna "Estoque" opcional via `renderStock?(variant)` (entre "Preço" e "Estado") |
| `frontend/src/catalog/ui/ProductVariantsSection.tsx` | com `inventory.stock.read`, despachar `loadVariantStock` para as variantes carregadas e passar `renderStock` |
| `frontend/src/catalog/application/variantThunks.ts`, `catalog/state/variantsSlice.ts`, `variantSelectors.ts` | `locateVariant` e `located` (limpo na troca de loja/fim da sessão) |
| `frontend/src/app/(painel)/produtos/[produtoId]/variantes/[varianteId]/estoque/page.tsx` (novo) | rota da página de estoque (Suspense + `VariantStockScreen`), no padrão da página do produto |
| `frontend/src/catalog/ui/testing/renderProducts.tsx`, `identity/application/testing/recordingStore.ts` (e afins) | aceitar `stockGateway` falso e `newIdempotencyKey` determinístico |
| `docs/frontend_admin_plano.md` | etapa 6 concluída (feito); pontos 3 e 6 atualizados; "Evidências da etapa 7" (gates e roteiro), sem marcar a etapa 7 antes do aceite do lojista |

## Project Structure

### Documentation (this feature)

```text
specs/005-estoque-variantes/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   ├── stock-gateway.md
│   └── ui-stock.md
├── checklists/requirements.md
├── decisoes-autonomas.md
└── tasks.md            # /speckit-tasks
```

### Source Code (repository root)

```text
frontend/src/
├── shared/domain/decimalInput.ts        (novo + teste)
├── inventory/
│   ├── domain/
│   │   ├── stock.ts
│   │   ├── movementDraft.ts   (+ teste)
│   │   ├── idempotency.ts     (+ teste)
│   │   ├── unitCost.ts        (+ teste)
│   │   └── stockFormat.ts     (+ teste)
│   ├── application/
│   │   ├── ports.ts
│   │   ├── stockThunks.ts     (+ teste)
│   │   └── testing/fakeStockGateway.ts
│   ├── infrastructure/
│   │   └── httpStockGateway.ts (+ teste)
│   ├── state/
│   │   ├── stockSlice.ts      (+ teste)
│   │   └── stockSelectors.ts  (+ teste)
│   └── ui/
│       ├── stockMessages.ts   (+ teste)
│       ├── stockRoute.ts
│       ├── stockStyles.ts
│       ├── VariantStockCell.tsx      (+ teste)
│       ├── StockMovementsTable.tsx   (+ teste)
│       ├── MovementFormDialog.tsx    (+ teste)
│       └── VariantStockScreen.tsx    (+ testes por história)
├── pricing/domain/money.ts              (delegação, testes existentes)
├── catalog/
│   ├── application/variantThunks.ts     (locateVariant + teste)
│   ├── state/variantsSlice.ts           (located + teste)
│   └── ui/{VariantTable,ProductVariantsSection}.tsx (alterados + testes)
├── app/(painel)/produtos/[produtoId]/variantes/[varianteId]/estoque/page.tsx (novo)
└── store/store.ts                       (alterado)
```

**Structure Decision**: aplicação web única em `frontend/`, com o novo domínio `inventory`
seguindo o layout de `catalog` e `pricing` (DDD por contexto, Clean Architecture por pasta).

## Estratégia de testes (TDD)

1. Domínio: `decimalInput` (tabela por casas), `unitCost` (R3), `movementDraft` (quantidade por
   tipo, sinais "+", "−", "-", limites, "Outro" exige observação, 500 caracteres, custo só em
   entrada/ajuste positivo e com permissão), `idempotency` (mesma chave para pedido igual, nova
   para pedido diferente), `stockFormat` (sinais, rótulos, motivo desconhecido, fuso).
2. `httpStockGateway.test.ts`: cada linha do contrato do gateway; cabeçalho `Idempotency-Key`;
   corpo exato do `POST` (sem `note` vazio, sem `unit_cost` ausente); `200` e `201` como sucesso;
   respostas fora do formato → `unexpected`.
3. `stockThunks.test.ts` + `stockSlice.test.ts` + `stockSelectors.test.ts`: saldo por linha;
   histórico paginado com `hasNext`; resposta atrasada descartada após `tenantContextReset`;
   `requestId` obsoleto ignorado; `loadVariantPage.pending` limpa saldos da lista; registro sem
   repetição, atualiza o saldo com `balance_after`.
4. `locateVariant`: achada na 1ª ou 2ª página; não achada → `not_found`; para no deslocamento
   máximo.
5. UI: `VariantStockCell`, `StockMovementsTable`, `MovementFormDialog` (campos por tipo, custo por
   permissão, mensagens por erro, chave reutilizada na nova tentativa e nova após edição,
   descarte), `VariantTable` (coluna opcional), página do produto (coluna só com permissão, sem
   consultas sem permissão), `VariantStockScreen` (endereço, indisponível, voltar, somente
   leitura, variante arquivada, troca de loja com consulta lenta via `twoStores`, sessão
   encerrada).

## Complexity Tracking

| Violation | Why Needed | Simpler Alternative Rejected Because |
| --------- | ---------- | ------------------------------------ |
| Extração de `shared/domain/decimalInput.ts` alterando `pricing/domain/money.ts` (mudança fora do domínio novo) | O custo unitário precisa do mesmo analisador do formato brasileiro, com 6 casas | Copiar o analisador em `inventory` duplicaria ~50 linhas de regra monetária que divergiriam com o tempo; a extração é coberta pelos testes existentes de `money.test.ts` |
