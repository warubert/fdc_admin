# Implementation Plan: Preços — consultar e definir o preço em BRL de cada variante

**Branch**: `feat/precos-variantes` | **Date**: 2026-12-18 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/004-precos-variantes/spec.md`

## Summary

Exibir, na tabela de variantes da página do produto, o preço vigente de cada variante (ou "Sem
preço") e permitir que quem tem escrita de catálogo defina ou altere esse preço num diálogo
próprio. O valor digitado no formato brasileiro é validado e normalizado por funções puras de
texto e enviado ao `PUT /variants/{id}/price` como string exata com até duas casas, sem ponto
flutuante; zero exige confirmação. O preço vive num domínio (`frontend/src/pricing`) e num slice
(`prices`) próprios, limpos na troca de loja, no fim da sessão e na troca de lista de variantes.
Também é verificado o `.gitignore` da raiz, criado nesta branch.

## Technical Context

**Language/Version**: TypeScript 5.9, Node conforme `.nvmrc`

**Primary Dependencies**: Next.js 16, React 19, Redux Toolkit 2 + react-redux 9, openapi-fetch
0.17 (cliente tipado de `src/api/generated/catalog.ts`), Tailwind CSS v4. Nenhuma dependência nova.

**Storage**: N/A (estado só em memória; ADR-013)

**Testing**: Vitest 5 + Testing Library (jsdom), testes ao lado dos módulos (`*.test.ts(x)`),
fakes de gateway em `application/testing/`

**Target Platform**: navegador (Admin same-site com a API em `localhost`)

**Project Type**: aplicação web (frontend em `frontend/`)

**Performance Goals**: até 25 consultas de preço por página de variantes, em paralelo, sem
bloquear a lista; definir um preço em < 30 s (SC-002)

**Constraints**: dinheiro só como texto decimal (Princípio V); nenhum status não documentado
presumido (Princípio II); 320 px sem rolagem horizontal; sem log de credenciais

**Scale/Scope**: 1 domínio novo (~10 módulos), alterações pontuais em 4 módulos existentes

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Princípio | Como o plano cumpre | Status |
| --------- | ------------------- | ------ |
| I. Backend como autoridade | Permissões só orientam a UI; `403`/`404`/`422` da API decidem; o painel não calcula preço | ✅ |
| II. Contratos OpenAPI | Só `GET`/`PUT /variants/{id}/price` do contrato, via cliente tipado; tipos não editados; `429` não presumido (D1) | ✅ |
| III. Tenant e troca de contexto | Slice `prices` limpo em `tenantContextReset`/`sessionEnded`; `settle` descarta respostas de contexto antigo; consultas usam `requestScope` | ✅ |
| IV. Credenciais | Nada é logado; cliente autenticado existente; sem persistência | ✅ |
| V. Integridade de dados | Valor sempre string; parse/format por texto; gravação sem repetição automática; erros sem perder o campo; preço separado de variante no estado | ✅ |
| VI. Testes primeiro | Cada tarefa começa por teste que falha (domínio → gateway → thunks/slice → UI) | ✅ |
| VII. Escopo incremental | Sem estoque, custo, margem, listas de preço ou preço na lista de produtos; sem dependências novas | ✅ |
| VIII. TDD/DDD/Clean/SOLID | Camadas domain/application/infrastructure/state/ui; regras em funções puras; gateway por porta; slice por domínio | ✅ |
| Restrições técnicas / UX mínima | Carregando, falha, sem preço, sem permissão por linha; 320 px | ✅ |

Re-check pós-design (Phase 1): sem violações; nenhuma entrada em Complexity Tracking.

## Fronteiras e camadas (Princípio VIII)

- **Domínio `pricing`** (novo): `domain/money.ts` (parse, normalização, formatação, zero) e
  `domain/price.ts` (`VariantPrice`, `PriceInputError`). Sem React, Redux ou HTTP.
- **Aplicação**: `application/ports.ts` (`PriceGateway`, `PricingDeps`),
  `application/priceThunks.ts` (`loadVariantPrice`, `setVariantPrice`),
  `application/testing/fakePriceGateway.ts`.
- **Infraestrutura**: `infrastructure/httpPriceGateway.ts` ([contrato](contracts/price-gateway.md)).
- **Estado**: `state/pricesSlice.ts`, `state/priceSelectors.ts` ([data-model](data-model.md)).
- **UI**: `ui/VariantPriceCell.tsx`, `ui/PriceFormDialog.tsx`, `ui/priceMessages.ts`
  ([contrato de UI](contracts/ui-price.md)); estilos com os módulos existentes
  (`shared/ui/styles.ts`, `catalog/ui/catalogStyles.ts`); combinação nova reutilizada →
  `pricing/ui/priceStyles.ts`.
- **Dependências entre domínios**: `pricing` importa de `catalog` apenas `CatalogError`, `Result`,
  `catalogHttp`, `settle`/`DISCARDED`/`catalogThunkCreator` e a ação `loadVariantPage.pending`
  (para limpar). `catalog/ui` (seção e tabela de variantes) compõe os componentes de `pricing/ui`.

## Alterações em módulos existentes

| Arquivo | Mudança |
| ------- | ------- |
| `frontend/src/catalog/application/catalogThunk.ts` | exportar `catalogThunkCreator` (sem mudar os criadores existentes) |
| `frontend/src/store/store.ts` | registrar `pricesSlice` em `combineSlices`; `StoreDeps` inclui `PricingDeps`; `priceGateway` padrão HTTP |
| `frontend/src/catalog/ui/VariantTable.tsx` | coluna "Preço" e ação "Definir/Alterar preço" via props (`renderPrice`, `priceAction`) |
| `frontend/src/catalog/ui/ProductVariantsSection.tsx` | despachar `loadVariantPrice` para as variantes carregadas; estado `{ kind: 'price', variant }` no `DialogState`; abrir `PriceFormDialog`; status "Preço salvo." |
| `frontend/src/catalog/ui/testing/renderProducts.tsx` (e afins) | aceitar `priceGateway` falso |
| `docs/frontend_admin_plano.md` | seção "Evidências da etapa 6" (gates e roteiro), sem marcar a etapa como concluída antes do aceite do lojista |

## Project Structure

### Documentation (this feature)

```text
specs/004-precos-variantes/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   ├── price-gateway.md
│   └── ui-price.md
├── checklists/requirements.md
├── decisoes-autonomas.md
└── tasks.md            # /speckit-tasks
```

### Source Code (repository root)

```text
.gitignore                                   # criado nesta branch (verificar)
frontend/src/
├── pricing/
│   ├── domain/
│   │   ├── money.ts            (+ money.test.ts)
│   │   └── price.ts
│   ├── application/
│   │   ├── ports.ts
│   │   ├── priceThunks.ts      (+ priceThunks.test.ts)
│   │   └── testing/fakePriceGateway.ts
│   ├── infrastructure/
│   │   └── httpPriceGateway.ts (+ httpPriceGateway.test.ts)
│   ├── state/
│   │   ├── pricesSlice.ts      (+ pricesSlice.test.ts)
│   │   └── priceSelectors.ts   (+ priceSelectors.test.ts)
│   └── ui/
│       ├── priceMessages.ts    (+ priceMessages.test.ts)
│       ├── VariantPriceCell.tsx (+ VariantPriceCell.test.tsx)
│       └── PriceFormDialog.tsx (+ PriceFormDialog.test.tsx)
├── catalog/ui/
│   ├── VariantTable.tsx                 (alterado + teste)
│   └── ProductVariantsSection.tsx       (alterado; testes de integração da página)
└── store/store.ts                       (alterado)
```

**Structure Decision**: aplicação web única em `frontend/`, com o novo domínio `pricing`
seguindo exatamente o layout do domínio `catalog` (DDD por contexto, Clean Architecture por
pasta).

## Estratégia de testes (TDD)

1. `money.test.ts`: tabela de entradas → saídas/erros (research R3), `formatBrl`,
   `toPriceInputValue`, `isZeroAmount`, `isAmount`; inclui um teste que garante que valores com
   mais de 15 dígitos significativos (`"999999999999.99"`) passam intactos.
2. `httpPriceGateway.test.ts`: cada linha do contrato do gateway, corpo exato do `PUT`.
3. `priceThunks.test.ts` + `pricesSlice.test.ts`: `404` → `missing`; falhas → `failed`;
   resposta atrasada descartada após `tenantContextReset`; `requestId` obsoleto ignorado;
   `loadVariantPage.pending` limpa; `setVariantPrice` sem repetição e grava o valor enviado.
4. UI (`VariantPriceCell`, `PriceFormDialog`, `VariantTable`, página do produto): textos e
   papéis do contrato de UI, perfil somente leitura, variante arquivada, confirmação de zero,
   erros que mantêm o valor, `not_found` fecha e recarrega, troca de loja com consulta lenta
   (`twoStores`), descarte de alterações.

## Complexity Tracking

Sem violações a justificar.
