# Implementation Plan: Página de equipe

**Branch**: `main` (sem branch dedicada; nenhuma foi solicitada) | **Date**: 2026-12-27 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/014-pagina-equipe/spec.md`

## Summary

Nova área "Equipe" (`/equipe`) no painel: lista os membros da loja ativa com papel, proprietário,
"(você)" e permissões expansíveis; o proprietário (permissão `team.manage`) troca papéis por
diálogo, convida por e-mail e remove membros com confirmação. A integração usa as rotas de equipe
já existentes no contrato `openapi-admin-identity.yaml` v2.0.0 (sem mudança de contrato nem de
tipos gerados). O código fica num módulo novo `frontend/src/team/` (domínio, aplicação,
infraestrutura, estado e UI), que reaproveita os padrões das telas de categorias e de materiais:
porta que nunca lança, thunks com `settle` (descarte por versão de contexto e recarga de
permissões em `403`), slice que zera na troca de loja e no fim da sessão, `Dialog` compartilhado e
mensagens por operação e erro. O plano do Admin ganha a etapa correspondente.

## Technical Context

**Language/Version**: TypeScript (strict) com Node conforme `.nvmrc`

**Primary Dependencies**: Next.js (App Router; versão do lockfile, ver `node_modules/next/dist/docs/`),
React, Redux Toolkit + react-redux, openapi-fetch + openapi-typescript (tipos em
`src/api/generated/identity.ts`), Tailwind CSS v4, lucide-react. Nenhuma dependência nova.

**Storage**: somente memória (slice Redux `team`); nada persistido no navegador.

**Testing**: Vitest + Testing Library (jsdom), fakes de gateway em `application/testing/`,
`renderWithStore`; validação manual com backend local + MailCatcher (aceite, clarify).

**Target Platform**: navegador (painel admin em `http://localhost:5173`, API em `http://localhost:3000`).

**Project Type**: aplicação web (frontend de um repositório com contratos e ADRs; backend em repositório irmão).

**Performance Goals**: lista carregada numa única requisição; ações com uma requisição cada, mais a recarga da lista.

**Constraints**: backend como autoridade; status não documentados → `unexpected`; mutações nunca
repetidas automaticamente; troca de loja descarta dados; e-mails só para quem tem `team.read`;
tela pequena sem rolagem horizontal da página; Tailwind só com tokens e módulos de estilos.

**Scale/Scope**: equipes pequenas (dezenas de membros, sem paginação no contrato); 1 rota, 4
operações, 3 diálogos, 16 rótulos de permissão.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Princípio | Avaliação |
| --- | --- |
| I. Backend como autoridade | ✅ Permissões da sessão só orientam (menu, ações); toda resposta real é tratada; `403` recarrega permissões (`handleForbidden` via `settle`); nada de `tenant_id` enviado. |
| II. Contratos OpenAPI | ✅ Usa o cliente tipado gerado; nenhum endpoint presumido; `429` não documentado vira `unexpected` (decisão D1); sem lista de convites (lacuna registrada no spec). |
| III. Isolamento de tenant | ✅ Slice `team` zera em `tenantContextReset`/`sessionEnded`; thunks descartam respostas de outra versão de contexto; diálogos fecham na troca. |
| IV. Credenciais e dados | ✅ Nenhum log; e-mails exibidos só com `team.read`; acesso negado não mostra dados; nada em storage. |
| V. Integridade | ✅ Sem dinheiro/estoque; mutações sem repetição automática; botões bloqueados durante o envio; `409/422/503` com mensagens sem perder o formulário. |
| VI. Testes primeiro | ✅ Tarefas de teste antes da implementação em cada camada; cobre permissões, troca de loja, erros, carregamento e lista com só o dono; validação com backend local no aceite. |
| VII. Escopo incremental | ✅ Etapa autorizada pelo usuário (27/12/2026); plano do Admin atualizado; fora do escopo explícito (convites pendentes, aceite, transferência, auditoria). |
| VIII. Práticas de design | ✅ Domínio puro (`team/domain`), porta + gateway HTTP (`application`/`infrastructure`), thunks fora dos reducers, slice com reducers/selectors testados primeiro, componentes só de apresentação; estado de formulário local. |

Resultado: sem violações. Reavaliado após a Fase 1: sem mudanças.

## Project Structure

### Documentation (this feature)

```text
specs/014-pagina-equipe/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   ├── team-gateway.md
│   └── ui-routes.md
├── decisoes-autonomas.md
├── checklists/requirements.md
└── tasks.md            # /speckit-tasks
```

### Source Code (repository root)

```text
frontend/src/
├── app/(painel)/equipe/page.tsx            # rota (Server Component que monta TeamScreen)
├── identity/domain/navigation.ts           # + área "Equipe" (team.read)
├── store/store.ts                          # + teamSlice, teamGateway, TeamDeps
└── team/
    ├── domain/
    │   ├── team.ts                         # TeamMember, ASSIGNABLE_ROLES, isAssignableRole, canManageMember, isSelf
    │   ├── invitation.ts                   # validação de convite (e-mail, papel), Invitation
    │   └── permissionLabels.ts             # rótulos pt-BR das 16 permissões + fallback
    ├── application/
    │   ├── ports.ts                        # TeamGateway, TeamDeps
    │   ├── teamThunks.ts                   # loadTeam, changeMemberRole, inviteMember, removeMember
    │   └── testing/fakeTeamGateway.ts
    ├── infrastructure/
    │   └── httpTeamGateway.ts              # rotas /api/v1/identity/team…, /invitations
    ├── state/
    │   ├── teamSlice.ts
    │   └── teamSelectors.ts                # selectCanReadTeam, selectCanManageTeam, selectTeamMembers…
    └── ui/
        ├── TeamScreen.tsx                  # AccessDenied | conteúdo; status; diálogos
        ├── TeamMemberList.tsx              # lista responsiva com "(você)", proprietário, permissões expansíveis, ações
        ├── ChangeRoleDialog.tsx
        ├── InviteMemberDialog.tsx
        ├── RemoveMemberDialog.tsx
        ├── RoleSelect.tsx                  # seletor dos papéis atribuíveis
        ├── teamMessages.ts                 # textos por operação/erro
        ├── teamRoute.ts                    # TEAM_PATH = '/equipe'
        └── testing/renderTeam.tsx
docs/frontend_admin_plano.md                # nova etapa + ajuste do "fora do escopo"
```

**Structure Decision**: módulo `frontend/src/team/` no padrão de `materials/` (decisão D2),
reutilizando `catalogThunkCreator`/`settle`/`DISCARDED` (como `materials/application/materialsThunk.ts`),
`CatalogError`/`Result` e os auxiliares HTTP de `catalog/infrastructure/catalogHttp.ts`, além de
`roleLabel`/`hasPermission` de `identity/domain/identity.ts` e `Dialog`/`styles` de `shared/ui`.

## Complexity Tracking

Sem violações a justificar.
