# Implementation Plan: Publicação de produto e frete

**Branch**: `main` (sem branch dedicada; nenhuma foi solicitada) | **Date**: 2026-12-29 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/015-publicacao-frete/spec.md`

## Summary

Etapa 20 do plano do Admin. Três entregas sobre contratos já versionados e tipos já gerados na
etapa 19 (`src/api/generated/storefront.ts` e `shipping.ts`; nenhuma mudança de contrato):

1. **Seção "Vitrine" na página do produto** (`/produtos/{id}`): lê o estado de publicação
   (`GET /api/v1/admin/storefront/products/{id}`), publica direto (`POST …/publish`) e retira com
   confirmação (`POST …/unpublish`), com mensagens próprias para `409 product_not_publishable` e
   `409 invalid_transition`; relê quando o estado do produto no catálogo muda.
2. **Área "Vitrine"** (`/vitrine`, menu com `storefront.content.read`): lista paginada dos
   produtos publicados (`GET /api/v1/admin/storefront/products`, 25 por página), com link para a
   página do produto.
3. **Área "Frete"** (`/frete`, menu com `shipping.read`): formulário único com dias de preparo,
   regiões (faixa de CEP) e modalidades; validação local de todos os limites do contrato e detecção
   de faixas sobrepostas, marcadas no campo; um `PUT /api/v1/admin/shipping/settings` com a
   configuração inteira; somente leitura sem `shipping.manage`; proteção de alterações não salvas.

Dois módulos novos por domínio, no padrão de `team/` e `materials/`: `src/storefront/`
(publicação de produto) e `src/shipping/` (regras de entrega). Regras puras (CEP, faixas,
sobreposição, validação, conversão do formulário para o corpo do `PUT`) ficam em `domain/`, sem
React, Redux nem HTTP. Rótulos em português das quatro permissões novas entram em
`team/domain/permissionLabels.ts`. O plano do Admin ganha as evidências da etapa 20.

## Technical Context

**Language/Version**: TypeScript (strict) com Node conforme `.nvmrc`

**Primary Dependencies**: Next.js (App Router; versão do lockfile, consultar
`node_modules/next/dist/docs/`), React, Redux Toolkit + react-redux, openapi-fetch +
openapi-typescript (tipos já gerados em `src/api/generated/storefront.ts` e `shipping.ts`),
Tailwind CSS v4, lucide-react. Nenhuma dependência nova.

**Storage**: somente memória (slices `storefront` e `shipping`); nada persistido no navegador.

**Testing**: Vitest + Testing Library (jsdom), fakes de gateway em `application/testing/`,
`renderWithStore`; validação manual no navegador com o backend local (FR-022).

**Target Platform**: navegador (painel em `http://localhost:5173`, API em `http://localhost:3000`).

**Project Type**: aplicação web (frontend; backend em repositório irmão).

**Performance Goals**: uma requisição por consulta e por mutação; validação e detecção de
sobreposição locais em O(n log n) sobre até 200 regiões (instantâneas).

**Constraints**: backend como autoridade (a validação local só orienta); status não documentados
→ `unexpected`; mutações nunca repetidas automaticamente; dinheiro como texto decimal exato;
troca de loja descarta dados e respostas pendentes; tela de 360 px sem rolagem horizontal;
Tailwind só com tokens e módulos de estilos.

**Scale/Scope**: 3 rotas de vitrine + 1 lista; 2 operações de frete; até 200 regiões × 5
modalidades; 2 páginas novas (`/vitrine`, `/frete`), 1 seção nova, 1 diálogo.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Princípio | Avaliação |
| --- | --- |
| I. Backend como autoridade | ✅ Permissões só orientam (menu, seção, botões, modo leitura); visibilidade e estado vêm do servidor; validação local do frete não substitui a do servidor (`422` tratado); `403` recarrega permissões via `settle`; nenhum `tenant_id` enviado. |
| II. Contratos OpenAPI | ✅ Rotas e tipos de `openapi-admin-storefront.yaml` e `openapi-admin-shipping.yaml` (gerados na etapa 19); nenhuma rota presumida; respostas validadas de forma estrita (fora do contrato → `unexpected`). Lacuna conhecida: o `422` do frete não indica campo nem regiões (ADR-033) — tratada com detecção local (research R3). |
| III. Isolamento de tenant | ✅ Slices zeram em `tenantContextReset`/`sessionEnded`; thunks descartam respostas de outra versão de contexto; formulário de frete protegido por `UnsavedChanges` e recarregado na nova loja. |
| IV. Credenciais e dados | ✅ Nenhum log; nenhum dado pessoal novo; nada em storage. |
| V. Integridade | ✅ Tarifas e subtotais como texto decimal exato (`parseDecimalInput`), sem ponto flutuante; publicar/retirar/salvar sem repetição automática e com botões bloqueados; `409/422/413/503` com mensagens sem perder o formulário; publicação e produto continuam conceitos distintos (slice próprio, sem campo no produto). |
| VI. Testes primeiro | ✅ Tarefas de teste antes de cada implementação (domínio, gateway, slice/selectors, UI); cobre permissões por papel, troca de loja, erros, carregamento e listas vazias; validação manual com backend local no aceite. |
| VII. Escopo incremental | ✅ Só a etapa 20; vitrine completa (etapa 22) e pedidos (21) não são antecipados; a área "Vitrine" nasce só com a lista de publicados (clarify). |
| VIII. Práticas de design | ✅ Domínio puro (`shipping/domain`, `storefront/domain`), portas + gateways HTTP, thunks fora dos reducers, reducers/selectors testados primeiro, componentes só de apresentação; estado do formulário de frete local ao componente. |

