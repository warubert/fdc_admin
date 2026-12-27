# Contrato interno: TeamGateway

Porta em `frontend/src/team/application/ports.ts`; implementação HTTP em
`frontend/src/team/infrastructure/httpTeamGateway.ts` sobre `createAuthorizedClient<IdentityPaths>`
(tipos gerados de `docs/openapi-admin-identity.yaml`). Nunca lança exceções para respostas HTTP ou
de rede; nada é registrado em log.

```ts
export interface TeamGateway {
  /** Membros ativos da loja ativa, na ordem do servidor. */
  list(signal?: AbortSignal): Promise<Result<TeamMember[]>>
  /** Define o papel; o servidor responde 204 sem corpo. Nunca repetido. */
  changeRole(userId: string, role: AssignableRole): Promise<Result<void>>
  /** Cria o convite; 202 com { id, expires_at }. Nunca repetido. */
  invite(input: { email: string; role: AssignableRole }): Promise<Result<{ id: string; expiresAt: number }>>
  /** Desativa a membership; 204. Nunca repetido. */
  remove(userId: string): Promise<Result<void>>
}

export interface TeamDeps {
  teamGateway: TeamGateway
  requestScope: RequestScope
}
```

Mapeamento de status: ver [research R3](../research.md#r3--status-por-operação-contrato-v200).
Corpo de sucesso fora do formato → `unexpected`.

## Thunks (`team/application/teamThunks.ts`)

Criados com `catalogThunkCreator<TeamDeps>()`; todos passam por `settle` e rejeitam com
`meta.discarded = true` quando a loja ou a sessão mudou durante a chamada.

| Thunk | Argumento | Fulfilled | Observação |
| --- | --- | --- | --- |
| `team/load` → `loadTeam` | `void` | `TeamMember[]` | usa `requestScope.signal()` |
| `team/changeRole` → `changeMemberRole` | `{ userId, role }` | `void` | — |
| `team/invite` → `inviteMember` | `{ email, role }` | `{ id, expiresAt }` | — |
| `team/remove` → `removeMember` | `{ userId }` | `void` | — |

## Fake para testes (`team/application/testing/fakeTeamGateway.ts`)

`createFakeTeamGateway({ list?, changeRole?, invite?, remove? })` com respostas configuráveis
(resultado fixo, sequência ou promessa controlada) e registro das chamadas; `member(...)` monta um
`TeamMember` de exemplo.
