# Handover — implementação da página de equipe (feature 014)

Você é o agente de implementação desta feature. Você não vê a conversa que a planejou: tudo o que
precisa está aqui e nos arquivos citados. Responda e registre tudo em português do Brasil.

## Objetivo

Implementar a área "Equipe" (`/equipe`) do painel administrativo: lista dos membros da loja ativa
(e-mail, papel em português, selo de proprietário, "(você)" e permissões expansíveis com nomes em
português), troca de papel por diálogo, convite por e-mail e papel e remoção com confirmação,
respeitando `team.read`/`team.manage` e as respostas reais da API. O resultado esperado é a tela
funcionando com testes que falharam antes da implementação, todos os gates da CI verdes, o plano do
Admin atualizado e a validação manual com o backend local registrada.

## Localização

- Raiz do repositório: `/home/will/projetos/fdc/fdc_admin` (frontend em `frontend/`; backend no
  repositório irmão `/home/will/projetos/fdc/fdc_backend`, só para consulta e para subir localmente).
- Branch atual: `main`, árvore com os artefatos da feature não versionados. **Não crie branch, não
  faça commit nem push.**
- `FEATURE_DIR`: `specs/014-pagina-equipe/`
  - `spec.md` (requisitos FR-001…FR-015, FR-002a, SC-001…SC-006, histórias US1–US4, clarificações)
  - `plan.md` (estrutura de arquivos, Constitution Check)
  - `tasks.md` (T001–T044, ordem e dependências)
  - `research.md` (R1–R12: mapeamento de status, rótulos das 16 permissões, validação do convite,
    expiração, UX da lista)
  - `data-model.md` (TeamMember, Invitation, rótulos, slice `team`)
  - `contracts/team-gateway.md` (porta, thunks, fake) e `contracts/ui-routes.md` (rota, textos,
    estados, diálogos, mensagens de erro)
  - `quickstart.md` (gates e roteiro manual)
  - `decisoes-autonomas.md` (D1–D3; acrescente as suas)

## Comandos speckit

Leia cada arquivo **inteiro** e siga-o à risca (são instruções, não precisam existir como skill
para você):

- implement: `/home/will/projetos/fdc/fdc_admin/.claude/skills/speckit-implement/SKILL.md`
- converge: `/home/will/projetos/fdc/fdc_admin/.claude/skills/speckit-converge/SKILL.md`

Execute os scripts de `.specify/scripts/bash/` que eles mandarem. Não existe
`.specify/extensions.yml` (nenhum hook). Quando um comando mandar perguntar algo ao usuário ou
pedir confirmação, aplique a regra de Autonomia abaixo.

## Fluxo obrigatório

  1. Rode o `implement`: execute as tarefas de `tasks.md` em ordem e marque-as `[X]` ao concluir.
  2. Rode os testes e gates do projeto e corrija o que falhar.
  3. Rode o `converge`.
  4. Se o converge anexou tarefas ou algum gate falhou, volte ao passo 1 (implement sobre as tarefas pendentes). Registre uma linha por rodada no relatório: `Converge rodada N: X tarefas anexadas`.
  5. Termine quando o converge reportar **Converged** e todos os gates passarem na mesma rodada, ou ao atingir o limite do passo 6.
  6. No máximo 4 rodadas de converge. Se o converge anexar tarefas equivalentes às da rodada anterior por 2 rodadas seguidas, ou se o limite for atingido, escolha uma resolução definitiva, registre-a e encerre com o relatório indicando o que ficou pendente.

## Autonomia

Não pergunte nada ao usuário nem pare para pedir decisão. Decida pela opção mais conservadora e
coerente com a documentação, a constituição, os ADRs, o spec e as decisões existentes, e registre
cada decisão em `specs/014-pagina-equipe/decisoes-autonomas.md` (fase, contexto, opções, escolha,
justificativa). Só encerre sem convergir diante de um bloqueio externo impossível de contornar
(serviço indisponível, credencial ausente, ferramenta que não pode ser instalada). Nesse caso, faça
tudo o que for possível e descreva o bloqueio no relatório.

## Regras do projeto que não podem ser violadas

