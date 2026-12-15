# Implementation Plan: Identidade administrativa — login, sessão, logout e seleção de loja

**Branch**: `001-identidade-admin` (sugerida; não criada) | **Date**: 2026-12-14 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/001-identidade-admin/spec.md`

## Summary

Entregar a Etapa 3 do [plano do Admin](../../docs/frontend_admin_plano.md): login com e-mail e
senha, sessão somente em memória com expiração e revogação, logout, seleção automática (loja
única) ou manual de loja e troca segura de loja com descarte do contexto anterior, além do
painel autenticado guiado pelas permissões de `/identity`.

Abordagem técnica: módulo de domínio `src/identity/` em camadas (domain puro → application com
thunks e porta `IdentityGateway` → infrastructure HTTP sobre o cliente tipado → state com slices
`session` e `identity` → ui com Client Components). O token fica fora do Redux, em um
`CredentialStore` por store; respostas da loja anterior são descartadas por
`AbortController` + `tenantContextVersion`; rotas protegidas por um `SessionGate` cliente no
grupo `(painel)`. Desenvolvimento em TDD. Decisões em [research.md](research.md).

## Technical Context

**Language/Version**: TypeScript 5.9 (strict), Node 24.13.1 (`.nvmrc`)

**Primary Dependencies**: Next.js 16.5.1 (App Router), React 19.3, Redux Toolkit 2.16 +
react-redux 9.3, openapi-fetch 0.17 (tipos via openapi-typescript 7.13), lucide-react.
Novas devDependencies: `@testing-library/react`, `@testing-library/user-event`, `jsdom`
([research R11](research.md#r11-ferramentas-de-teste)).

**Storage**: nenhum persistente; estado e token somente em memória (ADR-002, ADR-013).

**Testing**: Vitest 5.1 — ambiente `node` para domínio, slices, selectors, thunks e gateway;
`jsdom` por arquivo para componentes interativos. Validação real contra o backend local pelo
[quickstart](quickstart.md).

**Target Platform**: navegadores modernos (desktop e móvel); servidor Next apenas renderiza a
casca (nenhuma decisão de autenticação no servidor).

**Project Type**: aplicação web (frontend administrativo) consumindo a API REST do repositório
irmão.

**Performance Goals**: chegar à loja ativa em ≤ 30 s e ≤ 3 interações (SC-001), medido no
roteiro do quickstart; estados de carregamento exibidos durante envio, seleção e troca
(FR-016, FR-024).

**Constraints**: token e dados fora de qualquer armazenamento persistente e de logs; nada de
singleton de store; sem rolagem horizontal ≥ 320 px; `setTimeout` limitado a 24 h por etapa
(sessão de 30 dias); respeitar `Retry-After`.

**Scale/Scope**: 2 rotas (`/login`, `/`), ~9 componentes, 2 slices, 4 thunks + `enterAfterLogin`, `endSession` e `handleForbidden`,
1 gateway; usuários com poucas lojas (dezenas no máximo).

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Princípio / Seção | Como o plano atende | Status |
|-------------------|---------------------|--------|
| I. Backend como autoridade | Permissões só orientam a UI (`navigationAreas`); toda ação trata a resposta real; seleção de loja confirmada pelo servidor; nenhum `tenant_id` como autoridade em negócio | ✅ |
| II. Contratos OpenAPI | Gateway usa o cliente gerado de `openapi-admin-identity.yaml`; sem tipos manuais; lacuna de `503` registrada ([gateway](contracts/identity-gateway.md)) | ✅ |
| III. Isolamento de tenant | `PUT /identity/tenant` sempre; `tenantContextReset` + aborto + versão descartam a loja anterior; 401 → login; 403/404 sem revelar dados | ✅ |
| IV. Credenciais e dados | Token no `CredentialStore` em memória, fora do estado; sem storage/cookies; testes com spy em `console.*`; DevTools off em produção | ✅ |
| V. Integridade de dados | Sem mutações idempotentes nesta etapa; 429/`Retry-After`, 422, 503 tratados preservando o e-mail; sem repetição automática (seleção `auto` tenta uma vez) | ✅ |
| VI. Testes primeiro | Cada tarefa começa por teste que falha; cobre permissões, troca de tenant, erros, carregamento e vazio; integração real pelo quickstart | ✅ |
| VII. Escopo e simplicidade | Só a casca autenticada; navegação para etapas futuras não exibida; sem camada de casos de uso separada; novas devDependencies justificadas (R11) | ✅ |
| VIII. TDD, DDD, Clean Architecture, SOLID, Redux | Domínio puro em `src/identity/domain`; thunks dependem da porta `IdentityGateway`; slices por domínio (`session`, `identity`) via `combineSlices`; hooks tipados; formulário local; API fora dos reducers | ✅ |
| Restrições técnicas | Next 16 consultado em `node_modules/next/dist/docs` (route groups, `useRouter`, `useSearchParams` + Suspense, `redirect` em SSR); `makeStore` por instância; porta 5173; UX mínima | ✅ |
| Fluxo e gates | Gates da CI no quickstart; sem commit/push/branch sem pedido | ✅ |

**Resultado pré-pesquisa**: aprovado, sem violações.
**Re-check pós-design (Fase 1)**: aprovado. O desenho manteve o token fora do estado, o
descarte de contexto como evento reutilizável e o domínio sem dependência de framework; nenhuma
entrada em Complexity Tracking.

## Project Structure

### Documentation (this feature)

```text
specs/001-identidade-admin/
├── plan.md              # Este arquivo
├── research.md          # Fase 0
├── data-model.md        # Fase 1
├── quickstart.md        # Fase 1
├── contracts/
│   ├── identity-gateway.md
│   ├── identity-state.md
│   └── ui-routes.md
├── checklists/
│   └── requirements.md
└── tasks.md             # Fase 2 (/speckit-tasks — não criado aqui)
```

### Source Code (repository root)

```text
frontend/
├── src/
│   ├── api/
│   │   ├── client.ts                     # existente; + createAuthorizedClient (middleware bearer/401)
│   │   └── generated/                    # gerado, não editar
│   ├── identity/
│   │   ├── domain/                       # puro: sem React/Next/Redux/HTTP
│   │   │   ├── types.ts                  # Identity, Membership, Role, IdentityError, TenantEntry
│   │   │   ├── identity.ts               # toIdentity, resolveTenantEntry, activeMembership, hasPermission, roleLabel
│   │   │   ├── navigation.ts             # navigationAreas
│   │   │   ├── returnTo.ts               # sanitizeReturnTo
│   │   │   ├── rateLimit.ts              # parseRetryAfter
│   │   │   ├── session.ts                # isSessionExpired, nextExpiryDelay
│   │   │   └── *.test.ts
│   │   ├── application/
│   │   │   ├── ports.ts                  # IdentityGateway, CredentialStore, RequestScope, Clock
│   │   │   ├── credentials.ts            # createCredentialStore, createRequestScope
│   │   │   ├── thunks.ts                 # login, loadIdentity, selectTenant, logout, endSession
│   │   │   └── thunks.test.ts            # com gateway fake
│   │   ├── infrastructure/
│   │   │   ├── httpIdentityGateway.ts    # openapi-fetch → Result<IdentityError>
│   │   │   └── httpIdentityGateway.test.ts
│   │   ├── state/
│   │   │   ├── events.ts                 # tenantContextReset, sessionEnded
│   │   │   ├── sessionSlice.ts
│   │   │   ├── identitySlice.ts
│   │   │   ├── selectors.ts
│   │   │   └── *.test.ts
│   │   └── ui/
│   │       ├── LoginForm.tsx
│   │       ├── SessionGate.tsx
│   │       ├── TenantPicker.tsx
│   │       ├── TenantSwitcher.tsx
│   │       ├── AdminShell.tsx
│   │       ├── LogoutButton.tsx
│   │       ├── SessionExpiryWatcher.tsx
│   │       ├── UnsavedChanges.tsx        # Provider, useUnsavedChanges, useConfirmDiscard, diálogo
│   │       ├── Notices.tsx               # NoTenantNotice, AccessDenied, NotFoundNotice
│   │       └── *.test.tsx                # @vitest-environment jsdom
│   ├── store/
│   │   ├── store.ts                      # makeStore(deps) + combineSlices(session, identity) + extraArgument
│   │   ├── hooks.ts                      # existente
│   │   ├── StoreProvider.tsx             # existente
│   │   └── store.test.tsx                # atualizado
│   └── app/
│       ├── layout.tsx                    # existente (StoreProvider)
│       ├── login/page.tsx                # LoginForm + Suspense para returnTo
│       ├── (painel)/layout.tsx           # Client: UnsavedChangesProvider, SessionExpiryWatcher, SessionGate, AdminShell
│       ├── (painel)/page.tsx             # "Visão geral" (move src/app/page.tsx)
│       ├── not-found.tsx                 # existente
│       └── app.test.tsx                  # atualizado para as novas rotas
└── package.json                          # + devDependencies de teste
```

**Structure Decision**: aplicação web única em `frontend/`, organizada por domínio
(`src/identity/`) com camadas internas conforme Princípio VIII. `src/store/` continua sendo o
ponto de composição (slices + dependências injetadas). O `api` exportado hoje por `client.ts`
permanece para chamadas sem autenticação; chamadas autenticadas usam o cliente criado por store
com o `CredentialStore` daquele store.

## Ordem de implementação (orientativa para `/speckit-tasks`)

1. **Fundação de testes**: devDependencies e um teste jsdom mínimo.
2. **Domínio** (TDD): `returnTo`, `rateLimit`, `session`, `identity`, `navigation`.
3. **Infra/aplicação** (TDD): `CredentialStore`/`RequestScope`, gateway HTTP com `fetch` falso,
   cliente autenticado (bearer + 401), thunks com gateway fake.
4. **Estado** (TDD): eventos, slices `session`/`identity`, selectors, `makeStore(deps)`.
5. **História 1 (P1)**: `LoginForm`, `/login`, `SessionGate`, `TenantPicker`, `AdminShell`,
   seleção automática, `returnTo`.
6. **História 2 (P1)**: `LogoutButton`, `endSession` por 401, `SessionExpiryWatcher`, avisos.
7. **História 3 (P2)**: `TenantSwitcher`, bloqueio, descarte por versão, `UnsavedChanges`.
8. **História 4 (P3)**: 429 com contagem regressiva, 503/rede/422.
9. **Polimento**: acessibilidade, 320 px, `app.test.tsx`, gates da CI, roteiro do quickstart.

## Complexity Tracking

Sem violações da constituição; nenhuma justificativa necessária.
