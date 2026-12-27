---

description: "Tarefas da página de equipe"
---

# Tasks: Página de equipe

**Input**: Design documents from `/specs/014-pagina-equipe/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/team-gateway.md,
contracts/ui-routes.md, quickstart.md

**Tests**: obrigatórios (constituição, Princípios VI e VIII — TDD). Cada tarefa de teste é escrita
primeiro e precisa falhar antes da implementação correspondente.

**Organization**: tarefas agrupadas por história do spec (US1–US4).

## Format: `[ID] [P?] [Story] Description`

- **[P]**: pode rodar em paralelo (arquivos diferentes, sem dependência pendente)
- **[Story]**: história do spec (US1, US2, US3, US4)
- Caminhos relativos à raiz do repositório; código em `frontend/src/`

---

## Phase 1: Setup

**Purpose**: confirmar o ambiente e as referências antes de codificar

- [X] T001 Confirmar que `frontend/src/api/generated/identity.ts` já contém `/api/v1/identity/team`, `/api/v1/identity/team/{user_id}/role`, `/api/v1/identity/team/{user_id}` e `/api/v1/identity/invitations` e o schema `AssignableRole` (sem regenerar nem editar tipos; `npm run api:generate` não deve produzir diff) e ler `frontend/node_modules/next/dist/docs/` para rotas do App Router antes de criar `frontend/src/app/(painel)/equipe/page.tsx`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: domínio, porta, gateway, thunks, slice e registro no store usados por todas as histórias

**⚠️ CRITICAL**: nenhuma história começa antes desta fase

### Testes (escrever primeiro, confirmar a falha)

- [X] T002 [P] Testes do domínio da equipe em `frontend/src/team/domain/team.test.ts`: `ASSIGNABLE_ROLES` tem os 7 papéis na ordem do contrato e nunca `owner`; `isAssignableRole`; `canManageMember` (falso para `TeamMember.isOwner` ou sem gestão); `isSelf` com `TeamMember.userId` e id `null` (data-model.md `TeamMember.userId`, `TeamMember.isOwner`, `TeamMember.role`)
- [X] T003 [P] Testes do gateway HTTP em `frontend/src/team/infrastructure/httpTeamGateway.test.ts` com `fetch` falso: `list` converte `200` em `TeamMember[]` na ordem do servidor e rejeita corpo fora do formato (campo ausente, papel desconhecido, permissões não-string) como `unexpected`; `changeRole` envia `PUT …/team/{user_id}/role` com `{ role }` e trata `204`, `403`, `404`, `422`; `invite` envia `POST /api/v1/identity/invitations` com `{ email, role }` e converte `202` em `{ id, expiresAt }`, trata `403`, `409`, `422`, `503` e corpo inválido; `remove` envia `DELETE …/team/{user_id}` e trata `204`, `403`; `429` e `500` viram `unexpected`; `TypeError` vira `network`; nenhuma mutação é repetida (research.md R3; contracts/team-gateway.md; data-model.md `TeamMember.email`, `TeamMember.permissions`)
- [X] T004 [P] Fake configurável em `frontend/src/team/application/testing/fakeTeamGateway.ts` (`createFakeTeamGateway`, `member(...)`, resultados fixos/sequência/promessa controlada, registro de chamadas) conforme contracts/team-gateway.md
- [X] T005 Testes dos thunks em `frontend/src/team/application/teamThunks.test.ts` usando o fake de T004: `loadTeam`, `changeMemberRole`, `inviteMember`, `removeMember` resolvem com o valor da porta; rejeitam com o erro da porta e `meta.discarded = false`; rejeitam com `meta.discarded = true` quando `tenantContextReset` ocorre durante a chamada; `403` dispara a recarga de permissões (`handleForbidden`); `loadTeam` usa `requestScope.signal()`
- [X] T006 [P] Testes do slice e selectors em `frontend/src/team/state/teamSlice.test.ts` e `frontend/src/team/state/teamSelectors.test.ts`: transições de data-model.md "Estado (slice `team`)" (pending mantém itens, só o último `requestId` vale, descarte ignorado), reset em `tenantContextReset` e `sessionEnded`; `selectCanReadTeam`, `selectCanManageTeam`, `selectCurrentUserId`, `selectTeamList`

### Implementação

- [X] T007 [P] Implementar `frontend/src/team/domain/team.ts` (tipo `TeamMember` com os campos de data-model.md `TeamMember.userId`, `TeamMember.email`, `TeamMember.isOwner`, `TeamMember.role`, `TeamMember.permissions`; `AssignableRole`; `ASSIGNABLE_ROLES`; `isAssignableRole`; `canManageMember`; `isSelf`) até T002 passar
- [X] T008 Implementar `frontend/src/team/application/ports.ts` (`TeamGateway`, `TeamDeps`, reexport de `Result`) e `frontend/src/team/infrastructure/httpTeamGateway.ts` (conversão do `202` em data-model.md `Invitation.id` e `Invitation.expiresAt`) sobre `createAuthorizedClient<IdentityPaths>` e os auxiliares de `frontend/src/catalog/infrastructure/catalogHttp.ts`, até T003 passar
- [X] T009 Implementar `frontend/src/team/application/teamThunks.ts` com `catalogThunkCreator<TeamDeps>()`, `settle` e `DISCARDED` (como `frontend/src/materials/application/materialsThunk.ts`), até T005 passar
- [X] T010 Implementar `frontend/src/team/state/teamSlice.ts` e `frontend/src/team/state/teamSelectors.ts` até T006 passar
- [X] T011 Registrar `teamSlice` em `combineSlices`, `TeamDeps` em `StoreDeps` e `teamGateway: deps.teamGateway ?? createHttpTeamGateway(http)` em `frontend/src/store/store.ts`; em `frontend/src/store/store.test.tsx`, acrescentar primeiro um caso que confirme o estado inicial `team` no store e o uso de um `teamGateway` injetado (no padrão dos gateways já testados ali)

**Checkpoint**: domínio, gateway, thunks e estado testados; nenhuma tela ainda

---

## Phase 3: User Story 1 - Ver a equipe da loja (Priority: P1) 🎯 MVP

**Goal**: área "Equipe" no menu para quem tem `team.read`; lista com e-mail, papel, proprietário, "(você)" e permissões expansíveis; estados de carregamento, erro e acesso negado; troca de loja descarta a lista.

**Independent Test**: com o fake, renderizar a tela como proprietário, administrador, auditor e gestor de catálogo e conferir lista, menu e acesso negado; trocar de loja e conferir que a lista anterior some.

### Testes (escrever primeiro, confirmar a falha)

- [X] T012 [P] [US1] Teste em `frontend/src/identity/domain/navigation.test.ts`: área "Equipe" (`/equipe`) aparece só com `team.read` e `isAreaActive` cobre `/equipe`
- [X] T013 [P] [US1] Testes de `frontend/src/team/domain/permissionLabels.test.ts`: as 16 chaves de research.md R5 têm rótulo; chave desconhecida volta como veio (data-model.md `TeamMember.permissions`)
- [X] T014 [P] [US1] Testes de mensagens da lista em `frontend/src/team/ui/teamMessages.test.ts` (operação `list`: `forbidden`, `unavailable`, `network`/`unexpected`, outros) conforme contracts/ui-routes.md
- [X] T015 [P] [US1] Utilitário de render `frontend/src/team/ui/testing/renderTeam.tsx` (store com identidade ativa, permissões, id do usuário e `teamGateway` falso; mock de `next/navigation`), no padrão de `frontend/src/catalog/ui/testing/renderCategories.tsx`
- [X] T016 [US1] Testes de `frontend/src/team/ui/TeamScreen.test.tsx`: sem `team.read` mostra acesso negado sem consultar nem exibir e-mails; carregamento inicial anuncia "Carregando equipe…"; lista na ordem do servidor com selo "Proprietário", "(você)" na linha do usuário e rótulo do papel; botão "Ver permissões de {e-mail}" alterna `aria-expanded` e mostra os rótulos na ordem do servidor; falha mostra alerta e "Tentar novamente" recarrega; loja só com o proprietário mostra uma linha sem ações; resposta com lista vazia mostra "Nenhum membro encontrado." (contracts/ui-routes.md, "Estados da lista")
- [X] T017 [US1] Testes de `frontend/src/team/ui/TeamScreen.readonly.test.tsx` (administrador/auditor: lista sem "Convidar membro", "Alterar papel de …" e "Remover …"; um `403` na consulta da lista recarrega as permissões e, se a nova identidade não tiver `team.read`, a tela passa a acesso negado sem e-mails; se perder só `team.manage`, as ações somem — spec, Edge Cases) e `frontend/src/team/ui/TeamScreen.tenantSwitch.test.tsx` (troca de loja com a página aberta, no padrão de `frontend/src/catalog/ui/testing/twoStores.tsx`: itens da loja anterior somem, resposta atrasada é descartada, nada é consultado durante a troca, a nova loja é carregada; sessão encerrada limpa a lista)

### Implementação

- [X] T018 [P] [US1] Implementar `frontend/src/team/domain/permissionLabels.ts` (`PERMISSION_LABELS`, `permissionLabel`) até T013 passar
- [X] T019 [P] [US1] Acrescentar a área `{ id: 'team', label: 'Equipe', href: '/equipe', requiredPermission: 'team.read' }` em `frontend/src/identity/domain/navigation.ts` até T012 passar
- [X] T020 [P] [US1] Implementar as mensagens de lista em `frontend/src/team/ui/teamMessages.ts` e `TEAM_PATH` em `frontend/src/team/ui/teamRoute.ts` até T014 passar
- [X] T021 [US1] Implementar `frontend/src/team/ui/TeamMemberList.tsx` (lista `<ul aria-label="Membros da equipe">` responsiva, e-mail com quebra, "(você)", selo "Proprietário", papel, expansão local de permissões com `aria-expanded`/`aria-controls`, slots de ação só quando `canManageMember`), usando tokens e `frontend/src/shared/ui/styles.ts`
- [X] T022 [US1] Implementar `frontend/src/team/ui/TeamScreen.tsx` (`AccessDenied` sem `team.read`; cabeçalho "IDENTIDADE"/"Equipe" com `h1` focável; região de status única; carga com `loadTeam` fora da troca de loja; estados de contracts/ui-routes.md) e `frontend/src/app/(painel)/equipe/page.tsx`, até T016 e T017 passarem

**Checkpoint**: US1 entregue e testada sozinha (MVP)

---

## Phase 4: User Story 2 - Trocar o papel de um membro (Priority: P1)

**Goal**: o proprietário troca o papel por diálogo (seletor iniciado no papel atual, envio só ao confirmar) e vê a lista recarregada.

**Independent Test**: com o fake, como proprietário, alterar um gestor de catálogo para auditor e conferir a chamada única, o aviso e a recarga; conferir as recusas `403`, `404`, `422`, `401`, `503` e de rede.

### Testes (escrever primeiro, confirmar a falha)

- [X] T023 [P] [US2] Testes de mensagens da troca em `frontend/src/team/ui/teamMessages.test.ts` (operação `changeRole`: `forbidden`, `not_found`, `validation`, `unauthorized`, `unavailable`, `network`/`unexpected`) conforme contracts/ui-routes.md
- [X] T024 [P] [US2] Testes de `frontend/src/team/ui/ChangeRoleDialog.test.tsx`: seletor com os 7 papéis atribuíveis e sem "Proprietário", iniciado no `TeamMember.role` atual (data-model.md `TeamMember.role`); mudar o seletor não envia; salvar sem mudança fecha sem enviar; salvar envia uma única vez com botões desabilitados e "Salvando…"; erro mantém o diálogo e a escolha; `not_found` chama o callback de membro ausente; Escape/Cancelar fecham sem enviar
- [X] T025 [US2] Testes de `frontend/src/team/ui/TeamScreen.changeRole.test.tsx`: proprietário vê "Alterar papel de {e-mail}" só em membros não proprietários; sucesso fecha o diálogo, anuncia "Papel de {e-mail} alterado para {papel}." e recarrega a lista; `not_found` fecha, avisa e recarrega; troca de loja com o diálogo aberto fecha o diálogo e descarta a resposta

### Implementação

- [X] T026 [P] [US2] Implementar `frontend/src/team/ui/RoleSelect.tsx` (seletor rotulado dos papéis atribuíveis com `roleLabel`, opção vazia opcional)
- [X] T027 [US2] Implementar as mensagens `changeRole` em `frontend/src/team/ui/teamMessages.ts` e `frontend/src/team/ui/ChangeRoleDialog.tsx` (sobre `frontend/src/shared/ui/Dialog.tsx`, dispatch de `changeMemberRole`, descarte ignorado) até T023 e T024 passarem
- [X] T028 [US2] Integrar o diálogo em `frontend/src/team/ui/TeamScreen.tsx` e `frontend/src/team/ui/TeamMemberList.tsx` (ação "Alterar papel de {e-mail}", aviso, recarga, fechamento na troca de loja) até T025 passar

**Checkpoint**: US1 e US2 funcionam juntas e separadas

---

## Phase 5: User Story 3 - Convidar um novo membro (Priority: P2)

**Goal**: o proprietário convida por e-mail e papel, com validação de campos, mensagens por recusa e aviso com a expiração no horário local.

**Independent Test**: com o fake, convidar um e-mail novo (aviso com data e hora), repetir com e-mail de membro (`409` no campo), simular `503`, `422`, `403`, `401` e rede.

### Testes (escrever primeiro, confirmar a falha)

- [X] T029 [P] [US3] Testes de `frontend/src/team/domain/invitation.test.ts`: `validateInvitation` apara espaços e aplica as regras de data-model.md `Invitation.email` (obrigatório, formato, limite) e `Invitation.role` (obrigatório); `formatExpiry` converte data-model.md `Invitation.expiresAt` para data e hora pt-BR com fuso injetado (ex.: `America/Sao_Paulo`)
- [X] T030 [P] [US3] Testes de mensagens do convite em `frontend/src/team/ui/teamMessages.test.ts` (operação `invite`: `conflict` no campo E-mail, `validation`, `unavailable`, `forbidden`, `unauthorized`, `network`/`unexpected` com texto de incerteza do convite) conforme contracts/ui-routes.md
- [X] T031 [US3] Testes de `frontend/src/team/ui/InviteMemberDialog.test.tsx`: erros de campo com `aria-invalid`/`aria-describedby` e sem envio; papel sem pré-seleção; envio único com "Enviando…"; `409` mostra a mensagem no campo E-mail mantendo os dados; `503`/`422`/`403` mantêm os dados; sucesso entrega `{ email, expiresAt }` ao callback
- [X] T032 [US3] Testes de `frontend/src/team/ui/TeamScreen.invite.test.tsx`: "Convidar membro" só com `team.manage`; sucesso fecha e anuncia "Convite enviado para {e-mail}. Ele vale até {data e hora}." sem recarregar a lista; troca de loja com o diálogo aberto fecha o diálogo

### Implementação

- [X] T033 [P] [US3] Implementar `frontend/src/team/domain/invitation.ts` (`validateInvitation` para data-model.md `Invitation.email` e `Invitation.role`; `formatExpiry` para data-model.md `Invitation.expiresAt`) até T029 passar
- [X] T034 [US3] Implementar as mensagens `invite` em `frontend/src/team/ui/teamMessages.ts` e `frontend/src/team/ui/InviteMemberDialog.tsx` (estado local de formulário, `RoleSelect` com opção vazia, dispatch de `inviteMember`) até T030 e T031 passarem
- [X] T035 [US3] Integrar o botão "Convidar membro" e o diálogo em `frontend/src/team/ui/TeamScreen.tsx` até T032 passar

**Checkpoint**: US1–US3 funcionam

---

## Phase 6: User Story 4 - Remover um membro (Priority: P3)

**Goal**: o proprietário remove um membro após confirmação explícita; a lista é recarregada após sucesso ou recusa.

**Independent Test**: com o fake, remover um auditor (confirmação com o e-mail, chamada única, aviso, recarga, foco no título); cancelar sem chamada; recusa `403` com aviso e recarga.

### Testes (escrever primeiro, confirmar a falha)

- [X] T036 [P] [US4] Testes de mensagens da remoção em `frontend/src/team/ui/teamMessages.test.ts` (operação `remove`: `forbidden` → "Não foi possível remover {e-mail}. A lista foi atualizada.", `unauthorized`, `unavailable`, `network`/`unexpected`) conforme contracts/ui-routes.md
- [X] T037 [P] [US4] Testes de `frontend/src/team/ui/RemoveMemberDialog.test.tsx`: texto com o e-mail e as consequências; Cancelar não envia; Remover envia uma única vez com "Removendo…"; sucesso e `403` chamam os callbacks (o diálogo fecha); `401`, `503`, rede e `unexpected` mantêm o diálogo aberto com a mensagem, sem reenvio (FR-010)
- [X] T038 [US4] Testes de `frontend/src/team/ui/TeamScreen.remove.test.tsx`: "Remover {e-mail}" só para membros não proprietários com `team.manage`; sucesso anuncia "{e-mail} foi removido da equipe.", recarrega e foca o título; `403` fecha, avisa e recarrega; troca de loja fecha o diálogo

### Implementação

- [X] T039 [US4] Implementar as mensagens `remove` em `frontend/src/team/ui/teamMessages.ts` e `frontend/src/team/ui/RemoveMemberDialog.tsx` (botão `buttonClass({ variant: 'danger' })`, dispatch de `removeMember`) até T036 e T037 passarem
- [X] T040 [US4] Integrar a ação "Remover {e-mail}" e o diálogo em `frontend/src/team/ui/TeamScreen.tsx` e `frontend/src/team/ui/TeamMemberList.tsx` até T038 passar

**Checkpoint**: todas as histórias funcionam

---

## Phase 7: Polish & Cross-Cutting Concerns

- [X] T041 [P] Atualizar `docs/frontend_admin_plano.md`: nova linha na tabela de etapas para a página de equipe (entrega e aceite, referência a `specs/014-pagina-equipe/`), retirar "gestão de equipe" da lista de itens fora do escopo mantendo fora convites pendentes, aceite de convite, transferência de propriedade e histórico de auditoria, e ajustar o "Pontos a resolver" 7 (o convite continua sem link; o painel ainda não tem tela de aceite) (FR-015)
- [X] T042 [P] Conferir tela pequena (FR-014): `TeamMemberList` e diálogos sem largura fixa que force rolagem horizontal, e-mails longos quebrando; manter só tokens e classes ordenadas (`npm run format`)
- [X] T043 Rodar os gates de `specs/014-pagina-equipe/quickstart.md` (seção "Automatizado") a partir de `frontend/` e corrigir o que falhar dentro do escopo
- [X] T044 Validação manual com o backend local seguindo `specs/014-pagina-equipe/quickstart.md` (seção "Manual", passos 1–9) e registrar o resultado (data, perfis usados sem credenciais, problemas) na etapa em `docs/frontend_admin_plano.md` (SC-006); se o backend local estiver indisponível, registrar o bloqueio no relatório e em `specs/014-pagina-equipe/decisoes-autonomas.md`

---

## Dependencies & Execution Order

- **Setup (T001)** → **Foundational (T002–T011)** → histórias.
- **US1 (T012–T022)** depende só da fundação; é o MVP.
- **US2 (T023–T028)**, **US3 (T029–T035)** e **US4 (T036–T040)** dependem da fundação e da tela
  de US1 (`TeamScreen`/`TeamMemberList`), mas não umas das outras; como editam os mesmos arquivos
  de tela e de mensagens, seguem em sequência US2 → US3 → US4.
- **Polish (T041–T044)** depois das histórias; T041 e T042 podem rodar em paralelo; T043 antes de T044.
- Dentro de cada fase: testes antes da implementação; T004 antes de T005; T015 antes de T016–T017.

## Parallel Opportunities

- Fundação: T002, T003, T004 e T006 em paralelo; depois T007 em paralelo com T008.
- US1: T012, T013, T014 e T015 em paralelo; depois T018, T019 e T020 em paralelo.
- US2: T023 e T024 em paralelo; T026 em paralelo com T023/T024.
- US3: T029 e T030 em paralelo; T033 em paralelo com T030/T031.
- US4: T036 e T037 em paralelo.

## Implementation Strategy

1. Fundação completa e verde.
2. US1 (MVP): ver a equipe com permissões; validar sozinha.
3. US2: troca de papel (a necessidade que motivou a etapa).
4. US3 e US4 em sequência.
5. Polish: plano do Admin, tela pequena, gates e validação manual com o backend local.
