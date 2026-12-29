---

description: "Tarefas da vitrine (etapa 22)"
---

# Tasks: Vitrine

**Input**: Design documents from `/specs/017-vitrine/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/content-gateway.md,
contracts/storefront-gateway.md, contracts/ui-routes.md, quickstart.md

**Tests**: obrigatórios (constituição, Princípios VI e VIII — TDD). Cada tarefa de teste é escrita
primeiro e precisa falhar antes da implementação correspondente.

**Organization**: tarefas agrupadas por história do spec (US1 informações e logo, US2 páginas, US3
banners, US4 coleções, US5 homepage, US6 configurações e domínios).

## Format: `[ID] [P?] [Story] Description`

- **[P]**: pode rodar em paralelo (arquivos diferentes, sem dependência pendente)
- **[Story]**: história do spec (US1 a US6)
- Caminhos relativos à raiz do repositório; código em `frontend/src/`

---

## Phase 1: Setup

**Purpose**: dependência de arraste e leitura das referências antes de codificar

- [X] T001 Instalar `@dnd-kit/core@^6.3.1`, `@dnd-kit/sortable@^10.0.0` e `@dnd-kit/utilities@^3.2.2` com `npm install` em `frontend/` (atualiza `frontend/package.json` e `frontend/package-lock.json`; nenhuma outra versão muda), e conferir que `npm ci` passa em seguida (plan.md Complexity Tracking, research.md R10)
- [X] T002 Ler `frontend/node_modules/next/dist/docs/` sobre layouts aninhados, rotas dinâmicas (`params` assíncrono) e `useSearchParams` com Suspense; `frontend/node_modules/@reduxjs/toolkit/skills/model-redux-state/`; e o README de `@dnd-kit/sortable` (sensores, `sortableKeyboardCoordinates`, `accessibility.announcements`). Confirmar em `frontend/src/api/generated/storefront.ts` as 45 rotas de contracts/content-gateway.md e contracts/storefront-gateway.md

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: peças compartilhadas (fuso, imagens, ordem, arraste), núcleo dos módulos `content/` e
`storefront/` (tipos, erros, gateways, slices, store), configurações para o fuso, navegação da área,
permissões e componentes de publicação e de produtos

**⚠️ CRITICAL**: US1 a US6 dependem desta fase

### Testes (escrever primeiro, confirmar a falha)

- [X] T003 [P] Estender `frontend/src/shared/domain/storeTime.test.ts`: `formatStoreUnix(seconds, timeZone)` em `America/Sao_Paulo` e `America/Recife` independente do `TZ` do ambiente; comportamento existente inalterado (research.md R5)
- [X] T004 [P] Testes de `frontend/src/shared/domain/imageFile.test.ts`: `checkImageFile` aceita `image/jpeg`, `image/png`, `image/webp` até 5 242 880 bytes, recusa outros tipos (`unsupported_type`) e tamanho maior (`too_large`) (data-model.md `ImageCheck`, `ContentImage.contentType`, `ContentImage.sizeBytes`)
- [X] T005 [P] Testes de `frontend/src/shared/domain/order.test.ts`: `moveItem(ids, from, to)` para frente, para trás, extremos e índices inválidos (lista intacta); `sameOrder` (data-model.md "Ordem")
- [X] T006 [P] Testes de `frontend/src/content/domain/publication.test.ts`: `validateSchedule` (início obrigatório e válido; fim opcional, depois do início e no futuro com relógio injetado; conversão no fuso dado) sobre data-model.md `Schedule.startsAt`, `Schedule.endsAt`, `ScheduleDraft`; tabela de transições de data-model.md "Transições" (`canOfferPublish`, `canOfferSchedule`, `canOfferUnpublish`, `canOfferDelete`) para `PublicationStatus` × `Banner.hasImage` × alterações não publicadas (research.md R4)
- [X] T007 [P] Testes do componente `frontend/src/shared/ui/SortableList.test.tsx` (jsdom): renderiza os itens na ordem, alça "Mover {nome}" focável, reordenação só por teclado (espaço, seta para baixo, espaço) chama `onReorder` com a nova ordem completa, Esc cancela sem chamar, `disabled` remove as alças; anúncios em português (research.md R10, contracts/ui-routes.md `SortableList`)
- [X] T008 [P] Testes de `frontend/src/content/infrastructure/contentHttp.test.ts` (ou no teste do gateway): mapa de erros comum de research.md R8 — `409` com código conhecido para a operação → `{kind:'conflict', reason}`, desconhecido → só `conflict`; `422` com `photo_too_large`/`unsupported_photo_type` → `{kind:'validation', reason}`; `413`/`422` → `validation`; `429` → `{kind:'unavailable', retryAfterSeconds}`; `500` → `unexpected`; `TypeError` → `network`
- [X] T009 [P] Testes de `frontend/src/storefront/domain/settings.test.ts`: `BRAZIL_TIME_ZONES` com os 16 fusos de research.md R12 e rótulos; `timeZoneOptions(current)` inclui um fuso fora da lista (data-model.md `StorefrontSettings.timezone`)
- [X] T010 [P] Testes do gateway de configurações em `frontend/src/storefront/infrastructure/httpStorefrontGateway.settings.test.ts`: `getSettings` converte data-model.md `StorefrontSettings.publicSlug`, `StorefrontSettings.isOpen`, `StorefrontSettings.currency`, `StorefrontSettings.timezone`, `StorefrontSettings.updatedAt`; corpo fora do contrato → `unexpected`; erros de contracts/storefront-gateway.md; os testes existentes da publicação de produto continuam verdes
- [X] T011 [P] Testes do slice `storefront` estendido em `frontend/src/storefront/state/storefrontSlice.test.ts` e selectors em `frontend/src/storefront/state/storefrontSelectors.test.ts`: estado inicial de data-model.md "Slice `storefront` (acréscimos)"; `loadStorefrontSettings` pending/fulfilled/rejected com `requestId` antigo e `meta.discarded` ignorados; `tenantContextReset` e `sessionEnded` zeram os acréscimos e preservam o comportamento `firstPageRequired` da etapa 20; `selectStoreTimeZone` devolve o fuso carregado ou `STORE_TIME_ZONE`; `selectCanReadStorefront`, `selectCanManageContent`, `selectCanManageStorefrontSettings` (research.md R14)
- [X] T012 [P] Testes do slice `content` em `frontend/src/content/state/contentSlice.test.ts`: estado inicial de data-model.md "Slice `content`"; `tenantContextReset` e `sessionEnded` voltam ao inicial (padrão de `frontend/src/identity/state/us3.test.ts`)
- [X] T013 [P] Teste de `frontend/src/team/domain/permissionLabels.test.ts`: `storefront.settings.manage` → "Gerir configurações da vitrine" (research.md R14)
- [X] T014 [P] Testes de `frontend/src/storefront/ui/StorefrontAreaNav.test.tsx` (jsdom): sete links com os rótulos e endereços de contracts/ui-routes.md "Layout", `aria-current="page"` na seção atual (inclusive em sub-rotas como `/vitrine/paginas/{id}`), "Produtos publicados" só ativo em `/vitrine`
- [X] T015 [P] Testes de `frontend/src/storefront/domain/productNames.test.ts`: `resolveNames` usa a lista de publicados, depois a consulta ao catálogo, e devolve `{ name: null, visible: false }` sem nome; `visible = false` dos publicados preservado (data-model.md `ProductNameEntry.name`, `ProductNameEntry.visible`, research.md R6)
- [X] T016 [P] Testes do thunk `loadProductNames` em `frontend/src/storefront/application/productNameThunks.test.ts` com o fake: lê publicados em páginas de 100 até o `total` (máximo 10 páginas), consulta o catálogo só para os ausentes e só com `catalog.products.read`, descarta resultado de outra versão de contexto
- [X] T017 [P] Testes de `frontend/src/storefront/ui/ProductPickerDialog.test.tsx` (jsdom): lista paginada (25) dos publicados com "Não aparece na loja" para `visible = false`; incluídos desabilitados com "Já incluído"; modo um-por-vez chama `onAdd(productId)`; modo múltiplo respeita o máximo e chama `onConfirm(ids)`; vazio com a mensagem de contracts/ui-routes.md; erro com "Tentar de novo"
- [X] T018 [P] Testes de `frontend/src/content/ui/PublicationPanel.test.tsx` e `frontend/src/content/ui/ScheduleDialog.test.tsx` (jsdom): rótulos de situação, "No ar"/"Fora do ar", datas no fuso informado, aviso "Alterações não publicadas", botões conforme `canOffer*` e ausentes sem permissão; diálogo de agendamento com os erros de contracts/ui-routes.md `ScheduleDialog`, desabilitado com "Carregando o fuso da loja…" enquanto o fuso não carrega, envia `Schedule` em segundos UTC
- [X] T019 [P] Testes de `frontend/src/content/ui/ContentImageField.test.tsx` (jsdom): prévia baixada pelo `download` com URL de objeto revogada ao desmontar e ao trocar; recusa local de tipo e tamanho sem chamar o envio; mensagens do servidor para `photo_too_large`/`unsupported_photo_type`; remover pede confirmação; sem permissão, só a prévia

### Implementação

- [X] T020 [P] Acrescentar `formatStoreUnix` a `frontend/src/shared/domain/storeTime.ts` (T003)
- [X] T021 [P] Criar `frontend/src/shared/domain/imageFile.ts` (data-model.md `ImageCheck`, `ContentImage.contentType`, `ContentImage.sizeBytes`) (T004) e `frontend/src/shared/domain/order.ts` (T005)
- [X] T022 [P] Criar `frontend/src/shared/ui/SortableList.tsx` sobre `@dnd-kit/core` + `@dnd-kit/sortable` com `PointerSensor`, `TouchSensor` (atraso curto), `KeyboardSensor` + `sortableKeyboardCoordinates`, anúncios e instruções em português; recebe `items` (`id`, `label`, conteúdo) e emite `onReorder(ids)` usando `moveItem` (T007)
- [X] T023 Extrair `rawBody` de `frontend/src/media/infrastructure/httpEntityPhotoGateway.ts` para `frontend/src/shared/infrastructure/rawBody.ts` e reutilizá-lo lá, sem mudar comportamento (testes de `media/` continuam verdes)
- [X] T024 Criar `frontend/src/content/domain/publication.ts` (tipos comuns de data-model.md "Comuns": `PublicationStatus`, `ContentImage`, `Seo`, `Schedule`, `ScheduleDraft`, `PublicationTrail`; `validateSchedule`; `canOffer*`) e `frontend/src/content/domain/contentError.ts` (`ContentError.kind`, `ContentError.reason`, `ContentError.retryAfterSeconds`, motivos de research.md R8) (T006)
- [X] T025 Criar `frontend/src/content/infrastructure/contentHttp.ts` com o mapa de erros por operação, conversores de `ContentImage`/`Seo`/`PublicationTrail` e o download de imagem em `blob`, reaproveitando `attempt`, `errorCode`, `isRecord`, `COMMON_ERRORS`, `noContent` de `catalog/infrastructure/catalogHttp.ts` e `parseRetryAfter` (T008)
- [X] T026 Criar `frontend/src/content/application/ports.ts` (`ContentGateway` completo de contracts/content-gateway.md, `ContentDeps` com `contentGateway`, `objectUrls`, `requestScope`, `clock`), `frontend/src/content/application/testing/fakeContentGateway.ts` (fábricas `storeInformationView(...)`, `page(...)`, `banner(...)`, `contentImage(...)`, resultados programáveis e registro de chamadas) e `frontend/src/content/infrastructure/httpContentGateway.ts` com o esqueleto `createHttpContentGateway(options)` sobre `createAuthorizedClient<StorefrontPaths>` (métodos preenchidos nas histórias)
- [X] T027 Criar `frontend/src/content/state/contentSlice.ts` e `frontend/src/content/state/contentSelectors.ts` com o estado inicial e o reset (T012)
- [X] T028 Estender `frontend/src/storefront/domain/publication.ts` (`StorefrontError.reason` com os motivos novos de research.md R8 e `retryAfterSeconds`) e criar `frontend/src/storefront/domain/settings.ts` (data-model.md `StorefrontSettings.publicSlug`, `StorefrontSettings.isOpen`, `StorefrontSettings.currency`, `StorefrontSettings.timezone`, `StorefrontSettings.updatedAt`; `BRAZIL_TIME_ZONES`, `timeZoneOptions`) (T009)
- [X] T029 Estender `frontend/src/storefront/application/ports.ts` com todos os métodos de contracts/storefront-gateway.md (assinaturas), o fake `frontend/src/storefront/application/testing/fakeStorefrontGateway.ts` (fábricas `collection(...)`, `collectionSummary(...)`, `homepage(...)`, `section(...)`, `settings(...)`, `domain(...)`) e implementar `getSettings` em `frontend/src/storefront/infrastructure/httpStorefrontGateway.ts` (T010)
- [X] T030 Criar `frontend/src/storefront/application/settingsThunks.ts` com `loadStorefrontSettings` (via `catalogThunkCreator<StorefrontDeps, StorefrontError>` e `settle`) e estender `frontend/src/storefront/state/storefrontSlice.ts` e `storefrontSelectors.ts` com os acréscimos de data-model.md, o reset e os selectors de permissão e fuso (T011)
- [X] T031 Registrar `contentSlice` em `combineSlices` e `contentGateway: createHttpContentGateway(http)` em `makeStore` de `frontend/src/store/store.ts`, com `ContentDeps` em `StoreDeps`; acrescentar `storefront.settings.manage` a `frontend/src/team/domain/permissionLabels.ts` (T013)
- [X] T032 Criar `frontend/src/storefront/ui/StorefrontAreaNav.tsx` (Client Component que também despacha `loadStorefrontSettings` uma vez por loja) e `frontend/src/app/(painel)/vitrine/layout.tsx` (Server Component que só o monta acima dos filhos; sem `storefront.content.read`, só o filho decide o `AccessDenied`); `frontend/src/app/(painel)/vitrine/page.tsx` continua montando `PublishedProductsScreen` (T014)
- [X] T033 Criar `frontend/src/storefront/domain/productNames.ts` (data-model.md `ProductNameEntry.name`, `ProductNameEntry.visible`) e `frontend/src/storefront/application/productNameThunks.ts` (`loadProductNames`), com `productNames` no slice (T015, T016)
- [X] T034 Criar `frontend/src/storefront/ui/ProductPickerDialog.tsx` sobre `Dialog` e `listPublished` (T017)
- [X] T035 Criar `frontend/src/content/ui/PublicationPanel.tsx`, `PublishedBlock.tsx`, `ScheduleDialog.tsx`, `ConfirmActionDialog.tsx` (retirar/excluir), `contentMessages.ts` (mensagens comuns e por motivo de contracts/ui-routes.md), `contentRoute.ts` e `contentStyles.ts` (tokens e módulos de estilos existentes) (T018)
- [X] T036 Criar `frontend/src/content/ui/useContentImageUrl.ts` (mesmo desenho de `media/ui/useEntityPhotoUrl.ts`) e `frontend/src/content/ui/ContentImageField.tsx` com `checkImageFile` (T019)
- [X] T037 Criar `frontend/src/content/ui/testing/renderContent.tsx` e estender `frontend/src/storefront/ui/testing/renderStorefront.tsx` (store com fakes, permissões por papel, fuso carregado)

**Checkpoint**: fundação pronta — as histórias podem começar.

---

## Phase 3: User Story 1 - Informações da loja e logo (Priority: P1) 🎯 MVP

**Goal**: editar, publicar e comparar as informações da loja, com logo no rascunho.

**Independent Test**: quickstart passo 2.

### Testes (escrever primeiro)

- [X] T038 [P] [US1] Testes de `frontend/src/content/domain/storeInformation.test.ts`: `emptyDraft`, `draftFrom`, `validateStoreInformationDraft` para cada regra de data-model.md `StoreInformation.displayName`, `StoreInformation.description`, `StoreInformation.contactEmail`, `StoreInformation.contactPhone`, `Address.state`, `Address.city`, `Address.postalCode`, `Address.street`, `SocialLinks.instagramUrl` (e demais links), `Seo.title`, `Seo.description`; `toStoreInformationInput` (aparar, vazio → `null`, endereço vazio → `null`, sem `logo`); `hasUnpublishedChanges` (nunca publicado, igual, campo diferente, logo diferente por `id`)
- [X] T039 [P] [US1] Testes de `frontend/src/content/infrastructure/httpContentGateway.storeInformation.test.ts`: as seis operações de "Informações da loja" de contracts/content-gateway.md (rota, método, corpo inteiro, arquivo cru com `Content-Type`), conversão de `StoreInformationView`, códigos `store_information_draft_missing`, `photo_too_large`, `unsupported_photo_type`; só `GET` usa `signal` e é repetido após renovar a sessão
- [X] T040 [P] [US1] Testes de `frontend/src/content/application/storeInformationThunks.test.ts`: `loadStoreInformation`, `saveStoreInformation`, `publishStoreInformation`, `uploadLogo` (relê as informações após o envio), `removeLogo` (`404` tratado como já removido, com releitura); descarte por versão de contexto; `403` chama `handleForbidden`; reducers aplicam a `StoreInformationView` devolvida
- [X] T041 [P] [US1] Testes de `frontend/src/content/ui/StoreInformationScreen.test.tsx` (jsdom): carregamento, erro com "Tentar de novo", formulário vazio com "Nunca publicado." e logo indisponível sem rascunho; erros no campo sem envio; salvar envia o corpo inteiro e mostra "Alterações não publicadas"; publicar atualiza o bloco "Publicado"; `422` do servidor mantém o digitado; auditor vê só leitura; gestor de catálogo edita; troca de loja descarta dados e pede confirmação com alteração não salva

### Implementação

- [X] T042 [US1] Criar `frontend/src/content/domain/storeInformation.ts` (data-model.md `StoreInformation.*`, `Address.*`, `SocialLinks.*`, `StoreInformationView.*`) e `frontend/src/content/domain/contentDiff.ts` (T038)
- [X] T043 [US1] Implementar as operações de informações e logo em `frontend/src/content/infrastructure/httpContentGateway.ts` (T039)
- [X] T044 [US1] Criar `frontend/src/content/application/storeInformationThunks.ts` e os reducers de `information` em `contentSlice.ts` (T040)
- [X] T045 [US1] Criar `frontend/src/content/ui/StoreInformationForm.tsx`, `StoreInformationScreen.tsx` e `frontend/src/app/(painel)/vitrine/informacoes/page.tsx` conforme contracts/ui-routes.md `/vitrine/informacoes` (T041)

**Checkpoint**: US1 funcional e testável sozinha.

---

## Phase 4: User Story 2 - Páginas institucionais (Priority: P2)

**Goal**: listar, criar, editar, publicar, agendar, retirar e excluir páginas.

**Independent Test**: quickstart passo 3.

### Testes (escrever primeiro)

- [X] T046 [P] [US2] Testes de `frontend/src/content/domain/page.test.ts`: `PageDraft`, validação de data-model.md `Page.slug`, `PageContent.title`, `PageContent.body`, `PageContent.seo`; `toPageInput`; `isSlugLocked` (data-model.md `Page.status`: bloqueado fora de `draft`); `hasUnpublishedChanges` para página
- [X] T047 [P] [US2] Testes de `frontend/src/content/infrastructure/httpContentGateway.pages.test.ts`: as oito operações de "Páginas" de contracts/content-gateway.md, query `status`/`limit`/`offset`, conversão de `Page` (enums de data-model.md `Page.status` validados, `Page.isLive`, `Page.scheduledStartAt`, `Page.scheduledEndAt`), códigos `page_slug_taken`, `page_slug_locked`, `content_published`, `invalid_transition`
- [X] T048 [P] [US2] Testes de `frontend/src/content/application/pageThunks.test.ts`: `loadPages` (página e filtro), `loadPage`, `createPage`, `savePage`, `deletePage`, `publishPage`, `schedulePage`, `unpublishPage` (`409 invalid_transition` relê a página); resultado ambíguo de `createPage` não repete (research.md R9); reducers de `pages` e `page`
- [X] T049 [P] [US2] Testes de `frontend/src/content/ui/PagesScreen.test.tsx` e `frontend/src/content/ui/PageDetailScreen.test.tsx` (jsdom): lista com colunas, filtro e página no endereço, vazios; criação navega ao detalhe; erro de slug no campo; endereço bloqueado em publicada/agendada e liberado após retirar; publicar/agendar/retirar/excluir conforme situação e com confirmação; mensagens por motivo; `404` "Página não encontrada."; auditor só leitura

### Implementação

- [X] T050 [US2] Criar `frontend/src/content/domain/page.ts` (data-model.md `Page.*`, `PageContent.*`) (T046)
- [X] T051 [US2] Implementar as operações de páginas em `frontend/src/content/infrastructure/httpContentGateway.ts` (T047)
- [X] T052 [US2] Criar `frontend/src/content/application/pageThunks.ts` e os reducers de `pages`/`page` em `contentSlice.ts` (T048)
- [X] T053 [US2] Criar `frontend/src/content/ui/PagesScreen.tsx`, `PageForm.tsx`, `PageCreateScreen.tsx`, `PageDetailScreen.tsx` e as rotas `frontend/src/app/(painel)/vitrine/paginas/page.tsx`, `paginas/nova/page.tsx`, `paginas/[paginaId]/page.tsx` (Suspense onde houver `useSearchParams`) (T049)

**Checkpoint**: US2 funcional.

---

## Phase 5: User Story 3 - Banners e imagem (Priority: P2)

**Goal**: listar, criar, editar, enviar imagem, publicar, agendar, retirar e excluir banners.

**Independent Test**: quickstart passos 4 e 7.

### Testes (escrever primeiro)

- [X] T054 [P] [US3] Testes de `frontend/src/content/domain/banner.test.ts`: `BannerDraft` e validação de data-model.md `Banner.placement`, `Banner.sortOrder`, `BannerContent.title`, `BannerContent.subtitle`, `BannerContent.targetUrl` (vazio, `https://`, `/caminho`, recusa `//x`, `http://`, `www.x`); `toBannerInput`; `hasUnpublishedChanges` com imagem por `id`
- [X] T055 [P] [US3] Testes de `frontend/src/content/infrastructure/httpContentGateway.banners.test.ts`: as onze operações de "Banners" de contracts/content-gateway.md, query `status`/`placement`, conversão de `Banner` (data-model.md `Banner.hasImage`, `Banner.status`, `BannerContent.image`), códigos `banner_image_required`, `content_published`, `invalid_transition`, `photo_too_large`, `unsupported_photo_type`; `createBanner` nunca repetido
- [X] T056 [P] [US3] Testes de `frontend/src/content/application/bannerThunks.test.ts`: leitura, criação (ambígua → releitura da lista e sinal para a tela, sem reenvio, research.md R9), edição, exclusão, publicar/agendar/retirar, envio e remoção de imagem com releitura do banner; reducers de `banners`/`banner`
- [X] T057 [P] [US3] Testes de `frontend/src/content/ui/BannersScreen.test.tsx` e `frontend/src/content/ui/BannerDetailScreen.test.tsx` (jsdom): lista com filtros no endereço; criar; criação ambígua mostra a mensagem e não reenvia; sem imagem, publicar/agendar indisponíveis com a explicação; com imagem, prévia e publicação; bloco "Publicado" com "Imagem: enviada em …"; auditor só leitura

