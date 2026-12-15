# Contrato: porta `IdentityGateway`

Fronteira entre a aplicação (thunks) e a API de identidade. Definida em
`src/identity/application/ports.ts`; implementada em
`src/identity/infrastructure/httpIdentityGateway.ts` sobre o cliente tipado (`openapi-fetch`)
gerado de [openapi-admin-identity.yaml](../../../docs/openapi-admin-identity.yaml). Nos testes,
um fake implementa a mesma interface.

```ts
type Result<T> = { ok: true; value: T } | { ok: false; error: IdentityError }

interface IdentityGateway {
  login(input: { email: string; password: string }): Promise<Result<{ accessToken: string; expiresAt: number }>>
  logout(): Promise<Result<void>>
  getIdentity(signal?: AbortSignal): Promise<Result<Identity>>
  selectTenant(tenantId: string, signal?: AbortSignal): Promise<Result<Identity>>
}
```

O gateway nunca lança exceções para respostas HTTP ou falha de rede; sempre devolve `Result`.
`AbortError` é devolvido como `{ ok: false, error: { kind: 'unexpected' } }` e descartado pelo
thunk (a versão de contexto mudou).

## Mapeamento endpoint → resultado

| Operação | Endpoint | Sucesso | Erros mapeados |
|----------|----------|---------|----------------|
| `login` | `POST /api/v1/auth/login` (sem bearer) | `200` → `{ accessToken, expiresAt }` | `401`→`invalid_credentials`, `422`→`validation`, `429`→`rate_limited(parseRetryAfter(Retry-After))`, `503`→`unavailable`, `500`→`unexpected`, rede→`network` |
| `logout` | `POST /api/v1/auth/logout` | `204` | `401`→`unauthorized`, `500`→`unexpected`, rede→`network`; status não documentado (ex.: `503`)→`unexpected` |
| `getIdentity` | `GET /api/v1/identity` | `200` → `toIdentity(dto)` | `401`→`unauthorized`, `503`→`unavailable`*, `500`→`unexpected`, rede→`network` |
| `selectTenant` | `PUT /api/v1/identity/tenant` `{ tenant_id }` | `200` → `toIdentity(dto)` | `401`→`unauthorized`, `403`→`forbidden`, `422`→`validation`, `503`→`unavailable`*, `500`→`unexpected`, rede→`network` |

\* Não documentado no contrato; tratado como falha temporária genérica (spec, Assumptions).
Qualquer outro status ou corpo fora do esquema → `unexpected`.

**Resultado do logout para o thunk** (FR-011, FR-012): `204` ou `401` (sessão já encerrada no
servidor) → `sessionEnded({ reason: 'logout' })`; qualquer outra falha (`network`,
`unexpected`) → `sessionEnded({ reason: 'logout_unconfirmed' })`.

## Cliente autenticado

`createAuthorizedClient({ baseUrl, credentials, onUnauthorized, fetch? })`:

- injeta `Authorization: Bearer <token>` a partir de `CredentialStore.get()` em toda requisição,
  exceto `login`;
- ao receber `401` em requisição autenticada, chama `onUnauthorized()` uma única vez por sessão,
  exceto na requisição de logout, reconhecida pelo método `POST` com caminho
  `/api/v1/auth/logout` (o 401 do logout é tratado pelo próprio thunk como `logout`);
- repassa o `AbortSignal` do `RequestScope`;
- não registra URL com query, cabeçalhos, corpo de requisição ou resposta.

Reutilizado pelos gateways de catálogo e estoque das próximas etapas.

## Garantias testáveis

1. `login` nunca envia `Authorization`.
2. `selectTenant` envia somente `tenant_id` recebido como argumento; o thunk só o chama com um
   `tenantId` presente em `identity.memberships`.
3. Nenhuma chamada a `console.*` contém token, senha ou cabeçalho (verificado por spy nos testes).
4. `Retry-After` ausente, `0`, negativo ou não numérico → `retryAfterSeconds = 60`.
