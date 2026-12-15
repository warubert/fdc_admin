# Data Model: Identidade administrativa (Etapa 3)

Modelo do frontend derivado da [spec](spec.md) (Key Entities) e do contrato
[identity](../../docs/openapi-admin-identity.yaml). Os tipos de transporte vêm de
`src/api/generated/identity.ts`; os tipos abaixo são do domínio (`src/identity/domain/`) e do
estado (`src/identity/state/`). Todos são serializáveis, exceto os marcados como "fora do store".

## Domínio

### `IdentityUser`

| Campo | Tipo | Origem | Regra |
|-------|------|--------|-------|
| `id` | `string` (UUID) | `Identity.id` | — |
| `email` | `string` | `Identity.email` | Exibido no cabeçalho; nunca registrado em logs |

### `Membership`

| Campo | Tipo | Origem | Regra |
|-------|------|--------|-------|
| `tenantId` | `string` (UUID) | `Membership.tenant_id` | Chave da loja |
| `name` | `string` | `Membership.name` | Nome exibido |
| `slug` | `string` | `Membership.slug` | Não usado como autoridade |
| `isOwner` | `boolean` | `Membership.is_owner` | Apenas informativo |
| `role` | `Role` | `Membership.role` | Enum do contrato; rótulo pt-BR na UI |
| `permissions` | `readonly string[]` | `Membership.permissions` | Orienta a UI; decisão final no backend |

### `Identity`

| Campo | Tipo | Regra |
|-------|------|-------|
| `user` | `IdentityUser` | — |
| `memberships` | `readonly Membership[]` | Ordenadas por `name` para exibição |
| `activeTenantId` | `string \| null` | Válido somente se presente em `memberships` |

Mapeamento: `toIdentity(dto)` converte o DTO do contrato no tipo de domínio (snake_case →
camelCase) e não aceita campos extras.

### `TenantEntry` (resultado de `resolveTenantEntry(identity)`)

| Variante | Condição | Ação |
|----------|----------|------|
| `{ kind: 'active', tenantId }` | `activeTenantId` pertence a `memberships` | Abrir a loja |
| `{ kind: 'auto', tenantId }` | Sem ativa válida e exatamente 1 membership | Selecionar automaticamente (uma vez), via `enterAfterLogin` após a identidade ser gravada |
| `{ kind: 'choose' }` | Sem ativa válida e ≥ 2 memberships | Exibir seletor |
| `{ kind: 'none' }` | 0 memberships | Mensagem "sem loja" + sair |

### `IdentityError`