### Implementação

- [X] T058 [US3] Criar `frontend/src/content/domain/banner.ts` (data-model.md `Banner.*`, `BannerContent.*`) (T054)
- [X] T059 [US3] Implementar as operações de banners e imagem em `frontend/src/content/infrastructure/httpContentGateway.ts` (T055)
- [X] T060 [US3] Criar `frontend/src/content/application/bannerThunks.ts` e os reducers de `banners`/`banner` em `contentSlice.ts` (T056)
- [X] T061 [US3] Criar `frontend/src/content/ui/BannersScreen.tsx`, `BannerForm.tsx`, `BannerCreateScreen.tsx`, `BannerDetailScreen.tsx` e as rotas `frontend/src/app/(painel)/vitrine/banners/page.tsx`, `banners/novo/page.tsx`, `banners/[bannerId]/page.tsx` (T057)

**Checkpoint**: US3 funcional.

---

## Phase 6: User Story 4 - Coleções e ordem dos produtos (Priority: P2)

**Goal**: listar, criar, editar, publicar, retirar e excluir coleções; acrescentar, remover e
reordenar produtos.

**Independent Test**: quickstart passo 5 (e a recusa por uso na homepage do passo 6).

### Testes (escrever primeiro)

- [X] T062 [P] [US4] Testes de `frontend/src/storefront/domain/collection.test.ts`: `CollectionDraft` e validação de data-model.md `Collection.name`, `Collection.slug`, `Collection.description`; `isCollectionSlugLocked` (data-model.md `Collection.status`); `canAddProduct` (data-model.md `Collection.productIds`, 200)
- [X] T063 [P] [US4] Testes de `frontend/src/storefront/infrastructure/httpStorefrontGateway.collections.test.ts`: as dez operações de "Coleções" de contracts/storefront-gateway.md, conversão de `Collection`/`CollectionSummary` (data-model.md `CollectionSummary.productCount`), códigos `collection_slug_taken`, `collection_slug_locked`, `collection_in_use`, `collection_product_duplicate`, `invalid_transition`; ordem enviada inteira
- [X] T064 [P] [US4] Testes de `frontend/src/storefront/application/collectionThunks.test.ts`: leitura, criação, edição, exclusão, publicar/retirar, acrescentar/remover produto e reordenar aplicando a `Collection` devolvida; descarte por contexto; `403` → `handleForbidden`
- [X] T065 [P] [US4] Testes de `frontend/src/storefront/ui/CollectionsScreen.test.tsx` e `frontend/src/storefront/ui/CollectionDetailScreen.test.tsx` (jsdom): lista e vazio; criar; endereço bloqueado quando publicada; produtos com nomes resolvidos e "Não aparece na loja"; acrescentar pelo seletor; remover; reordenar por teclado mostra "Salvar ordem"/"Descartar ordem" e envia a permutação completa; ordem não salva conta como alteração não salva; mensagens por motivo; auditor sem alças nem botões

