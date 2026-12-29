---

description: "Tarefas da publicação de produto e do frete (etapa 20)"
---

# Tasks: Publicação de produto e frete

**Input**: Design documents from `/specs/015-publicacao-frete/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/storefront-gateway.md,
contracts/shipping-gateway.md, contracts/ui-routes.md, quickstart.md

**Tests**: obrigatórios (constituição, Princípios VI e VIII — TDD). Cada tarefa de teste é escrita
primeiro e precisa falhar antes da implementação correspondente.

**Organization**: tarefas agrupadas por história do spec (US1 publicação, US2 frete, US3 lista de
publicados).

## Format: `[ID] [P?] [Story] Description`

- **[P]**: pode rodar em paralelo (arquivos diferentes, sem dependência pendente)
- **[Story]**: história do spec (US1, US2, US3)
- Caminhos relativos à raiz do repositório; código em `frontend/src/`

---

## Phase 1: Setup

**Purpose**: confirmar o ambiente e as referências antes de codificar

- [X] T001 Confirmar que `frontend/src/api/generated/storefront.ts` contém `/api/v1/admin/storefront/products`, `/{product_id}`, `/{product_id}/publish`, `/{product_id}/unpublish` e os schemas `ProductPublicationState`/`ProductPublicationList`, e que `frontend/src/api/generated/shipping.ts` contém `/api/v1/admin/shipping/settings` e `ShippingSettingsInput` (sem regenerar nem editar tipos; `npm run api:generate` sem diff); ler `frontend/node_modules/next/dist/docs/` sobre rotas do App Router e `frontend/node_modules/@reduxjs/toolkit/skills/model-redux-state/` antes de criar páginas e slices

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: datas, rótulos de permissão, áreas do menu e o núcleo do módulo `storefront/` (usado por US1 e US3)

**⚠️ CRITICAL**: US1 e US3 dependem desta fase; US2 depende só das datas e das áreas do menu

### Testes (escrever primeiro, confirmar a falha)

- [X] T002 [P] Testes de `frontend/src/shared/domain/dateTime.test.ts`: `formatUnixDateTime(segundos)` e `formatIsoDateTime(rfc3339)` produzem `dd/mm/aaaa hh:mm` em pt-BR no fuso do ambiente de teste (fixar `TZ` no teste) e texto inválido volta como veio (research.md R8)
- [X] T003 [P] Testes de `frontend/src/team/domain/permissionLabels.test.ts` (criar ou estender): "Ver a vitrine", "Gerir a vitrine", "Ver o frete", "Gerir o frete" para `storefront.content.read`, `storefront.content.manage`, `shipping.read`, `shipping.manage`; permissão desconhecida continua com o identificador (FR-020)
- [X] T004 [P] Testes do domínio em `frontend/src/storefront/domain/publication.test.ts`: `publicationView` para os três estados e `canOfferPublish`/`canOfferUnpublish` conforme data-model.md `ProductPublication.published`, `ProductPublication.visible`, `ProductPublication.catalogStatus`
- [X] T005 [P] Testes do gateway em `frontend/src/storefront/infrastructure/httpStorefrontGateway.test.ts` com `fetch` falso, conforme contracts/storefront-gateway.md: rotas e métodos das quatro operações; conversão de `200` para data-model.md `ProductPublication.*` e `PublishedProduct.*` (`publishedAt` em segundos, `catalogStatus` no enum); corpo fora do contrato → `unexpected`; `409` com `product_not_publishable`/`invalid_transition` → `{kind:'conflict', reason}`; `409` com outro código → só `conflict`; `401/403/404/422/503` mapeados; `500` e `429` → `unexpected`; `TypeError` → `network`; `listPublished` envia `limit`/`offset`; mutações não recebem `signal` e não são repetidas
- [X] T006 [P] Fake configurável `frontend/src/storefront/application/testing/fakeStorefrontGateway.ts` (`createFakeStorefrontGateway`, `publication(...)`, `publishedProduct(...)`, resultados fixos/sequência/promessa controlada, registro de chamadas)
- [X] T007 [P] Estender `frontend/src/identity/domain/navigation.test.ts`: ordem das áreas com "Vitrine" (`storefront.content.read`) e "Frete" (`shipping.read`) entre "Materiais" e "Equipe"; por papel conforme a tabela de contracts/ui-routes.md (owner, administrator, catalog_manager, customer_manager, auditor, inventory_manager)

### Implementação

- [X] T008 [P] Implementar `frontend/src/shared/domain/dateTime.ts` (no formato de `frontend/src/inventory/domain/stockFormat.ts`) até T002 passar
- [X] T009 [P] Acrescentar os quatro rótulos em `frontend/src/team/domain/permissionLabels.ts` até T003 passar
- [X] T010 [P] Implementar `frontend/src/storefront/domain/publication.ts` (tipos com os campos de data-model.md `ProductPublication.productId`, `ProductPublication.published`, `ProductPublication.publishedAt`, `ProductPublication.catalogStatus`, `ProductPublication.visible`, `PublishedProduct.productId`, `PublishedProduct.name`, `PublishedProduct.slug`, `PublishedProduct.catalogStatus`, `PublishedProduct.publishedAt`, `PublishedProduct.visible` e `StorefrontError`; `publicationView`, `canOfferPublish`, `canOfferUnpublish`) até T004 passar
- [X] T011 Acrescentar as áreas "Vitrine" (`storefront.content.read`) e "Frete" (`shipping.read`) em `frontend/src/identity/domain/navigation.ts` e os ícones `Store`/`Truck` em `frontend/src/identity/ui/AdminShell.tsx` até T007 passar (as rotas `/vitrine` e `/frete` são criadas em US3 e US2)
- [X] T012 Implementar `frontend/src/storefront/application/ports.ts` e `frontend/src/storefront/infrastructure/httpStorefrontGateway.ts` (cliente tipado `createAuthorizedClient<paths>` de `storefront.ts`; `attempt`, `errorWithCode`/`errorCode` de `catalog/infrastructure/catalogHttp.ts` com o conjunto de códigos do módulo; validação estrita de data-model.md `ProductPublication.catalogStatus` e `PublishedProduct.catalogStatus` (enum), `ProductPublication.publishedAt` (inteiro ou nulo) e `PublishedProduct.publishedAt` (inteiro)) até T005 passar
- [X] T013 Testes dos thunks em `frontend/src/storefront/application/publicationThunks.test.ts` com o fake de T006: `loadPublication`, `publishProduct`, `unpublishProduct`, `loadPublishedProducts` (página 1-based → `offset = (page-1)*25`, `limit = 25`) resolvem com o valor da porta; rejeitam com o erro e `meta.discarded = false`; `meta.discarded = true` com `tenantContextReset` durante a chamada; `403` dispara `handleForbidden`; consultas usam `requestScope.signal()`
- [X] T014 Implementar `frontend/src/storefront/application/publicationThunks.ts` com `catalogThunkCreator<StorefrontDeps, StorefrontError>()` e `settle` até T013 passar
- [X] T015 [P] Testes do slice e selectors em `frontend/src/storefront/state/storefrontSlice.test.ts` e `storefrontSelectors.test.ts` conforme data-model.md "Slice `storefront`": `publication` guarda `productId`/`requestId`, só o último pedido vale, descarte ignorado, publish/unpublish substituem `data` do mesmo produto e ignoram outro; `published` com `page`, `items`, `total`; reset em `tenantContextReset` e `sessionEnded`; `selectCanReadStorefront`, `selectCanManageStorefront`, `selectProductPublication(state, productId)` (nulo para outro produto), `selectPublishedProducts`
- [X] T016 Implementar `frontend/src/storefront/state/storefrontSlice.ts` e `storefrontSelectors.ts` até T015 passar
- [X] T017 Registrar `storefrontSlice`, `storefrontGateway` (`createHttpStorefrontGateway(http)`) e `StorefrontDeps` em `frontend/src/store/store.ts`; estender `frontend/src/store/store.test.tsx` para conferir que o slice existe e zera na troca de loja e no fim da sessão (teste primeiro)

**Checkpoint**: núcleo da vitrine pronto; US1 e US3 podem começar

---

## Phase 3: User Story 1 - Publicar e retirar um produto da vitrine (Priority: P1) 🎯 MVP

**Goal**: seção "Vitrine" na página do produto com estado, publicar direto e retirar com confirmação.

**Independent Test**: produto ativo → publicar → "Publicado e visível"; retirar com confirmação → "Não publicado"; rascunho sem botão; recusas `409` com mensagem própria; auditor sem botões; gestor de estoque sem seção.

### Testes (escrever primeiro, confirmar a falha)

- [X] T018 [P] [US1] Testes de `frontend/src/storefront/ui/storefrontMessages.test.ts`: textos de contracts/ui-routes.md para sucesso, `product_not_publishable`, `invalid_transition`, `not_found`, `forbidden`, `unavailable`/`network`, `unexpected`/`validation`
- [X] T019 [P] [US1] Testes de `frontend/src/storefront/ui/UnpublishDialog.test.tsx`: título, texto com o nome do produto, "Cancelar" não envia e devolve o foco, "Retirar" envia uma vez com o botão bloqueado durante o envio, erro mostrado no diálogo sem fechar
- [X] T020 [US1] Helper `frontend/src/storefront/ui/testing/renderStorefront.tsx` (store com o fake de T006, membership com permissões configuráveis, troca de loja simulada)
- [X] T021 [US1] Testes de `frontend/src/storefront/ui/ProductPublicationSection.test.tsx`: carregando; os três estados com textos e data (data-model.md `ProductPublication.publishedAt`); "Publicar na vitrine" só para ativo não publicado com `storefront.content.manage`; explicação para rascunho/arquivado; publicar envia uma única vez, bloqueia o botão e chama `onStatus("Produto publicado na vitrine.")`; retirar abre o diálogo e, confirmado, chama `onStatus("Produto retirado da vitrine.")`; `409 product_not_publishable` e `invalid_transition` mostram a mensagem própria e relêem o estado; erro de leitura com "Tentar novamente"; sem manage (auditor) nenhum botão; mudança de `catalogStatus` dispara nova leitura (FR-006); troca de loja descarta a resposta pendente; durante a troca (`selectIsSwitchingTenant`) os botões ficam desabilitados (FR-018)
- [X] T022 [US1] Testes de integração na página em `frontend/src/catalog/ui/ProductDetailScreen.publication.test.tsx`: com `storefront.content.read` a seção "Vitrine" aparece após o cabeçalho; sem a permissão (perfil `inventory_manager`) a seção não aparece e o gateway da vitrine não é chamado; arquivar o produto na página relê a publicação e mostra "Publicado, mas oculto na loja"

### Implementação

- [X] T023 [P] [US1] Implementar `frontend/src/storefront/ui/storefrontMessages.ts` até T018 passar
- [X] T024 [P] [US1] Implementar `frontend/src/storefront/ui/UnpublishDialog.tsx` com `Dialog` de `frontend/src/shared/ui/` até T019 passar
- [X] T025 [US1] Implementar `frontend/src/storefront/ui/ProductPublicationSection.tsx` (props `productId`, `productName`, `catalogStatus`, `onStatus`; estilos dos módulos existentes, sem CSS novo; sem rolagem horizontal em 360 px, FR-021) até T021 passar
- [X] T026 [US1] Montar a seção em `frontend/src/catalog/ui/ProductDetailScreen.tsx`, renderizada só com `selectCanReadStorefront`, passando `product.status` como `catalogStatus`, até T022 passar sem quebrar os testes existentes de `ProductDetailScreen.*.test.tsx`

**Checkpoint**: US1 funcional e testável sozinha

---

## Phase 4: User Story 2 - Configurar o frete da loja (Priority: P1)

**Goal**: área "Frete" com leitura e formulário único que envia a configuração inteira, com validação local e sobreposição no campo.

**Independent Test**: proprietário configura preparo e duas regiões, salva e recarrega; sobreposição apontada nos campos sem envio; auditor só leitura; gestor de catálogo sem acesso.

### Testes de domínio e infraestrutura (escrever primeiro)

- [X] T027 [P] [US2] Testes de `frontend/src/shipping/domain/postalCode.test.ts`: aceita `01000000`, `01000-000`, com espaços nas pontas; recusa 7/9 dígitos, letras, hífen fora do lugar; normaliza para 8 dígitos; formata `00000-000` (data-model.md `ShippingRegion.postalCodeStart`, `ShippingRegion.postalCodeEnd`; research.md R9)
- [X] T028 [P] [US2] Testes de `frontend/src/shipping/domain/shippingSettings.test.ts` — conversões: `toShippingDraft` (CEP formatado, valores com vírgula, subtotal nulo → `''`), `emptyRegionDraft`/`emptyMethodDraft`, `isDraftEqual` ignora `key`, `toShippingInput` monta o corpo exato do contrato (CEP só dígitos, `currency: 'BRL'`, subtotal `null`, nomes com `trim`, sem `code`/`key`) — data-model.md `ShippingDraft`, `ShippingMethod.fee`, `ShippingMethod.freeShippingMinSubtotal`
- [X] T029 [P] [US2] Testes de validação em `frontend/src/shipping/domain/shippingSettings.validation.test.ts`, um caso por linha da tabela "Validação" de data-model.md: `ShippingSettings.preparationDays` (0–30, inteiro), lista de regiões (> 200), `ShippingRegion.name` (obrigatório, 80, duplicado), CEPs (obrigatório, inválido), faixa invertida, modalidades (> 5), `ShippingMethod.name` (obrigatório, 60, duplicado na região — mesmo nome em regiões diferentes é válido), `ShippingMethod.fee` (obrigatório, três casas, `9999999.99` válido e `10000000` inválido, zero válido), `ShippingMethod.freeShippingMinSubtotal` (vazio válido), `ShippingMethod.transitMinDays`/`transitMaxDays` (0–60, inteiro, mínimo > máximo)
- [X] T030 [P] [US2] Testes de `findOverlaps` em `frontend/src/shipping/domain/shippingSettings.overlap.test.ts`: sem sobreposição (faixas adjacentes `…999`/`…000` seguintes não sobrepõem), parcial, contida, idêntica, CEP de borda compartilhado, uma faixa larga sobre três outras (todas citadas), faixas inválidas ignoradas; erro `overlap` em `validateShippingDraft` cita os nomes das outras regiões (research.md R3)
- [X] T031 [P] [US2] Testes do gateway em `frontend/src/shipping/infrastructure/httpShippingGateway.test.ts` conforme contracts/shipping-gateway.md: `GET` converte `200` (versão 0 sem regiões; `updatedAt` nulo); validação estrita da resposta (moeda diferente de BRL, CEP fora do padrão, valor não decimal → `unexpected`); `PUT` envia exatamente o corpo recebido e converte `200`; `422` com `shipping_regions_overlap` → `{kind:'validation', reason}`; `422 validation_error` → só `validation`; `413` → `{kind:'validation', reason:'payload_too_large'}`; `401/403/503` mapeados; outros → `unexpected`; `TypeError` → `network`; `PUT` sem `signal` e nunca repetido
- [X] T032 [P] [US2] Fake configurável `frontend/src/shipping/application/testing/fakeShippingGateway.ts` (`createFakeShippingGateway`, `settings(...)`, `region(...)`, `method(...)`, registro de chamadas, promessa controlada)

### Implementação de domínio e infraestrutura

- [X] T033 [P] [US2] Implementar `frontend/src/shipping/domain/postalCode.ts` até T027 passar
- [X] T034 [US2] Implementar `frontend/src/shipping/domain/shippingSettings.ts` (tipos e regras de data-model.md `ShippingSettings.version`, `ShippingSettings.preparationDays`, `ShippingSettings.regions`, `ShippingSettings.updatedAt`, `ShippingSettings.updatedByUserId`, `ShippingRegion.name`, `ShippingRegion.postalCodeStart`, `ShippingRegion.postalCodeEnd`, `ShippingRegion.methods`, `ShippingMethod.code`, `ShippingMethod.name`, `ShippingMethod.fee`, `ShippingMethod.freeShippingMinSubtotal`, `ShippingMethod.transitMinDays`, `ShippingMethod.transitMaxDays`, `ShippingDraft`, `ShippingError`; conversões, `validateShippingDraft`, `findOverlaps`, `hasErrors`, `toShippingInput`; dinheiro com `parsePriceInput` e comparação por texto, sem ponto flutuante) até T028–T030 passarem
- [X] T035 [US2] Implementar `frontend/src/shipping/application/ports.ts` e `frontend/src/shipping/infrastructure/httpShippingGateway.ts` (validação estrita da resposta conforme data-model.md `ShippingSettings.version`, `ShippingSettings.preparationDays`, `ShippingSettings.updatedAt`, `ShippingSettings.updatedByUserId`, `ShippingRegion.postalCodeStart`, `ShippingRegion.postalCodeEnd`, `ShippingMethod.code`, `ShippingMethod.fee`, `ShippingMethod.freeShippingMinSubtotal`, `ShippingMethod.transitMinDays`, `ShippingMethod.transitMaxDays`) até T031 passar
- [X] T036 [US2] Testes dos thunks `frontend/src/shipping/application/shippingThunks.test.ts` (`loadShippingSettings` com `requestScope.signal()`, `saveShippingSettings`; erro; descarte na troca de loja; `403` → `handleForbidden`) e implementar `frontend/src/shipping/application/shippingThunks.ts` com `catalogThunkCreator<ShippingDeps, ShippingError>()`
- [X] T037 [US2] Testes do slice e selectors (`frontend/src/shipping/state/shippingSlice.test.ts`, `shippingSelectors.test.ts`: transições de data-model.md "Slice `shipping`", save substitui `data`, reset em `tenantContextReset`/`sessionEnded`, `selectCanReadShipping`, `selectCanManageShipping`, `selectShippingSettings`) e implementar `shippingSlice.ts`/`shippingSelectors.ts`
- [X] T038 [US2] Registrar `shippingSlice`, `shippingGateway` e `ShippingDeps` em `frontend/src/store/store.ts`, com teste em `frontend/src/store/store.test.tsx` primeiro

### Testes de navegação e UI (escrever primeiro)

- [X] T039 [P] [US2] Teste em `frontend/src/identity/ui/AdminShell.unsaved.test.tsx`: com um formulário sujo registrado, clicar num link do menu pede a confirmação; cancelar mantém a página; confirmar navega; sem formulário sujo navega direto (research.md R5)
- [X] T040 [P] [US2] Testes de `frontend/src/shipping/ui/shippingMessages.test.ts` (mensagens de validação e de erro de contracts/ui-routes.md)
- [X] T041 [US2] Helper `frontend/src/shipping/ui/testing/renderShipping.tsx` (store com o fake de T032, permissões configuráveis, troca de loja simulada)
- [X] T042 [US2] Testes de `frontend/src/shipping/ui/ShippingScreen.test.tsx` (leitura e acesso): sem `shipping.read` → acesso negado sem chamar o gateway; carregando; erro com "Tentar novamente"; loja sem regiões → mensagem de nenhuma região e zero dias; leitura (auditor) com CEP `00000-000`, tarifa "R$ 15,00", "Sem frete grátis"/"Frete grátis a partir de …", prazos e "Atualizado em …", sem campos nem "Salvar"; troca de loja descarta e relê
- [X] T043 [US2] Testes de `frontend/src/shipping/ui/ShippingSettingsForm.test.tsx` (edição, `shipping.manage`): editar preparo; adicionar/remover região e modalidade (sem remover a última modalidade; limites 5 e 200 desabilitam o botão); salvar envia um único `PUT` com a configuração inteira (corpo exato) e mostra "Frete salvo." e a resposta; botão bloqueado durante o envio; validação local marca campos com `aria-invalid`, mostra o resumo e foca o primeiro inválido sem enviar; sobreposição marcada nos campos das duas regiões citando a outra; `422 shipping_regions_overlap`, `422` sem código, `413`, `503` mostram a mensagem própria e preservam o que foi digitado; `useUnsavedChanges` ativo só com alteração e desligado após salvar; `beforeunload` registrado só com alteração; durante a troca de loja os campos e "Salvar" ficam desabilitados (FR-018)

### Implementação de navegação e UI

- [X] T044 [US2] Nos links do menu em `frontend/src/identity/ui/AdminShell.tsx`, chamar `confirmDiscard()` antes de navegar até T039 passar
- [X] T045 [P] [US2] Implementar `frontend/src/shipping/ui/shippingMessages.ts` e `shippingRoute.ts` até T040 passar
- [X] T046 [US2] Implementar `frontend/src/shipping/ui/ShippingScreen.tsx`, `ShippingSettingsView.tsx` e a rota `frontend/src/app/(painel)/frete/page.tsx` até T042 passar
- [X] T047 [US2] Implementar `frontend/src/shipping/ui/ShippingSettingsForm.tsx`, `RegionFields.tsx` e `MethodFields.tsx` (estado do rascunho no componente; estilos dos módulos existentes ou num `shippingStyles.ts`; 360 px sem rolagem horizontal) até T043 passar

**Checkpoint**: US2 funcional e testável sozinha

---

## Phase 5: User Story 3 - Ver os produtos publicados (Priority: P2)

**Goal**: área "Vitrine" (`/vitrine`) com a lista paginada dos publicados.

**Independent Test**: dois publicados (um arquivado) aparecem do mais recente ao mais antigo, com "Oculto" no arquivado; lista vazia; paginação; sem permissão, acesso negado.

### Testes (escrever primeiro)

- [X] T048 [P] [US3] Testes de `frontend/src/storefront/ui/PublishedProductList.test.tsx`: colunas/cartões com nome (link para `/produtos/{id}`), estado no catálogo em português, "Visível"/"Oculto" e "Publicado em" (data-model.md `PublishedProduct.name`, `PublishedProduct.catalogStatus`, `PublishedProduct.visible`, `PublishedProduct.publishedAt`)
- [X] T049 [US3] Testes de `frontend/src/storefront/ui/PublishedProductsScreen.test.tsx`: sem `storefront.content.read` → acesso negado sem consulta; carregando; erro com "Tentar novamente"; vazia com a mensagem de contracts/ui-routes.md; total ("1 produto publicado"/"N produtos publicados"); `?pagina=2` consulta `offset = 25`; navegação de páginas; troca de loja descarta e relê

### Implementação

- [X] T050 [P] [US3] Implementar `frontend/src/storefront/ui/PublishedProductList.tsx` (tabela em telas largas e cartões em 360 px, sem rolagem horizontal, FR-021) até T048 passar
- [X] T051 [US3] Implementar `frontend/src/storefront/ui/PublishedProductsScreen.tsx`, `storefrontRoute.ts` e a rota `frontend/src/app/(painel)/vitrine/page.tsx` (com `ListPagination` e `parsePageParam`) até T049 passar

**Checkpoint**: as três histórias funcionam

---

## Phase 6: Polish & Cross-Cutting Concerns

- [X] T052 Rodar os gates do workflow a partir de `frontend/` (`npm ci`, `npm run lint`, `npm run format:check`, `npm test`, `npm run api:generate`, `git ls-files --error-unmatch` dos sete tipos gerados, `git diff --exit-code -- src/api/generated`, `npm run build`) e corrigir o que falhar dentro do escopo
- [X] T053 Validação manual no navegador com o backend local, seguindo os 16 passos de `specs/015-publicacao-frete/quickstart.md` (FR-022), com os papéis proprietário, gestor de catálogo e auditor e a troca de loja; registrar problemas e corrigir os que bloqueiam
- [X] T054 Atualizar `docs/frontend_admin_plano.md`: etapa 20 marcada "(concluída)" na tabela somente após o aceite, e a seção "Evidências da etapa 20" (data, papéis sem credenciais, resultado de cada passo, gates); conferir os links relativos

---

## Dependencies & Execution Order

- **Setup (T001)** → **Foundational (T002–T017)**.
- **US1 (T018–T026)** depende de T002–T017.
- **US2** depende só das tarefas de datas e de áreas do menu da fase Foundational; pode rodar em paralelo com US1.
- **US3** depende só da fase Foundational.
- **Polish (T052–T054)** depois das três histórias; T054 só depois do aceite de T053.

Dentro de cada história: testes → implementação; domínio → gateway → thunks → slice → store → UI.

## Parallel Examples

- Foundational: T002–T007 juntos; depois T008, T009, T010 e T011 juntos.
- US1: T018 e T019 juntos; T023 e T024 juntos.
- US2: T027–T032 juntos; T039 e T040 juntos.
- US3: T048 em paralelo com T049 (arquivos diferentes).

## Implementation Strategy

1. MVP: Setup + Foundational + US1 (publicar pela página do produto já deixa a loja vendável com o
   frete já configurado na base).
2. US2 (frete), que junto com US1 completa o que a loja precisa para vender.
3. US3 (lista de publicados).
4. Gates, validação manual e documentação.
