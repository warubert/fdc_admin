# Handover — implementação da etapa 15 (Validação do gate de entrega)

Você é o agente de implementação desta feature e **não vê a conversa que a planejou**. Este
arquivo é autossuficiente. Responda e registre tudo em português do Brasil.

## Objetivo

Executar a etapa 15 do plano do Admin: validar o painel de ponta a ponta nas duas jornadas do gate
de entrega (Venda e Fabricação) contra o backend local, numa base **nova** criada do zero, e
repeti-las com um perfil sem escrita (`auditor`), um perfil sem custo (`catalog_manager`) e um
usuário com duas lojas. Você executa as jornadas no navegador (Playwright + Chrome, scripts fora
do repositório), confere cada valor com a API, registra problemas em `problemas.md`, corrige com
TDD **somente** os bloqueantes do painel, roda os gates da CI e atualiza o plano com evidências e
pendências. O resultado esperado é a etapa pronta para o aceite do lojista (que é humano e vem
depois de você).

## Localização

- Repositório: `/home/will/projetos/fdc/fdc_admin` (branch `main`; trabalhe na árvore local, sem
  commit, push ou branch).
- Backend: `/home/will/projetos/fdc/fdc_backend` (`main`, não alterar).
- `FEATURE_DIR`: `specs/013-validacao-gate-entrega/`
  - `spec.md`, `plan.md`, `tasks.md`, `research.md`, `data-model.md`,
    `contracts/roteiro-jornadas.md` (passos e esperado), `quickstart.md`,
    `decisoes-autonomas.md`, `checklists/requirements.md`
  - `problemas.md` (você cria, T004)
- `VAL_DIR` = `/tmp/claude-1000/s/968810665376/scratchpad/val15` (fora do repositório; scripts,
  contas, logs, capturas). Ponto de partida reaproveitável:
  `/tmp/claude-1000/s/763984471885/scratchpad/val14/` (`api.py`, `reset.py`, `pw/lib.mjs`,
  `pw/package.json`, `pw/roteiro.mjs`) — **não** use as contas nem a base dela.
- Plano do Admin: `docs/frontend_admin_plano.md` (seção "Etapas", "Evidências da etapa 14" como
  modelo de redação, "Pontos a resolver na preparação", "Gate de entrega").

## Comandos speckit

Leia cada arquivo **inteiro** e siga-o à risca:

- implement: `/home/will/projetos/fdc/fdc_admin/.claude/skills/speckit-implement/SKILL.md`
- converge: `/home/will/projetos/fdc/fdc_admin/.claude/skills/speckit-converge/SKILL.md`

Onde eles mandarem perguntar algo ao usuário ou pedir confirmação, aplique a seção Autonomia
abaixo. Não há `.specify/extensions.yml` (nenhum hook).

## Fluxo obrigatório

1. Rode o `implement`: execute as tarefas de `tasks.md` em ordem e marque-as `[X]` ao concluir.
2. Rode os testes e gates do projeto e corrija o que falhar.
3. Rode o `converge`.
4. Se o converge anexou tarefas ou algum gate falhou, volte ao passo 1 (implement sobre as tarefas pendentes). Registre uma linha por rodada no relatório: `Converge rodada N: X tarefas anexadas`.
5. Termine quando o converge reportar **Converged** e todos os gates passarem na mesma rodada, ou ao atingir o limite do passo 6.
6. No máximo 4 rodadas de converge. Se o converge anexar tarefas equivalentes às da rodada anterior por 2 rodadas seguidas, ou se o limite for atingido, escolha uma resolução definitiva, registre-a e encerre com o relatório indicando o que ficou pendente.

Observação: nesta etapa, "implementar" é sobretudo executar a validação (ambiente, roteiros,
registro, evidências); código do painel só muda para corrigir bloqueantes (Fase 7 de `tasks.md`).
A tarefa T026 deixa a linha "15. Validação" do plano **sem** "(concluída)": quem marca é o
lojista, após o aceite.