### Implementação

- [X] T066 [US4] Criar `frontend/src/storefront/domain/collection.ts` (data-model.md `Collection.*`, `CollectionSummary.*`) (T062)
- [X] T067 [US4] Implementar as operações de coleções em `frontend/src/storefront/infrastructure/httpStorefrontGateway.ts` (T063)
- [X] T068 [US4] Criar `frontend/src/storefront/application/collectionThunks.ts` e os reducers de `collections`/`collection` no slice (T064)
- [X] T069 [US4] Criar `frontend/src/storefront/ui/CollectionsScreen.tsx`, `CollectionForm.tsx`, `CollectionCreateScreen.tsx`, `CollectionDetailScreen.tsx`, `CollectionProducts.tsx` (com `SortableList` e `ProductPickerDialog`), `storefrontContentMessages.ts` e as rotas `frontend/src/app/(painel)/vitrine/colecoes/page.tsx`, `colecoes/nova/page.tsx`, `colecoes/[colecaoId]/page.tsx` (T065)

**Checkpoint**: US4 funcional.

---

## Phase 7: User Story 5 - Homepage: seções e ordem (Priority: P2)

**Goal**: compor, reordenar, publicar e retirar a homepage.

**Independent Test**: quickstart passo 6.

### Testes (escrever primeiro)

