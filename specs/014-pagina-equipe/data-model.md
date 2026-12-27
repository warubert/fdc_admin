# Data Model: Página de equipe

Tudo em memória, por loja ativa. Tipos de domínio sem dependência de React, Next, Redux ou HTTP.

## TeamMember (`team/domain/team.ts`)

| Campo | Tipo | Origem (contrato `TeamMember`) | Regra |
| --- | --- | --- | --- |
| `userId` | `string` (uuid) | `user_id` | identifica o membro nas ações |
| `email` | `string` | `email` | exibido só a quem tem `team.read` |
| `isOwner` | `boolean` | `is_owner` | proprietário: sem ações na linha |
| `role` | `Role` | `role` | rótulo por `roleLabel` |
| `permissions` | `readonly string[]` | `permissions` | ordem do servidor; rótulo por `permissionLabel` |

Conversão DTO → domínio no gateway; corpo fora do formato (campos ausentes, papel desconhecido,
permissões que não são strings) → `unexpected`.

Funções puras:

- `ASSIGNABLE_ROLES: readonly AssignableRole[]` — os 7 papéis atribuíveis, na ordem do contrato.
- `isAssignableRole(role: Role): role is AssignableRole`.
- `canManageMember(member, canManage: boolean): boolean` — `canManage && !member.isOwner`.
- `isSelf(member, currentUserId: string | null): boolean`.

## Invitation (`team/domain/invitation.ts`)

| Campo | Tipo | Regra |
| --- | --- | --- |
| entrada `email` | `string` | aparado; obrigatório; formato de e-mail simples; ≤ 254 caracteres |
| entrada `role` | `AssignableRole \| ''` | obrigatório |
| resultado `id` | `string` (uuid) | não exibido |
| resultado `expiresAt` | `number` (Unix s) | exibido por `formatExpiry(expiresAt, timeZone?)` em pt-BR |

- `validateInvitation({ email, role }) → { ok: true; value: { email, role } } | { ok: false; errors: { email?: 'required' | 'invalid'; role?: 'required' } }`.

## Permission labels (`team/domain/permissionLabels.ts`)

- `PERMISSION_LABELS: Readonly<Record<string, string>>` — 16 chaves (research R5).
- `permissionLabel(key: string): string` — rótulo ou a própria chave.

## Estado (slice `team`, `team/state/teamSlice.ts`)

```text
TeamState {
  list: {
    status: 'idle' | 'loading' | 'ready' | 'failed'
    items: TeamMember[]
    error: CatalogError | null
    requestId: string | null      // só o último pedido vale
  }
}
```

Transições:

- `loadTeam.pending` → `status = 'loading'`, guarda `requestId` (mantém `items` para a recarga
  não piscar).
- `loadTeam.fulfilled` (mesmo `requestId`) → `ready`, `items`, `error = null`.
- `loadTeam.rejected` (mesmo `requestId`, não descartado) → `failed`, `error`.
- `tenantContextReset` e `sessionEnded` → estado inicial (lista descartada).

As mutações (`changeMemberRole`, `inviteMember`, `removeMember`) não alteram o slice: o resultado
é tratado no diálogo (estado local: enviando, erro) e a tela recarrega a lista.

Selectors (`team/state/teamSelectors.ts`):

- `selectCanReadTeam` — membership ativa tem `team.read`.
- `selectCanManageTeam` — membership ativa tem `team.manage`.
- `selectCurrentUserId` — id do usuário da identidade (ou `null`).
- `selectTeamList` — o sub-estado `list`.

## Estado local dos diálogos (componentes)

- Troca de papel: papel escolhido (inicia no atual), `submitting`, mensagem de erro.
- Convite: e-mail, papel, erros de campo, `submitting`, mensagem de erro; após sucesso, o aviso
  com a expiração vai para a região de status da página.
- Remoção: `submitting`, mensagem de erro.
