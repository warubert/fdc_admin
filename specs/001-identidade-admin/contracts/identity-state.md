# Contrato: API pública do estado de identidade

Interface que componentes e os domínios das próximas etapas (catálogo, preço, estoque) podem
usar. Tudo o que não está listado aqui é interno a `src/identity/`. Modelo detalhado em
[data-model.md](../data-model.md).

## Store

`makeStore(deps?: Partial<StoreDeps>)` em `src/store/store.ts`:

```ts
interface StoreDeps {
  gateway: IdentityGateway        // padrão: gateway HTTP com NEXT_PUBLIC_API_BASE_URL
  credentials: CredentialStore    // padrão: novo, em memória
  requestScope: RequestScope      // padrão: novo
  clock: Clock                    // padrão: Date.now
}
```

- Cada chamada cria dependências novas (nenhum singleton). `StoreProvider` continua chamando
  `makeStore()` uma vez por montagem.
- `deps` é usado pelos testes para injetar fakes. Thunks recebem `StoreDeps` como
  `extraArgument` (tipado via `createAsyncThunk.withTypes`).
- DevTools continuam desligadas em produção; o token não está no estado.

## Thunks (casos de uso)

| Thunk | Entrada | Efeito |
|-------|---------|--------|
| `login` | `{ email, password }` | Autentica, guarda token no `CredentialStore`, define `expiresAt`, depois despacha `enterAfterLogin` |
| `loadIdentity` | — | Apenas carrega a identidade, com o sinal do `RequestScope`; captura `tenantContextVersion` no início e descarta sucesso, falha ou cancelamento se a versão mudou durante a chamada. Não dispara seleção de loja |
| `enterAfterLogin` | — | Aguarda `loadIdentity` concluir (identidade já gravada no store) e decide pelo valor retornado, com a função de domínio `resolveTenantEntry(identity)`, sem usar selectors; lê do estado apenas `identity.autoSelectAttempted`. Se for `auto` e ainda não tentado, despacha `selectTenant({ tenantId, auto: true })`. Chamado por `login` e por "Tentar novamente" do `SessionGate` |
| `selectTenant` | `{ tenantId, auto?: boolean }` (`auto` só é enviado por `enterAfterLogin`) | `condition`: não executa se já houver troca em andamento. Rejeita localmente se `tenantId` não estiver nas memberships ou já for a loja ativa; caso contrário despacha `tenantContextReset({ reason: 'switch' })`, aborta o `RequestScope` e chama o gateway. Sucesso ou falha são descartados se a versão de contexto mudou durante a chamada |
| `logout` | — | Chama `gateway.logout()`; independentemente do resultado limpa credenciais, aborta requisições e despacha `sessionEnded` com `logout` (204 ou 401) ou `logout_unconfirmed` (demais falhas) |
| `endSession` | `{ reason: 'expired' \| 'revoked' }` | Limpa credenciais, aborta requisições e despacha `sessionEnded` |
| `handleForbidden` | — | Usado por qualquer área autenticada ao receber `forbidden`: despacha `loadIdentity` para atualizar papel e permissões (FR-023), como recarga (`refreshing`), sem desmontar a área; a área exibe `AccessDenied`. `condition`: não executa se já houver recarga em andamento |

## Eventos para outros domínios

```ts
tenantContextReset({ reason: 'switch' | 'lost' })
sessionEnded({ reason: 'logout' | 'logout_unconfirmed' | 'expired' | 'revoked' })
```

**Obrigação dos slices com dados por loja** (próximas etapas): voltar ao estado inicial em
`extraReducers` para ambos os eventos e descartar resultados de thunks cuja
`selectTenantContextVersion` capturada no início difira da atual. Um teste por slice deve
provar isso.

## Selectors públicos

`selectIsAuthenticated`, `selectSessionStatus`, `selectEndReason`, `selectLoginError`,
`selectRateLimitedUntil`, `selectIdentity`, `selectActiveMembership`, `selectTenantEntry`,
`selectNavigationAreas`, `selectIsRefreshingIdentity`, `selectIsSwitchingTenant`, `selectTenantSwitchError`,
`selectTenantContextVersion`.

## Regras

- Componentes usam somente `useAppDispatch`, `useAppSelector` e `useAppStore`.
- Nenhum componente lê o `CredentialStore` nem chama o gateway diretamente.
- Nenhuma ação carrega token ou senha no payload (`login` recebe a senha como argumento do
  thunk, que não é armazenado; `meta.arg` não é usado em reducers nem registrado).