- [X] T070 [P] [US5] Testes de `frontend/src/storefront/domain/homepage.test.ts`: rascunhos por tipo e `validateSectionDraft` sobre data-model.md `Section.kind`, `Section.bannerPlacement`, `Section.collectionId`, `Section.productIds` (1–24, distintos), `Section.title`, `Section.body`; `toSectionInput`; `hasUnpublishedHomepageChanges` ignorando `id`/`position`; `MAX_SECTIONS`
- [X] T071 [P] [US5] Testes de `frontend/src/storefront/infrastructure/httpStorefrontGateway.homepage.test.ts`: as sete operações de "Homepage" de contracts/storefront-gateway.md; conversão da união `Section` com `kind` desconhecido → `unexpected`; `homepage_empty`, `invalid_transition`; `404` da criação; `createSection` nunca repetido
- [X] T072 [P] [US5] Testes de `frontend/src/storefront/application/homepageThunks.test.ts`: `loadHomepage`; `loadCollectionOptions` (páginas de 100 até uma página incompleta, no máximo 10); `createSection` acrescenta a `Section` devolvida e, ambígua, relê a homepage sem reenviar (research.md R9); `saveSection` substitui; `deleteSection` (`204`) remove; `reorderSections`, `publishHomepage`, `unpublishHomepage` substituem a homepage
- [X] T073 [P] [US5] Testes de `frontend/src/storefront/ui/HomepageScreen.test.tsx` e `frontend/src/storefront/ui/SectionFormDialog.test.tsx` (jsdom): blocos "Rascunho (N de 30 seções)" e "Publicado"; resumos por tipo com nome da coleção e quantidade de produtos; acrescentar indisponível com 30; publicar indisponível sem seções; formulário por tipo com erros; editar mantém o tipo; reordenar por teclado e salvar; mensagens de `homepage_empty`/`invalid_transition`; auditor só leitura