Fontes: `frontend/AGENTS.md` (e `frontend/CLAUDE.md`), `.specify/memory/constitution.md` v1.3.0,
`docs/decisions/ADR-003-autorizacao-equipe-auditoria.md`, `ADR-013` (Redux), `ADR-014` (sessão),
`ADR-024` (Tailwind), `ADR-027` (simplificação; sem `production_manager`).

- **TDD (Princípio VI, não negociável)**: para cada tarefa, escreva o teste, rode e confirme que
  falha, implemente o mínimo, rode de novo, refatore com verde. Testes perto dos módulos (Vitest +
  Testing Library), localizando elementos por papel/rótulo, nunca por classe CSS.
- **Clean Architecture/DDD/SOLID (Princípio VIII)**: `team/domain` sem React/Next/Redux/HTTP;
  porta em `team/application/ports.ts` que nunca lança; HTTP só em `team/infrastructure`; thunks
  fora dos reducers; estado de formulário local nos componentes; sem abstrações especulativas.
- **Redux**: slice `team` com `createSlice`, registrado em `combineSlices` em
  `frontend/src/store/store.ts`; zera em `tenantContextReset` e `sessionEnded`
  (`frontend/src/identity/state/events.ts`); só hooks tipados de `frontend/src/store/hooks.ts`; nada
  persistido. Consulte `frontend/node_modules/@reduxjs/toolkit/skills/` antes de criar o slice.
- **Next.js**: esta versão tem mudanças incompatíveis; leia o guia correspondente em
  `frontend/node_modules/next/dist/docs/` antes de criar a rota `frontend/src/app/(painel)/equipe/page.tsx`.
- **Contratos (Princípio II)**: use `frontend/src/api/generated/identity.ts` (já contém as rotas de
  equipe e `AssignableRole`); não edite tipos gerados; não altere `docs/openapi-*.yaml`. Status não
  documentado por operação → `unexpected` (inclusive `429`, decisão D1); `503` → `unavailable` via
  `COMMON_ERRORS`.
- **Backend como autoridade, isolamento de tenant e dados (Princípios I, III, IV)**: permissões só
  orientam a UI; use `settle` (descarte por `tenantContextVersion` e `handleForbidden` em `403`);
  nenhuma mutação repetida automaticamente; nada de logs com e-mails/tokens; e-mails só com
  `team.read`.
- **Estilos**: Tailwind v4 com tokens (`bg-brand`, `text-ink-soft`, `border-line`…), módulos
  `frontend/src/shared/ui/styles.ts` (`buttonClass({ variant: 'danger' })` existe) e
  `frontend/src/identity/ui/styles.ts`; sem CSS por componente nem cores arbitrárias; classes
  ordenadas pelo Prettier.
- **UX mínima**: carregamento, erro, lista vazia e sem permissão; tela pequena sem rolagem
  horizontal.
- **Escopo**: só o que está em `spec.md`/`tasks.md`. Fora: convites pendentes, aceite de convite,
  transferência de propriedade, histórico de auditoria, mudanças no backend.

Padrões a reaproveitar (leia antes de codificar):

- Tela e diálogos: `frontend/src/catalog/ui/CategoriesScreen.tsx`, `CategoryFormDialog.tsx`,
  `DeleteCategoryDialog.tsx`, `categoryMessages.ts`, `frontend/src/shared/ui/Dialog.tsx`,
  `frontend/src/identity/ui/Notices.tsx` (`AccessDenied`).
- Thunks: `frontend/src/catalog/application/catalogThunk.ts` (`catalogThunkCreator`, `settle`,
  `DISCARDED`) e `frontend/src/materials/application/materialsThunk.ts`.
- Gateway HTTP: `frontend/src/catalog/infrastructure/httpCategoryGateway.ts`, `catalogHttp.ts`,
  `frontend/src/api/client.ts` (`createAuthorizedClient`).
- Slice: `frontend/src/catalog/state/categoriesSlice.ts`, `categorySelectors.ts`.
- Testes: `frontend/src/catalog/ui/testing/renderCategories.tsx`, `twoStores.tsx`,
  `frontend/src/catalog/application/testing/fakeCategoryGateway.ts`,
  `frontend/src/identity/application/testing/fakeIdentityGateway.ts`,
  `frontend/src/catalog/ui/CategoriesScreen.*.test.tsx`, `frontend/src/store/store.test.tsx`.
