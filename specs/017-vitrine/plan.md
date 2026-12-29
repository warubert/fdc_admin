# Implementation Plan: Vitrine

**Branch**: `main` (sem branch dedicada; nenhuma foi solicitada) | **Date**: 2026-12-29 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/017-vitrine/spec.md`

## Summary

Etapa 22 do plano do Admin, sobre o contrato da vitrine já gerado na etapa 19
(`src/api/generated/storefront.ts`, v1.0.0). Nenhum contrato muda.

1. **Área "Vitrine" com seções** (`/vitrine/**`, layout com navegação por abas): Produtos
   publicados (etapa 20, sem mudança de comportamento), Informações da loja, Páginas, Banners,
   Coleções, Homepage e Configurações.
2. **Conteúdo com rascunho e publicação** (contexto Content do backend, ADR-028): informações da
   loja com logo; páginas e banners com publicar, agendar (no fuso da loja) e retirar; imagem do
   banner. Rascunho e publicado sempre em blocos separados, com "Alterações não publicadas"
   calculado por função pura.
3. **Merchandising** (contexto Storefront): coleções com produtos escolhidos da lista de publicados,
   reordenação por arrastar e soltar (dnd-kit) e publicação; homepage com quatro tipos de seção,
   reordenação por arraste, publicação e retirada.
4. **Configurações e domínios**: abrir/fechar a vitrine, fuso brasileiro, slug público fixo,
   domínios `pending` (até 5), só com `storefront.settings.manage`.
5. Imagens (logo, banner) conferidas antes do envio e baixadas com o token, no padrão de
   `src/media/`; troca de loja descarta tudo; rótulos de permissão da vitrine na "Equipe" quando
   faltarem; evidências da etapa 22 no plano do Admin após o aceite.

## Technical Context

**Language/Version**: TypeScript (strict) com Node conforme `.nvmrc`

**Primary Dependencies**: Next.js 16 (App Router; consultar `node_modules/next/dist/docs/` antes de
criar layouts e rotas dinâmicas), React 19, Redux Toolkit + react-redux, openapi-fetch +
openapi-typescript, Tailwind CSS v4, lucide-react. **Nova**: `@dnd-kit/core` (6.x),
`@dnd-kit/sortable` (10.x) e `@dnd-kit/utilities` (3.x) — clarify; justificativa em Complexity
Tracking.

**Storage**: somente memória (slices `content` e `storefront`); nada persistido no navegador.

**Testing**: Vitest + Testing Library (jsdom), fakes de gateway em `application/testing/`,
`renderWithStore`; validação manual no navegador com o backend local (clarify, SC-007).

**Target Platform**: navegador (painel em `http://localhost:5173`, API em `http://localhost:3000`).

**Project Type**: aplicação web (frontend; backend em repositório irmão).

**Performance Goals**: uma requisição por consulta e por mutação; cada mutação devolve o recurso e o
painel aplica a resposta sem reler a lista, exceto após envio/remoção de imagem (relê o dono, R7),
exclusão de página/banner/coleção (relê a lista) e resposta ambígua de criação (R9); a lista
de publicados para nomes é lida no máximo uma vez por abertura de coleção/homepage (R6).

**Constraints**: backend como autoridade (situação, "no ar", transições, limites); status não
documentados → `unexpected` (exceto `429`, R8); mutações nunca repetidas automaticamente; criação
de banner e de seção não idempotente; datas como segundos Unix UTC, exibidas no fuso da loja;
imagens só por `fetch` com token e URL de objeto liberada; troca de loja descarta dados e respostas
pendentes; tela de 360 px sem rolagem horizontal; Tailwind só com tokens e módulos de estilos.

**Scale/Scope**: 45 rotas novas do contrato (6 já usadas na etapa 20); até 30 seções, 200 produtos
por coleção, 5 domínios; listas de páginas/banners/coleções paginadas por `limit`/`offset` (até 100).
~10 páginas novas no App Router, ~12 diálogos.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Princípio | Avaliação |
| --- | --- |
| I. Backend como autoridade | ✅ Permissões e `canOffer*` só orientam; situação, `is_live`, vigência e limites vêm do servidor e os `409` decidem; nenhuma vigência recalculada no cliente; nenhum `tenant_id` enviado; `403` recarrega permissões via `settle`. |
| II. Contratos OpenAPI | ✅ Rotas e tipos de `openapi-admin-storefront.yaml` (já no `api:generate`); validação estrita das respostas. Lacunas registradas: `429` não documentado (R8); sem rota admin para baixar a imagem **publicada** (R7); sem nome do produto nas coleções e seções (R6); fuso da loja só nas configurações da vitrine (R5). |
| III. Isolamento de tenant | ✅ Slices zeram em `tenantContextReset`/`sessionEnded`; thunks descartam respostas de outra versão de contexto; URLs de objeto de imagens revogadas na troca; formulários com `useUnsavedChanges`. |
| IV. Credenciais e dados | ✅ Imagens só com o token, nunca por URL pública; e-mail/telefone da loja são dados públicos da própria loja; nada em log ou storage. |
| V. Integridade | ✅ Sem dinheiro nesta etapa; nenhuma mutação repetida; criação não idempotente recarrega antes de nova tentativa (R9); `429` respeita `Retry-After`; `409/422/503` sem perder o formulário; conteúdo, publicação de produto e catálogo permanecem distintos. |
| VI. Testes primeiro | ✅ Tarefas de teste antes de cada implementação (domínio, gateways, slices/selectors, thunks, UI); cobre permissões por papel, troca de loja, erros, carregamento, listas vazias e reordenação por teclado; validação manual com backend local. |
| VII. Escopo incremental | ✅ Só a etapa 22; indicadores (23) não antecipados; sem editor rico, prévia da loja, auditoria ou verificação de domínio. Dependência nova justificada (Complexity Tracking). |
| VIII. Práticas de design | ✅ Dois contextos como no backend (`content/` e `storefront/`, R1); domínio puro (rascunhos, validação, diferenças rascunho×publicado, transições, ordem, fusos); portas + gateways HTTP; thunks fora dos reducers; reducers/selectors testados primeiro; componentes de apresentação; a ordenação por arraste fica num componente compartilhado que só emite a nova ordem. |

Resultado: sem violações. Reavaliado após a Fase 1: sem mudanças.

## Project Structure

### Documentation (this feature)

```text
specs/017-vitrine/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   ├── content-gateway.md
│   ├── storefront-gateway.md
│   └── ui-routes.md
├── decisoes-autonomas.md
├── checklists/requirements.md
└── tasks.md            # /speckit-tasks
```

### Source Code (repository root)

```text
frontend/
├── package.json / package-lock.json           # + @dnd-kit/core, @dnd-kit/sortable, @dnd-kit/utilities
└── src/
    ├── app/(painel)/vitrine/
    │   ├── layout.tsx                         # StorefrontAreaNav (abas) + filhos
    │   ├── page.tsx                           # Produtos publicados (existente)
    │   ├── informacoes/page.tsx               # StoreInformationScreen
    │   ├── paginas/page.tsx                   # PagesScreen
    │   ├── paginas/nova/page.tsx              # PageCreateScreen
    │   ├── paginas/[paginaId]/page.tsx        # PageDetailScreen
    │   ├── banners/page.tsx                   # BannersScreen
    │   ├── banners/novo/page.tsx              # BannerCreateScreen
    │   ├── banners/[bannerId]/page.tsx        # BannerDetailScreen
    │   ├── colecoes/page.tsx                  # CollectionsScreen
    │   ├── colecoes/nova/page.tsx             # CollectionCreateScreen
    │   ├── colecoes/[colecaoId]/page.tsx      # CollectionDetailScreen
    │   ├── homepage/page.tsx                  # HomepageScreen
    │   └── configuracoes/page.tsx             # SettingsScreen (configurações + domínios)
    ├── store/store.ts                         # + contentSlice, contentGateway, storefront estendido
    ├── team/domain/permissionLabels.ts        # rótulos storefront.* (se ausentes)
    ├── shared/domain/storeTime.ts             # + formatação de segundos Unix com fuso explícito (R5)
    ├── shared/domain/imageFile.ts             # conferência JPEG/PNG/WebP ≤ 5 MiB (R7)
    ├── shared/ui/SortableList.tsx             # dnd-kit: mouse, toque, teclado, anúncios pt-BR (R10)
    ├── content/                               # Content (ADR-028): informações, páginas, banners
    │   ├── domain/storeInformation.ts         # tipos, rascunho, validação, toInput, hasUnpublished
    │   ├── domain/page.ts                     # tipos, rascunho, validação, toInput
    │   ├── domain/banner.ts                   # tipos, rascunho, validação (destino), toInput
    │   ├── domain/publication.ts              # PublicationStatus, canOffer*, schedule (draft→Schedule)
    │   ├── domain/contentDiff.ts              # rascunho × publicado (FR-004)
    │   ├── application/ports.ts               # ContentGateway, ContentDeps
    │   ├── application/storeInformationThunks.ts
    │   ├── application/pageThunks.ts
    │   ├── application/bannerThunks.ts
    │   ├── application/testing/fakeContentGateway.ts
    │   ├── infrastructure/httpContentGateway.ts
    │   ├── state/contentSlice.ts
    │   ├── state/contentSelectors.ts
    │   └── ui/ (telas, formulários, PublicationPanel, ScheduleDialog, ContentImageField, mensagens, rotas, estilos)
    └── storefront/                            # Storefront (ADR-028/030): existente + novos
        ├── domain/collection.ts               # tipos, rascunho, validação, ordem
        ├── domain/homepage.ts                 # seções, rascunhos por tipo, validação, diff
        ├── domain/settings.ts                 # BRAZIL_TIME_ZONES, rascunho
        ├── domain/domain.ts                   # validação de hostname, limite
        ├── domain/productNames.ts             # resolução de nomes (R6)
        ├── application/ports.ts               # StorefrontGateway estendido
        ├── application/collectionThunks.ts
        ├── application/homepageThunks.ts
        ├── application/settingsThunks.ts
        ├── infrastructure/httpStorefrontGateway.ts   # + rotas novas
        ├── state/storefrontSlice.ts           # + collections, homepage, settings, domains, productNames
        ├── state/storefrontSelectors.ts
        └── ui/ (StorefrontAreaNav, telas, ProductPickerDialog, SectionFormDialog, mensagens, rotas)
docs/frontend_admin_plano.md                   # etapa 22 concluída + evidências (após o aceite)
frontend/README.md                             # seção "Vitrine" (módulos content/ e storefront/)
```

**Structure Decision**: dois módulos de domínio espelhando os donos do backend (R1), reaproveitando
`catalogThunkCreator`/`settle`/`DISCARDED`, `catalog/infrastructure/catalogHttp.ts` (`attempt`,
`errorCode`, `errorWithCode`, `isRecord`, `COMMON_ERRORS`, `noContent`), `rawBody` e o padrão de
download/URL de objeto de `src/media/`, `parseRetryAfter`, `storeLocalToUnixSeconds`/
`unixToStoreLocalInput`, `Dialog`, `AccessDenied`, `UnsavedChanges`, `listPagination` e os módulos
de estilos existentes. A ordenação usa um único componente compartilhado (`SortableList`).

## Complexity Tracking

| Violação / acréscimo | Por que é necessário | Alternativa mais simples rejeitada porque |
| --- | --- | --- |
| Dependências novas `@dnd-kit/core`, `@dnd-kit/sortable`, `@dnd-kit/utilities` (Princípio VII) | O clarify escolheu arrastar e soltar com mouse, toque e teclado; o dnd-kit traz sensores de ponteiro, toque e teclado e anúncios para leitores de tela, compatível com React 19 (peer `>=16.8`). | Arraste nativo do HTML5 não funciona em toque nem teclado; arraste próprio com Pointer Events reimplementaria acessibilidade e colisões (mais código e risco). Opção "nativo + botões" foi recusada no clarify. |