### Implementação

- [X] T074 [US5] Criar `frontend/src/storefront/domain/homepage.ts` (data-model.md `Section.*`, `Homepage.*`) (T070)
- [X] T075 [US5] Implementar as operações da homepage em `frontend/src/storefront/infrastructure/httpStorefrontGateway.ts` (T071)
- [X] T076 [US5] Criar `frontend/src/storefront/application/homepageThunks.ts` (inclui `loadCollectionOptions`) e os reducers de `homepage` e das opções de coleção no slice (T072)
- [X] T077 [US5] Criar `frontend/src/storefront/ui/HomepageScreen.tsx`, `SectionFormDialog.tsx`, `SectionSummary.tsx` e `frontend/src/app/(painel)/vitrine/homepage/page.tsx` (opções de coleção por `loadCollectionOptions`, research.md R11: páginas de 100 até esgotar, no máximo 10) (T073)

**Checkpoint**: US5 funcional.

---

## Phase 8: User Story 6 - Configurações públicas e domínios (Priority: P3)

**Goal**: abrir/fechar a vitrine, escolher o fuso e gerir domínios, só com `storefront.settings.manage`.

**Independent Test**: quickstart passos 8 a 10.

### Testes (escrever primeiro)

- [X] T078 [P] [US6] Testes de `frontend/src/storefront/domain/domain.test.ts`: `validateHostname` para cada resultado de data-model.md `Domain.hostname` (esquema, caminho, porta, IP, `localhost`, curinga, sem ponto, rótulo inválido, tamanho 4–253, normalização); `MAX_DOMAINS`
- [X] T079 [P] [US6] Testes de `frontend/src/storefront/infrastructure/httpStorefrontGateway.domains.test.ts`: `saveSettings` (corpo `{ is_open, timezone, currency: 'BRL' }`), `listDomains`, `registerDomain` (`domain_taken`), `removeDomain`; conversão de data-model.md `Domain.status`, `Domain.createdAt`
- [X] T080 [P] [US6] Testes de `frontend/src/storefront/application/settingsThunks.test.ts` (acréscimos): `saveStorefrontSettings`, `loadDomains`, `registerDomain`, `removeDomain`; reducers de `settings` e `domains`
- [X] T081 [P] [US6] Testes de `frontend/src/storefront/ui/SettingsScreen.test.tsx` (jsdom): slug em leitura; abrir/fechar com diálogo de confirmação; salvar fuso; domínios com situação, limite de 5, erros no campo antes do envio, `409 domain_taken`, remover com confirmação, nota de verificação; gestor de catálogo e auditor em leitura, sem formulário nem botões