- Identidade: `roleLabel`/`hasPermission` em `frontend/src/identity/domain/identity.ts`; selectors em
  `frontend/src/identity/state/selectors.ts` (`selectActiveMembership`, `selectIdentity`,
  `selectIsSwitchingTenant`, `selectTenantContextVersion`); áreas em
  `frontend/src/identity/domain/navigation.ts`.

## Decisões do clarify (2026-12-27)

- Troca de papel **por diálogo** com botão de confirmar; mudar o seletor nunca envia sozinho.
- A linha do usuário logado mostra **"(você)"**.
- Cada membro pode ser **expandido para mostrar as permissões** com nomes em português (fallback: a
  chave técnica), na ordem do servidor.
- O aceite **inclui validação manual com o backend local** (além dos testes automatizados).

Restrições vindas do plan/analyze (ver `decisoes-autonomas.md`): `429` sem mensagem própria (D1);
módulo `frontend/src/team/` (D2); troca com `not_found` fecha o diálogo e recarrega; remoção fecha e
recarrega só em sucesso ou `403`, demais falhas mantêm o diálogo (D3).

## Validação obrigatória

A partir de `frontend/` (workflow `.github/workflows/frontend.yml`):

```bash
npm ci
npm run lint
npm run format:check
npm test
npm run api:generate
git ls-files --error-unmatch src/api/generated/identity.ts src/api/generated/catalog.ts src/api/generated/inventory.ts src/api/generated/materials.ts
git diff --exit-code -- src/api/generated
npm run build
```

Observações do ambiente: se o RTK criar `frontend/.vitest/` ao filtrar o vitest, apague-o antes do
`format:check`; `npm ci` com `next dev` no ar quebra o dev server (pare, apague `frontend/.next/dev`
e suba de novo).

**Validação manual (T044, aceite)** — roteiro em `specs/014-pagina-equipe/quickstart.md`:

- Arquivos de apoio fora do repositório em `/home/will/.local/share/fdc-validacao/`:
  `contas.json` (contas P = proprietário da Loja Alfa e `catalog_manager` da Loja Beta; Q =
  `auditor`; R = `catalog_manager`), `backend.env`. **Nunca copie credenciais para o repositório,
  para arquivos da feature ou para o relatório.**
- Subir: `docker compose start` em `/home/will/projetos/fdc/fdc_backend`; carregar o env
  (`set -a; . /home/will/.local/share/fdc-validacao/backend.env; set +a`), rodar `sqlx migrate run`
  e `cargo run` (porta 3000, em segundo plano); `npm run dev` em `frontend/` (porta 5173);
  MailCatcher em `http://127.0.0.1:1080`. Base `fdc_admin_stage15` (dedicada; nunca rode bootstrap).
- Se as senhas não funcionarem: redefina pelo fluxo de recuperação
  (`POST /api/v1/auth/password-reset` → token no MailCatcher → `/confirm` com senha aleatória) e
  grave no `contas.json`.
- Conduza o roteiro pelo navegador (Playwright via `npx`, se disponível, com scripts no seu
  diretório temporário, fora do repositório) e/ou pela API para os passos sem UI (aceite do
  convite). Use um e-mail de convite novo e descartável; deixe a base num estado coerente (remova o
  membro de teste no fim, como o roteiro já prevê).
- Pare só os processos que você iniciou.
- Registre o resultado na etapa nova em `docs/frontend_admin_plano.md` (data, perfis usados sem
  credenciais, problemas encontrados).

## Limites

- Não sair do escopo de `spec.md`/`tasks.md`.
- Não fazer commit, push nem criar branch.
- Não remover, pular ou enfraquecer testes ou gates para ficar verde.
- Não alterar a constituição, os contratos OpenAPI nem os tipos gerados.
- Não alterar o backend.

## Formato do relatório final

1. Número de rodadas de implement/converge (com as linhas `Converge rodada N: X tarefas anexadas`).
2. Tarefas concluídas (IDs).
3. Tarefas pendentes e o motivo.
4. Arquivos alterados/criados (caminhos).
5. Migrations (esperado: nenhuma).
6. Cada comando de validação executado na última rodada, com o resultado real (passou/falhou,
   número de testes).
7. Resultado da validação manual, passo a passo (1–9 do quickstart).
8. Decisões registradas em `decisoes-autonomas.md` (as novas).
9. Bloqueios externos.
