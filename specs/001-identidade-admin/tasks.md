---

description: "Lista de tarefas da Etapa 3 — Identidade administrativa"
---

# Tasks: Identidade administrativa — login, sessão, logout e seleção de loja

**Input**: Design documents from `specs/001-identidade-admin/`

**Prerequisites**: [plan.md](plan.md), [spec.md](spec.md), [research.md](research.md),
[data-model.md](data-model.md), [contracts/](contracts/), [quickstart.md](quickstart.md)

**Tests**: Tests are MANDATORY (constitution, Principles VI and VIII - TDD): every user story includes test tasks that are written first and must fail before implementation.

**Organization**: Tasks are grouped by user story to enable independent implementation and testing of each story.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (US1, US2, US3, US4)
- Include exact file paths in descriptions

## Path Conventions

- Aplicação web única em `frontend/` (ver [plan.md → Project Structure](plan.md#project-structure)).
- Testes ficam ao lado dos módulos (`*.test.ts` / `*.test.tsx`), conforme o padrão existente.
- Testes de componentes interativos começam com `// @vitest-environment jsdom`; os demais usam o
  ambiente `node` padrão.
- Comandos rodam a partir de `frontend/`. Antes de escrever código Next, consultar
  `frontend/node_modules/next/dist/docs/`; antes de slices/thunks, consultar
  `frontend/node_modules/@reduxjs/toolkit/skills/` (AGENTS.md).

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: ferramentas de teste e utilitários usados por todas as histórias

- [X] T001 Adicionar devDependencies `@testing-library/react`, `@testing-library/user-event` e `jsdom` em versões compatíveis com React 19.3 e Vitest 5.1, atualizando `frontend/package.json` e `frontend/package-lock.json` com `npm install -D` (research R11); confirmar que `npm test` continua verde
- [X] T002 Criar teste de fumaça do ambiente jsdom (renderiza um botão, clica com `userEvent`, verifica o efeito) em `frontend/src/test/jsdom-smoke.test.tsx`, garantindo que o pragma por arquivo funciona sem alterar os testes `node` existentes

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: domínio base, portas, gateway HTTP, cliente autenticado, eventos, slices e store
compartilhados por todas as histórias

**⚠️ CRITICAL**: No user story work can begin until this phase is complete

### Testes da fundação (escrever primeiro e ver falhar) ⚠️

- [X] T003 [P] Teste de `toIdentity`, `activeMembership`, `hasPermission` e `roleLabel` (mapeamento snake_case→camelCase sem campos extras; `activeMembership` nulo quando `activeTenantId` não está nas memberships; rótulos pt-BR para todos os valores de `Role`) em `frontend/src/identity/domain/identity.test.ts` — cobre data-model.md `IdentityUser.id`, `IdentityUser.email`, `Membership.tenantId`, `Membership.name`, `Membership.slug`, `Membership.isOwner`, `Membership.role`, `Membership.permissions`, `Identity.user`, `Identity.memberships`, `Identity.activeTenantId`
- [X] T004 [P] Teste de `parseRetryAfter` (inteiro ≥ 1; ausente, `0`, negativo ou não numérico → 60) em `frontend/src/identity/domain/rateLimit.test.ts` — data-model.md `IdentityError.kind` (`rate_limited.retryAfterSeconds`)
- [X] T005 [P] Teste de `createCredentialStore` (get/set/clear, instâncias independentes) e `createRequestScope` (`signal()` novo após `abortAll()`, sinal anterior abortado) em `frontend/src/identity/application/credentials.test.ts`
- [X] T006 [P] Teste de `createAuthorizedClient`: injeta `Authorization: Bearer` do `CredentialStore`, chama `onUnauthorized` uma vez ao receber 401 (mas não no 401 de `POST /api/v1/auth/logout`, reconhecido por método e caminho), repassa `AbortSignal` e não chama `console.*` com token ou cabeçalho, em `frontend/src/api/client.test.ts` (contracts/identity-gateway.md → Cliente autenticado)
- [X] T007 [P] Teste de contrato do `httpIdentityGateway` com `fetch` simulado cobrindo toda a tabela "Mapeamento endpoint → resultado" (login sem `Authorization`; 401/403/404/422/429/503/500, falha de rede, corpo fora do esquema → `unexpected`; `selectTenant` envia só `tenant_id`) em `frontend/src/identity/infrastructure/httpIdentityGateway.test.ts`
- [X] T008 [P] Teste dos eventos e do estado base dos slices: estado inicial de `session` e `identity`; `sessionEnded` volta ambos ao inicial e incrementa `tenantContextVersion`; `tenantContextReset` incrementa `tenantContextVersion`; `loadIdentity` pending/fulfilled/rejected na primeira carga (`status`) e na recarga com identidade já carregada (`refreshing`, `status` permanece `ready`, identidade anterior mantida em falha) em `frontend/src/identity/state/slices.test.ts` — data-model.md `session.status`, `session.expiresAt`, `session.endReason`, `identity.status`, `identity.identity`, `identity.error`, `identity.refreshing`, `identity.tenantContextVersion`
- [X] T009 [P] Teste de `makeStore(deps)`: cada chamada cria store e dependências novas, registra `session` e `identity`, aceita fakes, thunks recebem `StoreDeps` como `extraArgument` (verificado com `loadIdentity` e um gateway fake mínimo definido no próprio arquivo de teste), em `frontend/src/store/store.test.tsx` (atualizar o teste existente que espera `{}`)

### Implementação da fundação

- [X] T010 [P] Implementar tipos de domínio (`IdentityUser`, `Membership`, `Role`, `Identity`, `IdentityError`, `TenantEntry`) em `frontend/src/identity/domain/types.ts` e `toIdentity`, `activeMembership`, `hasPermission`, `roleLabel` em `frontend/src/identity/domain/identity.ts`, sem importar React/Next/Redux/HTTP — conforme data-model.md `IdentityUser.id`, `IdentityUser.email`, `Identity.user`, `Identity.memberships` (ordenar por `Membership.name` para exibição), `Identity.activeTenantId`, `Membership.tenantId`, `Membership.name`, `Membership.slug`, `Membership.isOwner`, `Membership.role`, `Membership.permissions`, `IdentityError.kind` (faz T003 passar)
- [X] T011 [P] Implementar `parseRetryAfter` em `frontend/src/identity/domain/rateLimit.ts` (faz T004 passar)
- [X] T012 [P] Definir portas `IdentityGateway`, `CredentialStore`, `RequestScope`, `Clock` e o tipo `Result` em `frontend/src/identity/application/ports.ts` e implementar `createCredentialStore`/`createRequestScope` em `frontend/src/identity/application/credentials.ts` (faz T005 passar)
- [X] T013 Implementar `createAuthorizedClient({ baseUrl, credentials, onUnauthorized, fetch? })` com middleware do `openapi-fetch` (exceção de 401 para `POST /api/v1/auth/logout` por método e caminho) em `frontend/src/api/client.ts`, mantendo `createApiClients`/`api` existentes (faz T006 passar; depende de T012)
- [X] T014 Implementar `httpIdentityGateway` (login com cliente sem bearer; logout, getIdentity e selectTenant com o cliente autenticado; tudo mapeado para `Result<IdentityError>` via `toIdentity` e `parseRetryAfter`) em `frontend/src/identity/infrastructure/httpIdentityGateway.ts` (faz T007 passar; depende de T010, T011, T013)
- [X] T015 Implementar `tenantContextReset` e `sessionEnded` em `frontend/src/identity/state/events.ts` e o thunk `loadIdentity` (sem seleção automática ainda) com `createAsyncThunk.withTypes` tipado por `StoreDeps` em `frontend/src/identity/application/thunks.ts`; o thunk não importa os slices (depende de T012)
- [X] T016 Implementar o slice base `session` em `frontend/src/identity/state/sessionSlice.ts` e o slice base `identity` (com `loadIdentity`, `tenantContextReset` e `sessionEnded` em `extraReducers`) em `frontend/src/identity/state/identitySlice.ts` — data-model.md `session.status`, `session.expiresAt`, `session.endReason`, `identity.status`, `identity.identity`, `identity.error`, `identity.refreshing`, `identity.tenantContextVersion` (faz T008 passar; depende de T015)
- [X] T017 Atualizar `makeStore(deps?: Partial<StoreDeps>)` com `combineSlices(sessionSlice, identitySlice)`, `extraArgument` e dependências padrão (gateway HTTP com `NEXT_PUBLIC_API_BASE_URL`, `CredentialStore`, `RequestScope`, `Clock`) em `frontend/src/store/store.ts`, mantendo DevTools desligadas em produção e sem singleton (faz T009 passar; depende de T014, T015, T016)
- [X] T018 Criar fake do gateway configurável por resposta e com registro de chamadas em `frontend/src/identity/application/testing/fakeIdentityGateway.ts` e helper `renderWithStore(ui, deps)` (Provider + store de teste) em `frontend/src/test/renderWithStore.tsx` (depende de T012 e T017; usado pelos testes das histórias, não pelos testes da fundação)

**Checkpoint**: fundação pronta — `npm test` verde; histórias podem começar

---

## Phase 3: User Story 1 - Entrar no painel e chegar a uma loja ativa (Priority: P1) 🎯 MVP

**Goal**: login com e-mail e senha, carregamento da identidade, seleção automática (loja única)
ou manual da loja e painel autenticado com e-mail, loja, papel e áreas por permissão; retorno ao
endereço solicitado.

**Independent Test**: com o gateway fake (e depois com o backend local, quickstart linhas 1–4,
6, 13), entrar com credenciais válidas e chegar ao painel da loja; credenciais inválidas exibem
mensagem genérica.

### Tests for User Story 1 (MANDATORY - TDD) ⚠️

> **NOTE: Write these tests FIRST, ensure they FAIL before implementation**

- [X] T019 [P] [US1] Teste de `sanitizeReturnTo` (aceita `/`, `/x?y=1`; rejeita `//evil`, `https://…`, `\\`, `/\\evil`, caracteres de controle, `/login…`, > 2048 caracteres → `/`) em `frontend/src/identity/domain/returnTo.test.ts`
- [X] T020 [P] [US1] Teste de `resolveTenantEntry` (variantes `active`, `auto`, `choose`, `none`, incluindo `activeTenantId` fora das memberships → `auto`/`choose`) e `navigationAreas` com lista de áreas injetada (área sem permissão exigida sempre presente; área de exemplo exigindo `catalog.products.read` aparece só para quem tem a permissão; lista padrão `ADMIN_AREAS` contém só "Visão geral") em `frontend/src/identity/domain/tenantEntry.test.ts` — data-model.md `TenantEntry`, `Identity.activeTenantId`, `Membership.permissions`
- [X] T021 [P] [US1] Teste dos thunks `login` (guarda token no `CredentialStore`, define `expiresAt`, despacha `enterAfterLogin`; senha não aparece em nenhuma ação despachada; após o login o estado do store — `store.getState()` serializado — não contém o token), `handleForbidden` (despacha `loadIdentity` como recarga; `condition` ignora nova chamada com recarga em andamento), `enterAfterLogin` (a identidade é gravada no store **antes** de a seleção automática começar e não é descartada por ela; decide com `resolveTenantEntry` sobre o valor retornado por `loadIdentity`, sem selectors; com `auto` dispara `selectTenant({ tenantId, auto: true })` uma única vez; falha não repete; com `active`, `choose` ou `none` não seleciona nada), `loadIdentity` (só carrega, nunca dispara `selectTenant`) com descarte por versão (sucesso, falha ou cancelamento com `tenantContextVersion` alterada não mudam o estado) e `selectTenant` básico (rejeita localmente `tenantId` fora das memberships ou já ativo) em `frontend/src/identity/application/thunks.test.ts`
- [X] T022 [P] [US1] Teste das transições `login.pending/fulfilled/rejected` em `session` e `selectTenant.pending/fulfilled/rejected` em `identity` (`selectTenant.pending` com `meta.arg.auto = true` marca `autoSelectAttempted`; sem `auto` não marca), e dos selectors `selectIsAuthenticated`, `selectLoginError`, `selectIdentity`, `selectActiveMembership`, `selectTenantEntry`, `selectNavigationAreas`, `selectIsRefreshingIdentity` em `frontend/src/identity/state/us1.test.ts` — data-model.md `session.loginError`, `identity.tenantSwitch`, `identity.autoSelectAttempted`
- [X] T023 [P] [US1] Teste do `LoginForm` (jsdom): envio único enquanto `authenticating` (FR-006), mensagem "E-mail ou senha incorretos." em `invalid_credentials`, senha limpa e e-mail mantido após falha, labels associadas e erro em `role="alert"`, em `frontend/src/identity/ui/LoginForm.test.tsx`
- [X] T024 [P] [US1] Teste do `SessionGate` (jsdom, router mockado): `anonymous` → `router.replace('/login?returnTo=…')`; primeira carga da identidade → carregamento; recarga (`refreshing`) com loja ativa mantém `children` montados (mesma instância, sem remontar); falha com "Tentar novamente" (despacha `enterAfterLogin`)/"Sair"; `none` → `NoTenantNotice`; `auto` em andamento → "Abrindo sua loja…" (sem o overlay de troca, pois não há loja ativa anterior); `choose` ou `auto` com falha → `TenantPicker`; loja ativa → `children`, em `frontend/src/identity/ui/SessionGate.test.tsx` (contracts/ui-routes.md → SessionGate)
- [X] T025 [P] [US1] Teste do `TenantPicker` (lista nome e papel, seleciona via `selectTenant`, desabilita durante a seleção, mostra erro de falha) e do `AdminShell` (exibe e-mail, nome da loja e papel; navegação derivada de `selectNavigationAreas`; indicador discreto de recarga visível só quando `selectIsRefreshingIdentity` é verdadeiro, com `aria-live="polite"`), em `frontend/src/identity/ui/TenantPicker.test.tsx` e `frontend/src/identity/ui/AdminShell.test.tsx`
- [X] T026 [P] [US1] Teste de `AccessDenied` e `NotFoundNotice` (mensagens sem revelar existência em outra loja) e de que `AccessDenied`, renderizado dentro do `SessionGate` com loja ativa, despacha `handleForbidden` uma única vez, recarregando a identidade (FR-023), e não volta a despachar depois que a recarga termina com a mesma identidade (sem ciclo), em `frontend/src/identity/ui/Notices.test.tsx`
- [X] T027 [P] [US1] Teste das rotas: `/login` renderiza o formulário dentro de `Suspense` e navega para `sanitizeReturnTo(returnTo)` quando autenticado; `(painel)/page` renderiza "Visão geral"; `not-found` preservado, atualizando `frontend/src/app/app.test.tsx`

### Implementation for User Story 1

- [X] T028 [P] [US1] Implementar `sanitizeReturnTo` em `frontend/src/identity/domain/returnTo.ts` (faz T019 passar)
- [X] T029 [P] [US1] Implementar `resolveTenantEntry` em `frontend/src/identity/domain/identity.ts` e `navigationAreas(membership, areas = ADMIN_AREAS)` com `ADMIN_AREAS` contendo só "Visão geral" em `frontend/src/identity/domain/navigation.ts` — data-model.md `TenantEntry`, `Identity.activeTenantId`, `Membership.permissions` (faz T020 passar)
- [X] T030 [US1] Implementar thunks `login`, `enterAfterLogin` (aguarda `loadIdentity` e decide a seleção automática com `resolveTenantEntry` sobre o valor retornado, lendo do estado só `autoSelectAttempted`; não importa selectors), `handleForbidden`, descarte por versão em `loadIdentity` (usando o sinal do `RequestScope`) e `selectTenant` básico em `frontend/src/identity/application/thunks.ts` (faz T021 passar; depende de T029)
- [X] T031 [US1] Implementar as transições de login em `frontend/src/identity/state/sessionSlice.ts`, as de seleção em `frontend/src/identity/state/identitySlice.ts` (incluindo `autoSelectAttempted = true` em `selectTenant.pending` quando `meta.arg.auto`) e os selectors em `frontend/src/identity/state/selectors.ts` (com `createSelector` para objetos derivados; inclui `selectIsRefreshingIdentity`) — data-model.md `session.loginError`, `identity.tenantSwitch`, `identity.autoSelectAttempted`, `identity.refreshing` (faz T022 passar; depende de T030)
- [X] T032 [P] [US1] Implementar `LoginForm` (Client Component, estado local de e-mail/senha) em `frontend/src/identity/ui/LoginForm.tsx` (faz T023 passar)
- [X] T033 [US1] Implementar `NoTenantNotice`, `AccessDenied` (despacha `handleForbidden` ao montar) e `NotFoundNotice` em `frontend/src/identity/ui/Notices.tsx` (faz T026 passar; depende de T030)
- [X] T034 [P] [US1] Implementar `TenantPicker` em `frontend/src/identity/ui/TenantPicker.tsx` e `AdminShell` (reaproveitando a marcação de `src/app/page.tsx`, com indicador de recarga ligado a `selectIsRefreshingIdentity`) em `frontend/src/identity/ui/AdminShell.tsx` (faz T025 passar)
- [X] T035 [US1] Implementar `SessionGate` com `useRouter().replace` em efeito, estado de carregamento antes da hidratação e na primeira carga, e `children` preservados durante recarga (`refreshing`), conforme contracts/ui-routes.md → SessionGate, em `frontend/src/identity/ui/SessionGate.tsx` (faz T024 passar; depende de T033, T034)
- [X] T036 [US1] Criar `frontend/src/app/login/page.tsx` (lê `returnTo` com `useSearchParams` em Client Component dentro de `<Suspense>`), `frontend/src/app/(painel)/layout.tsx` (Client: `SessionGate` + `AdminShell`) e mover `frontend/src/app/page.tsx` para `frontend/src/app/(painel)/page.tsx` com o conteúdo "Visão geral" (faz T027 passar; depende de T032, T035)

**Checkpoint**: História 1 funcional e testável sozinha (MVP)

---

## Phase 4: User Story 2 - Sair do painel e voltar ao login quando a sessão termina (Priority: P1)

**Goal**: logout com revogação, retorno ao login em 401, expiração ou recarga, aviso de logout
não confirmado e confirmação ao sair com formulário não salvo.

**Independent Test**: entrar, sair e verificar o login e a sessão revogada; simular 401 e
expiração com relógio fake; com o backend local, quickstart linhas 4, 5, 9, 10, 14.

### Tests for User Story 2 (MANDATORY - TDD) ⚠️

- [X] T037 [P] [US2] Teste de `isSessionExpired` e `nextExpiryDelay` (retorna no máximo 24 h; 0 quando vencido) em `frontend/src/identity/domain/session.test.ts` — data-model.md `session.expiresAt`
- [X] T038 [P] [US2] Teste dos thunks `logout` (`204` ou `401` → `sessionEnded('logout')`; `network` ou `unexpected` → `sessionEnded('logout_unconfirmed')`; o 401 do logout não aciona `endSession('revoked')`; em todos os casos limpa `CredentialStore` e chama `requestScope.abortAll()`, conforme contracts/identity-gateway.md → Resultado do logout) e `endSession` (`expired`/`revoked`), e da ligação `onUnauthorized` → `endSession('revoked')` em `makeStore`, em `frontend/src/identity/application/sessionEnd.test.ts`
- [X] T039 [P] [US2] Teste das transições `logout.pending` → `ending` e `sessionEnded(reason)` → `anonymous` com `endReason`, e do selector `selectEndReason` em `frontend/src/identity/state/us2.test.ts` — data-model.md `session.status`, `session.endReason`
- [X] T040 [P] [US2] Teste do `UnsavedChangesProvider` (jsdom): `useUnsavedChanges(true)` registra; `useConfirmDiscard()` resolve `true` sem diálogo quando não há formulário sujo; com formulário sujo abre diálogo acessível (foco preso, `Esc` cancela → `false`) em `frontend/src/identity/ui/UnsavedChanges.test.tsx`
- [X] T041 [P] [US2] Teste do `LogoutButton` (confirma descarte antes de sair; cancelar mantém a sessão) e do `SessionExpiryWatcher` (com timers fake: encerra em `expiresAt`, encadeia atrasos > 24 h, verifica ao `visibilitychange`) em `frontend/src/identity/ui/LogoutButton.test.tsx` e `frontend/src/identity/ui/SessionExpiryWatcher.test.tsx`
- [X] T042 [P] [US2] Teste dos avisos da página de login por `endReason` ("Sua sessão terminou. Entre novamente." para `expired`/`revoked`; aviso de logout não confirmado) em `frontend/src/app/login/page.test.tsx`

### Implementation for User Story 2

- [X] T043 [P] [US2] Implementar `isSessionExpired` e `nextExpiryDelay` em `frontend/src/identity/domain/session.ts` (faz T037 passar)
- [X] T044 [US2] Implementar `logout` e `endSession` em `frontend/src/identity/application/thunks.ts` e ligar `onUnauthorized` → `endSession('revoked')` em `frontend/src/store/store.ts` (faz T038 passar)
- [X] T045 [US2] Implementar as transições de encerramento em `frontend/src/identity/state/sessionSlice.ts` e `selectEndReason` em `frontend/src/identity/state/selectors.ts` — data-model.md `session.status`, `session.endReason` (faz T039 passar; depende de T044)
- [X] T046 [P] [US2] Implementar `UnsavedChangesProvider`, `useUnsavedChanges`, `useConfirmDiscard` e o diálogo em `frontend/src/identity/ui/UnsavedChanges.tsx` (faz T040 passar)
- [X] T047 [US2] Implementar `LogoutButton` em `frontend/src/identity/ui/LogoutButton.tsx` e `SessionExpiryWatcher` em `frontend/src/identity/ui/SessionExpiryWatcher.tsx`; incluir `LogoutButton` no `AdminShell` e `UnsavedChangesProvider` + `SessionExpiryWatcher` em `frontend/src/app/(painel)/layout.tsx` (faz T041 passar; depende de T043, T045, T046)
- [X] T048 [US2] Exibir os avisos por `endReason` em `frontend/src/app/login/page.tsx` (faz T042 passar)

**Checkpoint**: Histórias 1 e 2 funcionam juntas e cada uma é testável sozinha

---

## Phase 5: User Story 3 - Trocar de loja com segurança (Priority: P2)

**Goal**: troca de loja pelo cabeçalho com confirmação de alterações não salvas, bloqueio
durante a troca, descarte do contexto anterior (aborto + versão) e tratamento de recusa/falha.

**Independent Test**: conta com duas lojas no gateway fake; trocar e verificar nome/papel/áreas
novos e que uma resposta atrasada da loja anterior é ignorada; com o backend local, quickstart
linhas 6–8.

### Tests for User Story 3 (MANDATORY - TDD) ⚠️

- [X] T049 [P] [US3] Teste de `selectTenant` na troca: despacha `tenantContextReset({ reason: 'switch' })` e `requestScope.abortAll()` antes de chamar o gateway; `forbidden` → `activeTenantId = null`, `tenantContextReset('lost')` e nova `loadIdentity`; rede/503/500 → falha sem reaproveitar o contexto anterior; sucesso **e** falha descartados quando a `tenantContextVersion` capturada mudou (ex.: 401 durante a troca encerra a sessão e o `rejected` posterior não altera o estado); `condition` impede uma segunda troca enquanto `tenantSwitch.status = switching`; uma recarga de identidade (`handleForbidden`) em andamento quando a troca começa é cancelada e não altera `identity`, `refreshing` nem `error` depois da troca, em `frontend/src/identity/application/tenantSwitch.test.ts` — data-model.md `identity.tenantSwitch`, `identity.tenantContextVersion`, `Identity.activeTenantId`
- [X] T050 [P] [US3] Teste das transições de troca em `identity` (`switching`/`failed`/`idle`, `targetTenantId`) e dos selectors `selectIsSwitchingTenant`, `selectTenantSwitchError`, `selectTenantContextVersion`, mais um slice de exemplo por loja (definido só no teste) que volta ao inicial em `tenantContextReset` e `sessionEnded` (contracts/identity-state.md → obrigação dos slices), em `frontend/src/identity/state/us3.test.ts`
- [X] T051 [P] [US3] Teste do `TenantSwitcher` (jsdom): com 1 loja mostra só a atual; com 2+ abre a lista; chama `confirmDiscard()` antes; cancelar não despacha nada; selecionar a loja ativa não troca; e do overlay "Trocando de loja…" (`aria-busy`, sem interação) no `SessionGate`, exibido só quando há loja ativa anterior, em `frontend/src/identity/ui/TenantSwitcher.test.tsx`

### Implementation for User Story 3

- [X] T052 [US3] Estender `selectTenant` com `condition` (uma troca por vez), reset, aborto, verificação de versão para sucesso e falha e tratamento de `forbidden` em `frontend/src/identity/application/thunks.ts` (faz T049 passar)
- [X] T053 [US3] Implementar as transições de troca em `frontend/src/identity/state/identitySlice.ts` e os selectors em `frontend/src/identity/state/selectors.ts` — data-model.md `identity.tenantSwitch`, `identity.tenantContextVersion` (faz T050 passar; depende de T052)
- [X] T054 [US3] Implementar `TenantSwitcher` em `frontend/src/identity/ui/TenantSwitcher.tsx`, incluí-lo no `AdminShell` e adicionar o overlay de troca em `frontend/src/identity/ui/SessionGate.tsx` (faz T051 passar; depende de T046, T053)

**Checkpoint**: Histórias 1, 2 e 3 funcionam e são testáveis de forma independente

---

## Phase 6: User Story 4 - Ser orientado quando o login é limitado ou o serviço está indisponível (Priority: P3)

**Goal**: contagem regressiva no 429 com reabilitação automática e mensagens para 422, 503,
rede e erro inesperado, preservando o e-mail.

**Independent Test**: gateway fake retornando `rate_limited` (com e sem `Retry-After`),
`unavailable`, `network`, `validation` e `unexpected`; com o backend local, quickstart linhas
11 e 12.

### Tests for User Story 4 (MANDATORY - TDD) ⚠️

- [X] T055 [P] [US4] Teste de `login.rejected` com `rate_limited` definindo `rateLimitedUntil = clock.now() + retryAfterSeconds * 1000` e do selector `selectRateLimitedUntil` em `frontend/src/identity/state/us4.test.ts` — data-model.md `session.rateLimitedUntil`, `IdentityError.kind`
- [X] T056 [P] [US4] Teste do `LoginForm` (jsdom, timers fake): envio bloqueado com "Muitas tentativas. Tente novamente em N s." decrescendo e reabilitado ao fim; mensagens distintas entre si para `validation`, `unavailable`, `network` e `unexpected` (FR-005) conforme contracts/ui-routes.md; e-mail preservado em todos os casos, em `frontend/src/identity/ui/LoginForm.errors.test.tsx`

### Implementation for User Story 4

- [X] T057 [US4] Implementar `rateLimitedUntil` em `frontend/src/identity/state/sessionSlice.ts` e `selectRateLimitedUntil` em `frontend/src/identity/state/selectors.ts` — data-model.md `session.rateLimitedUntil` (faz T055 passar)
- [X] T058 [US4] Implementar contagem regressiva (estado local derivado de `rateLimitedUntil`) e o mapa de mensagens por `IdentityError.kind` em `frontend/src/identity/ui/LoginForm.tsx` (faz T056 passar; depende de T057)

**Checkpoint**: todas as histórias funcionais

---

## Phase 7: Polish & Cross-Cutting Concerns

**Purpose**: garantias transversais, documentação e validação final

- [X] T059 [P] Teste de jornada com gateway fake (jsdom): entrar → seleção automática → sair; entrar com duas lojas → selecionar → trocar → sair; durante toda a jornada `console.*` espionado não recebe token, senha nem `Authorization`, e `localStorage`/`sessionStorage`/`document.cookie` permanecem vazios (FR-010, SC-007), em `frontend/src/identity/ui/journey.test.tsx`
- [X] T060 [P] Ajustar estilos de login, seletor, cabeçalho, diálogo e overlay para ≥ 320 px sem rolagem horizontal em `frontend/src/App.css` (FR-024)
- [X] T061 [P] Documentar o módulo de identidade (camadas, eventos `tenantContextReset`/`sessionEnded` e obrigação dos slices por loja, cliente autenticado) em `frontend/README.md`
- [X] T062 Executar os gates da CI a partir de `frontend/` (`npm ci`, `npm run lint`, `npm run format:check`, `npm test`, `npm run api:generate` + `git diff --exit-code -- src/api/generated`, `npm run build`) e corrigir apenas o que estiver no escopo
- [X] T063 Executar o roteiro manual de `specs/001-identidade-admin/quickstart.md` contra o backend local e registrar resultados, contas usadas (sem credenciais) e bloqueios em "Evidências da etapa 3" de `docs/frontend_admin_plano.md`; marcar a Etapa 3 como concluída somente se o aceite for validado

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: sem dependências.
- **Foundational (Phase 2)**: depende do Setup; bloqueia todas as histórias.
- **US1 (Phase 3)**: depende da fundação.
- **US2 (Phase 4)**: depende da fundação; usa `AdminShell` e `(painel)/layout` de US1 para
  integrar `LogoutButton` (T047). Lógica (T037–T045) é testável sem US1.
- **US3 (Phase 5)**: depende de US1 (`selectTenant`, `SessionGate`, `AdminShell`) e de
  `UnsavedChanges` de US2 (T046).
- **US4 (Phase 6)**: depende de `LoginForm` de US1 (T032).
- **Polish (Phase 7)**: depende das histórias desejadas.

### Within Each User Story

- Testes escritos e falhando antes da implementação (TDD).
- Domínio → thunks → slices/selectors → componentes → rotas.
- `thunks.ts`, `sessionSlice.ts`, `identitySlice.ts`, `selectors.ts` e `store.ts` são editados
  por várias tarefas: executar essas tarefas em sequência, nunca em paralelo.

### Parallel Opportunities

- Fundação: T003–T009 (testes) em paralelo; T010, T011 e T012 em paralelo; T015→T016 em
  sequência; T018 após T017.
- US1: T019–T027 em paralelo; T028, T029, T032 e T034 em paralelo; T033 após T030.
- US2: T037–T042 em paralelo; T043 e T046 em paralelo.
- US3: T049–T051 em paralelo.
- US4: T055 e T056 em paralelo.
- Polish: T059, T060, T061 em paralelo.

---

## Parallel Example: User Story 1

```bash
# Testes da História 1 (escrever e ver falhar):
Task: "Teste de sanitizeReturnTo em frontend/src/identity/domain/returnTo.test.ts"
Task: "Teste de resolveTenantEntry e navigationAreas em frontend/src/identity/domain/tenantEntry.test.ts"
Task: "Teste do LoginForm em frontend/src/identity/ui/LoginForm.test.tsx"
Task: "Teste do SessionGate em frontend/src/identity/ui/SessionGate.test.tsx"

# Implementações independentes:
Task: "Implementar sanitizeReturnTo em frontend/src/identity/domain/returnTo.ts"
Task: "Implementar LoginForm em frontend/src/identity/ui/LoginForm.tsx"
Task: "Implementar TenantPicker e AdminShell em frontend/src/identity/ui/"
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Phase 1 (Setup) → Phase 2 (Fundação).
2. Phase 3 (US1).
3. **PARAR e VALIDAR**: testes verdes e quickstart linhas 1–4, 6 e 13.
4. Observação: a História 2 também é P1; sem ela não há botão sair nem retorno por expiração.
   Para entregar a Etapa 3, US1 e US2 são obrigatórias juntas.

### Incremental Delivery

1. Setup + Fundação → base pronta.
2. US1 → validar → MVP navegável.
3. US2 → validar → sessão segura (mínimo para o aceite da etapa).
4. US3 → validar → critério "troca de loja limpa dados" atendido.
5. US4 → validar → orientação em limite/indisponibilidade.
6. Polish → gates da CI e evidências no plano do Admin.

---

## Notes

- [P] = arquivos diferentes, sem dependência de tarefa incompleta.
- Confirmar que cada teste falha antes de implementar; não enfraquecer testes para passar.
- Não fazer commit, push ou criar branch sem pedido explícito (constituição).
- Registrar no relato final qualquer desvio das práticas do Princípio VIII.

---

## Phase 8: Convergence

- [X] T064 Manter o usuário sem loja ativa e exibir "Você não tem acesso a esta loja." após uma troca recusada (`forbidden`), mesmo quando a recarga da identidade devolver a loja anterior como `active_tenant_id` (o backend não altera a sessão no 403): primeiro um teste que falha em `frontend/src/identity/application/tenantSwitch.test.ts` com a recarga retornando a loja anterior ativa, depois o ajuste em `frontend/src/identity/state/identitySlice.ts` e/ou `frontend/src/identity/application/thunks.ts`, com o `SessionGate` exibindo o `TenantPicker` com o erro até uma nova seleção válida per FR-018, US3/AC5 (contradicts)
- [X] T065 Remontar a árvore da página quando a loja ativa confirmada mudar, descartando estado local (formulários, filtros) da loja anterior, sem remontar durante a recarga da identidade nem enquanto a troca está em andamento: primeiro um teste que falha em `frontend/src/identity/ui/TenantSwitcher.test.tsx` (componente com `useState` preenchido mantém o valor após a troca), depois o ajuste em `frontend/src/identity/ui/SessionGate.tsx` per FR-017, US3/AC2, SC-002 (partial)
- [X] T066 Exibir um estado de carregamento acessível (`role="status"`, texto em pt-BR) no fallback de `Suspense` de `frontend/src/app/login/page.tsx`, coberto em `frontend/src/app/app.test.tsx` per FR-024 (partial)

---

## Phase 9: Convergence

- [X] T067 Garantir que a entrada `auto` (uma loja, sem loja ativa válida) sempre termine em seleção confirmada ou no seletor, nunca em "Abrindo sua loja…" sem seleção em andamento: após troca recusada (`forbidden`) que deixa uma única loja, exibir o `TenantPicker` com "Você não tem acesso a esta loja."; após recarga da identidade (`handleForbidden`) que invalida a loja ativa e deixa uma loja, disparar a seleção automática uma única vez. Primeiro testes que falham em `frontend/src/identity/ui/SessionGate.test.tsx` (ou `TenantSwitcher.test.tsx`) e `frontend/src/identity/application/tenantSwitch.test.ts`, depois o ajuste em `frontend/src/identity/ui/SessionGate.tsx` e/ou `frontend/src/identity/application/thunks.ts` per FR-018, FR-013, US1/AC2 (partial)