### Implementação

- [X] T082 [US6] Criar `frontend/src/storefront/domain/domain.ts` (data-model.md `Domain.*`) (T078)
- [X] T083 [US6] Implementar `saveSettings` e as operações de domínios em `frontend/src/storefront/infrastructure/httpStorefrontGateway.ts` (T079)
- [X] T084 [US6] Acrescentar os thunks a `frontend/src/storefront/application/settingsThunks.ts` e os reducers de `settings`/`domains` (T080)
- [X] T085 [US6] Criar `frontend/src/storefront/ui/SettingsScreen.tsx`, `DomainList.tsx` e `frontend/src/app/(painel)/vitrine/configuracoes/page.tsx` (T081)

**Checkpoint**: todas as histórias funcionais.

---

## Phase 9: Polish & Cross-Cutting Concerns

- [X] T086 [P] Teste de troca de loja integrado em `frontend/src/storefront/ui/storefrontTenantSwitch.test.tsx` (jsdom): com dados de informações, uma página, uma coleção, a homepage e as configurações carregados e uma resposta pendente, `tenantContextReset` descarta tudo, revoga as URLs de objeto e ignora a resposta atrasada (SC-006, FR-022)
- [X] T087 [P] Teste semântico das listas em `frontend/src/content/ui/contentLists.test.tsx` (jsdom): nas listas de páginas, banners, coleções e domínios, cada célula tem `data-label` com o rótulo da coluna (base dos cartões em tela pequena), localizando por papéis e rótulos; a ausência de rolagem horizontal em 360 px é conferida no roteiro manual (T090, quickstart passo 12)
- [X] T088 Atualizar `frontend/README.md` com a seção "Vitrine" (módulos `content/` e `storefront/`, rotas, permissões, imagens, ordenação com dnd-kit) (research.md R15)
- [X] T089 Rodar os gates de quickstart.md "Automatizado" a partir de `frontend/` (`npm ci`, `npm run lint`, `npm run format:check`, `npm test`, `npm run api:generate`, `git ls-files --error-unmatch …`, `git diff --exit-code -- src/api/generated`, `npm run build`), corrigir o que falhar e apagar `frontend/.vitest/` se existir
- [X] T090 Executar o roteiro manual de quickstart.md com o backend local (proprietário, gestor de catálogo, auditor e troca de loja), corrigir problemas bloqueantes e registrar o resultado de cada passo (SC-007)
- [X] T091 Marcar a etapa 22 como concluída em `docs/frontend_admin_plano.md` e acrescentar "Evidências da etapa 22" (arquivos, verificações, roteiro manual, pendências), só depois de T089 e T090 aprovados