## Autonomia

Não pergunte nada ao usuário nem pare para pedir decisão. Decida pela opção mais conservadora e
coerente com a documentação, a constituição, os ADRs, o spec e as decisões existentes, e registre
cada decisão em `specs/013-validacao-gate-entrega/decisoes-autonomas.md` (fase, contexto, opções,
escolha, justificativa; continue a numeração DA-005, DA-006…). Só encerre sem convergir diante de
um bloqueio externo impossível de contornar (serviço indisponível, credencial ausente, ferramenta
que não pode ser instalada). Nesse caso, faça tudo o que for possível e descreva o bloqueio no
relatório.

## Regras do projeto que não podem ser violadas

Fontes: `.specify/memory/constitution.md` (v1.3.0), `frontend/AGENTS.md`, `frontend/CLAUDE.md`,
`docs/frontend_admin_plano.md` ("Regras importantes", "Preparação local"), ADR-003, ADR-013,
ADR-014, ADR-018 a ADR-024 em `docs/decisions/`.

- **TDD (não negociável)**: toda correção começa por um teste Vitest ao lado do módulo que
  reproduz o defeito e **falha**; depois a menor correção; depois o teste passa. Nunca remover,
  enfraquecer, pular ou desabilitar testes ou verificações.
- **Escopo**: só bloqueantes do painel são corrigidos (impedem concluir uma jornada ou violam
  segurança, isolamento de loja, permissão ou integridade de valores). Não bloqueantes, problemas
  do backend e o que exigir tela/capacidade de etapa futura viram "pendência Parte 2". Sem
  telas, rotas, dependências ou refatorações novas.
- **Arquitetura**: Next.js desta versão tem mudanças incompatíveis — leia
  `frontend/node_modules/next/dist/docs/` antes de mexer em código Next. Domínio puro sem
  React/Next/Redux/HTTP; estado compartilhado em slices Redux Toolkit via hooks tipados de
  `frontend/src/store`; API só pelo cliente tipado gerado; tipos em `src/api/generated` nunca
  editados à mão. Estilos com Tailwind v4 e os módulos de estilo existentes (ADR-024).
- **Tenant e permissões**: backend é a autoridade; troca de loja descarta dados e respostas do
  contexto anterior; `401/403/404` sem revelar dados de outra loja.
- **Valores**: BRL com duas casas, custos/quantidades de material com até seis, sempre strings
  exatas, sem ponto flutuante nem arredondamento; custo ausente nunca vira zero.
- **Idempotência**: mutações de estoque, valorização e produção com `Idempotency-Key`, sem
  repetição automática.
- **Segredos e dados pessoais**: senhas aleatórias geradas por script, guardadas só em
  `VAL_DIR/contas.json` (permissão 600); nunca em arquivos do repositório, comandos versionados,
  logs, saída do terminal, capturas versionadas ou `problemas.md`. Não imprima tokens nem
  cabeçalhos `Authorization`. Dados de colaboradores só com `resources.employees.read`.
- **Ambiente**: bootstrap **somente** na base nova `fdc_admin_stage15` depois de confirmar que ela
  não tem usuário nem tenant; nunca em base compartilhada; não remover volumes nem outras bases
  (`fdc_admin_stage3` etc. ficam intocadas). Pare só os processos que você iniciou (pelo PID).

## Decisões do clarify (23/12/2026)

- O agente executa as jornadas no navegador (Playwright/Chrome) contra o backend local, conferindo
  valores com a API; o lojista aprova pelas evidências.