`kind`: `invalid_credentials` · `unauthorized` · `forbidden` · `not_found` · `validation` ·
`rate_limited` (com `retryAfterSeconds: number`) · `unavailable` · `network` · `unexpected`.
Sem mensagem do servidor nem detalhes técnicos. Ver [research R8](research.md#r8-mapeamento-de-erros-da-api).

### Funções puras

| Função | Regra | Requisitos |
|--------|-------|-----------|
| `resolveTenantEntry(identity)` | Tabela acima | FR-013, Clarifications Q1 |
| `activeMembership(identity)` | Membership da loja ativa válida ou `null` | FR-021 |
| `hasPermission(membership, permission)` | Pertinência na lista | FR-022 |
| `navigationAreas(membership, areas = ADMIN_AREAS)` | Filtra a lista de áreas (`{ id, label, href, requiredPermission?: string }`) pelas permissões da membership; área sem `requiredPermission` aparece sempre que há loja ativa. `ADMIN_AREAS` nesta etapa contém só "Visão geral"; as próximas etapas acrescentam áreas | FR-022, SC-005, Princípio VII |
| `sanitizeReturnTo(raw)` | Ver [research R6](research.md#r6-validação-do-returnto) | FR-027 |
| `parseRetryAfter(header)` | Inteiro ≥ 1; padrão 60 | FR-004 |
| `isSessionExpired(expiresAt, nowMs)` | `nowMs >= expiresAt * 1000` | FR-009 |
| `roleLabel(role)` | Rótulo pt-BR do papel | FR-021 |

## Estado (Redux)

Registrados em `combineSlices` em `src/store/store.ts`.

### Slice `session`

| Campo | Tipo | Inicial |
|-------|------|---------|
| `status` | `'anonymous' \| 'authenticating' \| 'authenticated' \| 'ending'` | `'anonymous'` |
| `expiresAt` | `number \| null` (Unix s) | `null` |
| `endReason` | `'logout' \| 'logout_unconfirmed' \| 'expired' \| 'revoked' \| null` | `null` |
| `loginError` | `IdentityError \| null` | `null` |
| `rateLimitedUntil` | `number \| null` (ms epoch) | `null` |

Transições:

```text
anonymous ──login.pending──► authenticating
authenticating ──login.fulfilled──► authenticated   (expiresAt definido; loginError = null)
authenticating ──login.rejected──► anonymous        (loginError; rateLimitedUntil se 429)
authenticated ──logout.pending──► ending   (204/401 → reason 'logout'; outras falhas → 'logout_unconfirmed')
ending | authenticated ──sessionEnded(reason)──► anonymous  (expiresAt = null; endReason = reason)
```

### Slice `identity`

| Campo | Tipo | Inicial |
|-------|------|---------|
| `status` | `'idle' \| 'loading' \| 'ready' \| 'failed'` | `'idle'` |
| `identity` | `Identity \| null` | `null` |
| `error` | `IdentityError \| null` | `null` |
| `tenantSwitch` | `{ status: 'idle' \| 'switching' \| 'failed'; targetTenantId: string \| null; error: IdentityError \| null }` | `idle` |
| `autoSelectAttempted` | `boolean` | `false` |
| `refreshing` | `boolean` — recarga com identidade já carregada; não altera `status` | `false` |
| `tenantContextVersion` | `number` | `0` |

Transições principais:

```text
loadIdentity.pending (identity = null) ──► status = loading
loadIdentity.pending (identity ≠ null) ──► refreshing = true   (status permanece ready)
loadIdentity.fulfilled ──► status = ready; identity; refreshing = false
loadIdentity.rejected (identity = null) ──► status = failed; error
loadIdentity.rejected (identity ≠ null) ──► refreshing = false; error  (status permanece ready; identidade anterior mantida)
loadIdentity.fulfilled/rejected com versão de contexto alterada ──► descartado (sem mudança; ex.: recarga cancelada pela troca de loja)
enterAfterLogin ──► loadIdentity.fulfilled gravado primeiro; só então, se resolveTenantEntry(payload)
                    = auto e autoSelectAttempted = false: selectTenant({ tenantId, auto: true })
selectTenant.pending com meta.arg.auto = true ──► autoSelectAttempted = true
selectTenant (condition) ──► ignorado se tenantSwitch.status = switching
selectTenant.pending ──► tenantSwitch = switching(target); (tenantContextReset já despachado)
selectTenant.fulfilled/rejected com versão de contexto alterada ──► descartado (sem mudança)
selectTenant.fulfilled ──► identity atualizada; tenantSwitch = idle
selectTenant.rejected(forbidden) ──► tenantSwitch = failed; identity.activeTenantId = null; recarregar identidade
selectTenant.rejected(outros) ──► tenantSwitch = failed; activeTenantId = null (sem reaproveitar contexto anterior)
tenantContextReset ──► tenantContextVersion + 1
sessionEnded ──► estado inicial (tenantContextVersion + 1)
```

### Eventos compartilhados (`src/identity/state/events.ts`)

| Ação | Payload | Quem reage |
|------|---------|-----------|
| `tenantContextReset` | `{ reason: 'switch' \| 'lost' }` | `identity` e todo slice futuro com dados por loja (descartar) |
| `sessionEnded` | `{ reason: 'logout' \| 'logout_unconfirmed' \| 'expired' \| 'revoked' }` | `session`, `identity` e todo slice futuro (descartar) |

### Selectors

`selectSessionStatus`, `selectIsAuthenticated`, `selectEndReason`, `selectLoginError`,
`selectRateLimitedUntil`, `selectIdentity`, `selectActiveMembership`, `selectTenantEntry`,
`selectNavigationAreas`, `selectIsRefreshingIdentity`, `selectIsSwitchingTenant`, `selectTenantSwitchError`,
`selectTenantContextVersion`. Derivados com `createSelector` quando retornam objetos novos.

## Fora do store (por instância de `makeStore`)

| Objeto | Responsabilidade |
|--------|------------------|
| `CredentialStore` | `get()`, `set(token)`, `clear()` do token bearer, somente em memória |
| `RequestScope` | `signal()` atual e `abortAll()` na troca de loja ou fim de sessão |
| `IdentityGateway` | Porta para a API de identidade (ver [contrato](contracts/identity-gateway.md)) |
| `Clock` | `now()`; substituível em testes |

## Estado local da UI (fora do Redux)

| Estado | Dono |
|--------|------|
| Campos de e-mail e senha | `LoginForm` (senha limpa após cada tentativa) |
| Segundos restantes do bloqueio | `LoginForm`, calculados de `rateLimitedUntil` |
| Formulários sujos registrados | `UnsavedChangesProvider` (contexto React) |
| `returnTo` | Query string (router) |