---

## Dependencies & Execution Order

- **Setup (Phase 1)** → **Foundational (Phase 2)** → histórias.
- **US1 (P1)** primeiro (MVP). **US2, US3, US4, US5** dependem só da fundação e podem seguir em
  paralelo; US5 usa `listCollections` do gateway (T067) por meio de `loadCollectionOptions` (T072/T076): se US4
  não estiver pronta, implementar `listCollections` no gateway antes.
- **US6 (P3)** depende só da fundação (o fuso já é lido na fundação).
- **Polish** depois das histórias; T091 só após T089 e T090.
- Dentro de cada história: testes → domínio → gateway → thunks/slice → UI e rotas.

## Parallel Example: User Story 2

```text
T046 page.test.ts | T047 httpContentGateway.pages.test.ts | T048 pageThunks.test.ts | T049 PagesScreen/PageDetailScreen tests
```

## Implementation Strategy

1. Phase 1 e 2; validar a navegação da área e os componentes compartilhados.
2. US1 (MVP): informações da loja e logo — demonstrável sozinha.
3. US2 a US5 em sequência (ou em paralelo), cada uma validada pelo seu passo do quickstart.
4. US6.
5. Polish: gates, roteiro manual, documentação e evidências.

## Phase 10: Convergence

- [X] T092 Exibir na homepage, no rascunho e no publicado, o nome de cada produto das seções de produtos em destaque, com a marca "não aparece na loja", também para quem só lê, per FR-014 (partial)
- [X] T093 Mostrar no campo "Domínio" a recusa `422` do cadastro ("Domínio inválido ou limite atingido."), per US6/AC3 (partial)