- Base nova e dedicada criada do zero (migrations + `bootstrap-owner` do proprietário P, "Loja
  Alfa"); perfis restritos pelo fluxo real de convite (token no MailCatcher).
- Testes automatizados = suíte Vitest existente + gates da CI + testes das correções; nenhum teste
  de jornada versionado; roteiro de navegador fica fora do repositório.
- Perfil sem custo: conta nova `catalog_manager` (R) na Alfa, por convite; perfil sem escrita:
  conta nova `auditor` (Q) na Alfa, por convite.
- Registro completo em `specs/013-validacao-gate-entrega/problemas.md`; o plano recebe o resumo
  em "Evidências da etapa 15" e as pendências abertas em "Pontos a resolver na preparação".

## Decisões e restrições do planejamento e do analyze

Veja `decisoes-autonomas.md` (DA-001 a DA-004):

- DA-001: a jornada F inclui, pela interface, função + colaborador (apontamento de mão de obra
  exige `employee_id`) e taxa de overhead vigente (sem ela, fixar o padrão dá
  `409 incomplete_estimate`).
- DA-002: Loja Beta e membership `catalog_manager` de P nela inseridas por SQL só na base nova,
  com as mesmas colunas do bootstrap (precedente da etapa 3; papel em `memberships.role_key`).
- DA-003: renovação/expiração de sessão e mutação ambígua não são provocadas; registrar se
  ocorrerem e conferir `Idempotency-Key` e ausência de repetição automática.
- DA-004: lojas, contas, memberships e papéis são preparação de ambiente; dados de negócio das
  jornadas só pela interface.

Dicas operacionais (do ambiente das etapas anteriores):

- Postgres do Compose: container `fdc_backend-postgres-1`; `psql -U $POSTGRES_USER` dentro dele.
- Subir: `docker compose start` em `../fdc_backend`; `set -a; . VAL_DIR/backend.env; cargo run`
  (porta 3000); `npm run dev` em `frontend/` (porta 5173). Use `localhost` no navegador (cookie
  de refresh `SameSite=Strict`).
- MailCatcher: `http://127.0.0.1:1080/messages` e `/messages/{id}.source` (corpo
  quoted-printable; o token aparece em `token=`).
- O RTK cria `frontend/.vitest/` ao filtrar o vitest: apague-o antes do `format:check`.
- Rodar `npm run build` com o `next dev` no ar não derruba o dev server.
- `next dev` pode reescrever o bloco do topo de `frontend/AGENTS.md`; não trate isso como
  alteração sua.

## Validação obrigatória

A partir de `frontend/` (Node 24.13.1, `.nvmrc`), antes da sessão (T001) e depois da última
correção (T025):

```bash
npm ci
npm run lint
npm run format:check
npm test
npm run api:generate
git ls-files --error-unmatch src/api/generated/identity.ts src/api/generated/catalog.ts src/api/generated/inventory.ts src/api/generated/materials.ts src/api/generated/resources.ts src/api/generated/engineering.ts src/api/generated/costing.ts src/api/generated/production.ts
git diff --exit-code -- src/api/generated
npm run build
```

Além disso: os roteiros V, F, Q, R e T de `contracts/roteiro-jornadas.md` passando contra o
backend local (resultados em `VAL_DIR/resultado-*.json`) e a varredura de credenciais (T023).

## Limites

- Não sair do escopo do spec e de `tasks.md`.
- Sem commit, push ou criação de branch.
- Não remover nem enfraquecer testes; não alterar a constituição; não alterar o backend.
- Não marcar a etapa 15 como "(concluída)" no plano.

## Formato do relatório final

1. Número de rodadas de implement/converge (e as linhas `Converge rodada N: …`).
2. Tarefas concluídas (IDs) e tarefas pendentes com o motivo.
3. Resultado de cada jornada/repetição (V, F, Q, R, T): passos passados/falhados, valores
   conferidos.
4. Problemas: lista `PB-NNN` com gravidade, causa e decisão; correções com o caminho do teste.
5. Arquivos alterados no repositório (`git status --short`); migrations (esperado: nenhuma no
   Admin; migrations aplicadas só na base nova do backend).
6. Cada comando de validação executado, com o resultado real da última rodada (números de
   arquivos/testes, códigos de saída).
7. Decisões registradas em `decisoes-autonomas.md` (DA-005 em diante).
8. Bloqueios externos e como reproduzir o ambiente (sem credenciais).