Resultado: sem violações. Reavaliado após a Fase 1: sem mudanças.

## Project Structure

### Documentation (this feature)

```text
specs/015-publicacao-frete/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   ├── storefront-gateway.md
│   ├── shipping-gateway.md
│   └── ui-routes.md
├── decisoes-autonomas.md
├── checklists/requirements.md
└── tasks.md            # /speckit-tasks
```

### Source Code (repository root)

```text
frontend/src/
├── app/(painel)/vitrine/page.tsx             # monta PublishedProductsScreen
├── app/(painel)/frete/page.tsx               # monta ShippingScreen
├── identity/domain/navigation.ts             # + áreas "Vitrine" (storefront.content.read) e "Frete" (shipping.read)
├── identity/ui/AdminShell.tsx                # + ícones das áreas novas; links do menu com confirmDiscard() (research R5)
├── store/store.ts                            # + storefrontSlice, shippingSlice, gateways e Deps
├── team/domain/permissionLabels.ts           # + 4 rótulos (FR-020)
├── catalog/ui/ProductDetailScreen.tsx        # + <ProductPublicationSection> (com storefront.content.read)
├── storefront/
│   ├── domain/publication.ts                 # ProductPublication, PublishedProduct, publicationView(), isPublishable()
│   ├── application/ports.ts                  # StorefrontGateway, StorefrontDeps, StorefrontError
│   ├── application/publicationThunks.ts      # loadPublication, publishProduct, unpublishProduct, loadPublishedProducts
│   ├── application/testing/fakeStorefrontGateway.ts
│   ├── infrastructure/httpStorefrontGateway.ts
│   ├── state/storefrontSlice.ts              # publication (produto atual) + published (lista)
│   ├── state/storefrontSelectors.ts          # selectCanReadStorefront, selectCanManageStorefront, …
│   └── ui/
│       ├── ProductPublicationSection.tsx     # estado, publicar, retirar
│       ├── UnpublishDialog.tsx               # confirmação da retirada
│       ├── PublishedProductsScreen.tsx       # /vitrine
│       ├── PublishedProductList.tsx
│       ├── storefrontMessages.ts
│       ├── storefrontRoute.ts                # STOREFRONT_PATH = '/vitrine'
│       └── testing/renderStorefront.tsx
└── shipping/
    ├── domain/postalCode.ts                  # normalizar/validar/formatar CEP
    ├── domain/shippingSettings.ts            # tipos, formulário ↔ configuração, validação, sobreposição, corpo do PUT
    ├── application/ports.ts                  # ShippingGateway, ShippingDeps, ShippingError
    ├── application/shippingThunks.ts         # loadShippingSettings, saveShippingSettings
    ├── application/testing/fakeShippingGateway.ts
    ├── infrastructure/httpShippingGateway.ts
    ├── state/shippingSlice.ts
    ├── state/shippingSelectors.ts            # selectCanReadShipping, selectCanManageShipping, …
    └── ui/
        ├── ShippingScreen.tsx                # AccessDenied | leitura | formulário
        ├── ShippingSettingsView.tsx          # somente leitura
        ├── ShippingSettingsForm.tsx          # formulário único
        ├── RegionFields.tsx
        ├── MethodFields.tsx
        ├── shippingMessages.ts
        ├── shippingRoute.ts                  # SHIPPING_PATH = '/frete'
        └── testing/renderShipping.tsx
docs/frontend_admin_plano.md                  # etapa 20 concluída + evidências
```

**Structure Decision**: dois módulos de domínio novos (research R1), reaproveitando
`catalogThunkCreator`/`settle`/`DISCARDED`, os auxiliares de `catalog/infrastructure/catalogHttp.ts`
(`attempt`, `errorWithCode`, `isRecord`), `parseDecimalInput`/`formatBrl`, `Dialog`, `AccessDenied`,
`ListPagination`, `UnsavedChanges` e os módulos de estilos existentes.

## Complexity Tracking

Sem violações a justificar.
