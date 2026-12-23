---

description: "Tarefas da etapa 15 — validação do gate de entrega"
---

# Tasks: Validação do gate de entrega

**Input**: documentos em `specs/013-validacao-gate-entrega/`

**Prerequisites**: [plan.md](plan.md), [spec.md](spec.md), [research.md](research.md),
[data-model.md](data-model.md), [contracts/roteiro-jornadas.md](contracts/roteiro-jornadas.md),
[quickstart.md](quickstart.md)

**Tests**: obrigatórios (Princípios VI e VIII). Nesta etapa, o "teste" de cada história é o passo
do roteiro executado no navegador contra o backend local, com resultado esperado definido antes
da execução em `contracts/roteiro-jornadas.md`; toda correção de código começa por um teste
Vitest que falha (Fase 7).

**Organization**: por história de usuário. `VAL_DIR` =
`/tmp/claude-1000/s/968810665376/scratchpad/val15` (fora do repositório; nunca versionar nada dele).

## Format: `[ID] [P?] [Story] Description`

- **[P]**: pode rodar em paralelo (arquivos diferentes, sem dependência)
- **[Story]**: US1 Venda, US2 Fabricação, US3 permissões e troca de loja, US4 gates, registro e aceite

---

## Phase 1: Setup (linha de base e ferramentas)

**Purpose**: confirmar que o repositório está verde antes da sessão e preparar as ferramentas fora
do repositório.

- [X] T001 Executar, a partir de `frontend/`, os gates da CI como linha de base (`npm ci`, `npm run lint`, `npm run format:check`, `npm test`, `npm run api:generate`, `git ls-files --error-unmatch` dos oito arquivos de `src/api/generated`, `git diff --exit-code -- src/api/generated`, `npm run build`), apagando `frontend/.vitest/` antes do `format:check` se existir; registrar os resultados reais em `VAL_DIR/gates-base.log` (research R8)
- [X] T002 [P] Criar `VAL_DIR` e instalar `playwright-core` em `VAL_DIR/pw/` (copiar `package.json` e `lib.mjs` de `/tmp/claude-1000/s/763984471885/scratchpad/val14/pw/` como ponto de partida), ajustando `lib.mjs` para ler `VAL_DIR/contas.json`, coletar requisições a `:3000/` e o console, e selecionar a loja pelo nome (research R1)
- [X] T003 [P] Criar `VAL_DIR/api.py` (login, seleção de loja e chamadas com `Origin: http://localhost:5173`, sem imprimir tokens) a partir de `.../val14/api.py`, para conferência de valores (research R4)
- [X] T004 Criar `specs/013-validacao-gate-entrega/problemas.md` com o cabeçalho e a tabela de campos de [data-model.md](data-model.md) — `Problema.id`, `Problema.passo`, `Problema.perfil`, `Problema.descrição`, `Problema.evidência`, `Problema.gravidade`, `Problema.causa`, `Problema.decisão`, `Problema.teste`, `Problema.reexecução` — e a regra de bloqueante de FR-010

---

## Phase 2: Foundational (ambiente dedicado e contas)

**Purpose**: base nova, backend e painel no ar, perfis P, Q e R e a segunda loja.

**⚠️ CRITICAL**: nenhuma jornada começa antes desta fase.

- [X] T005 Em `../fdc_backend`, `docker compose start` (sem remover volumes); conferir Postgres e MailCatcher (`127.0.0.1:1080`); registrar o commit da `main` usado (research R10) em `VAL_DIR/ambiente.md`
- [X] T006 Criar a base nova `fdc_admin_stage15` no Postgres do Compose e `VAL_DIR/backend.env` a partir do `.env.example` do backend, com `DATABASE_URL` para a base nova, `JWT_SECRET` e `RATE_LIMIT_SECRET` aleatórios e `CORS_ALLOWED_ORIGINS=http://localhost:5173` (quickstart §2; FR-008)
- [X] T007 Aplicar `sqlx migrate run` na base nova, confirmar por SQL que não há usuário nem tenant e executar `cargo run -- bootstrap-owner` com as quatro `FDC_BOOTSTRAP_*` (Loja Alfa; e-mail e senha aleatória de P gerados por script, sem histórico do shell nem saída); gravar `VAL_DIR/contas.json` com permissão 600 ([data-model.md](data-model.md): `Perfil de validação.chave`, `Perfil de validação.papel / loja`, `Perfil de validação.origem` e `Perfil de validação.credencial` — só em `VAL_DIR`, nunca no repositório; FR-008, FR-015)
- [X] T008 Subir o backend (`set -a; . VAL_DIR/backend.env; cargo run`, porta 3000, log em `VAL_DIR/backend.log`) e o painel (`npm run dev` em `frontend/`, porta 5173, log em `VAL_DIR/next.log`); verificar `/api/v1/health/ready` e o preflight CORS para `http://localhost:5173`
- [X] T009 Com P, convidar Q (`auditor`) e R (`catalog_manager`) na Loja Alfa por `POST /api/v1/identity/invitations` e aceitar pelos tokens do MailCatcher (`POST /api/v1/identity/invitations/accept` com senha aleatória); acrescentar Q e R a `VAL_DIR/contas.json` (`Perfil de validação.origem` = convite e `Perfil de validação.credencial` em [data-model.md](data-model.md); FR-017; research R2)
- [X] T010 Inserir por SQL, só em `fdc_admin_stage15`, a Loja Beta e a membership `catalog_manager` de P nela, com as mesmas colunas do bootstrap (`role_key` em `memberships`); conferir por `/identity` que P vê as duas lojas (DA-002)
- [X] T011 Smoke test no navegador: P entra e vê o seletor com Alfa e Beta; Q e R entram direto na Alfa; registrar em `VAL_DIR/ambiente.md` (sem credenciais)

**Checkpoint**: ambiente pronto, três contas e duas lojas.

---

## Phase 3: User Story 1 — Jornada de Venda (Priority: P1) 🎯 MVP

**Goal**: executar V1–V8 com P na Loja Alfa, tudo pela interface.

**Independent Test**: passos V1–V8 de `contracts/roteiro-jornadas.md` com os valores conferidos
com a API.

### Teste da história (escrito antes da execução) ⚠️

- [X] T012 [US1] Escrever `VAL_DIR/pw/jornada-venda.mjs` com os passos V1–V8, cada um com asserção do resultado esperado do roteiro e conferência com `VAL_DIR/api.py` (preço `"89.90"` → "R$ 89,90", saldo, histórico); executar antes de qualquer correção e salvar o resultado em `VAL_DIR/resultado-venda.json`, um registro por passo com `Passo.id`, esperado, observado, valores conferidos e `Passo.situação` (`passou`, `falhou`, `bloqueio externo`) conforme [data-model.md](data-model.md) (FR-001, FR-003, FR-004)

### Execução e registro

- [X] T013 [US1] Registrar em `specs/013-validacao-gate-entrega/problemas.md` cada falha ou observação de V1–V8, classificando `Problema.gravidade`, `Problema.causa` e `Problema.decisão` conforme [data-model.md](data-model.md) (FR-009, FR-010)
- [X] T014 [US1] Para cada bloqueante de causa `painel` de V1–V8, aplicar o ciclo da Fase 7 e repetir a jornada a partir do passo afetado até V8 passar; registrar `Problema.teste` e `Problema.reexecução`

**Checkpoint**: V1–V8 passaram com P.

---

## Phase 4: User Story 2 — Jornada de Fabricação (Priority: P1)

**Goal**: executar F1–F14 com P na Loja Alfa sobre a variante `CAM-S15-P`.

**Independent Test**: passos F1–F14 com custo real congelado, variação e entrada de acabado
conferidos com a API.

### Teste da história (escrito antes da execução) ⚠️

- [X] T015 [US2] Escrever `VAL_DIR/pw/jornada-fabricacao.mjs` com F1–F14 (incluindo F4 função e colaborador e F5 overhead, DA-001), cada passo com asserção do esperado e conferência com a API: saldo e valor do material com seis casas, taxa do centro, estimativa completa sem pendências, padrão fixado e margem no resumo, disponibilidade e reserva, apontamentos, entregas, custo real congelado, variação por componente e saldo da variante acrescido da quantidade entregue; mutações conferidas com `Idempotency-Key` nas requisições coletadas; salvar em `VAL_DIR/resultado-fabricacao.json` com `Passo.id` e `Passo.situação` por passo ([data-model.md](data-model.md)); registrar também se houve renovação de sessão durante a jornada (FR-002, FR-003, FR-004)

### Execução e registro

- [X] T016 [US2] Registrar em `problemas.md` cada falha ou observação de F1–F14 com os campos de `Problema` ([data-model.md](data-model.md)); custo ausente exibido como zero ou valor divergente da API é bloqueante (FR-010)
- [X] T017 [US2] Para cada bloqueante de causa `painel` de F1–F14, aplicar o ciclo da Fase 7 e repetir a jornada a partir do passo afetado até F14 passar (se o passo afetado já consumiu a ordem, criar nova ordem pela interface); registrar `Problema.teste` e `Problema.reexecução`

**Checkpoint**: V e F concluídas com P (SC-001, SC-002).

---

## Phase 5: User Story 3 — Permissões e troca de loja (Priority: P2)

**Goal**: repetições Q (sem escrita), R (sem custo) e T (duas lojas).

**Independent Test**: passos Q1–Q5, R1–R3 e T1–T4 do roteiro.

### Testes da história (escritos antes da execução) ⚠️

- [X] T018 [P] [US3] Escrever e executar `VAL_DIR/pw/repeticao-q.mjs` (Q1–Q5): para cada tela das jornadas, asserção de dados visíveis e de ausência de botões/links de escrita por papel e nome acessível; nenhum `POST`/`PUT`/`PATCH`/`DELETE` de negócio nas requisições coletadas; nome do colaborador ausente (o `auditor` não tem `resources.employees.read`); com o token de Q via `VAL_DIR/api.py`, uma tentativa de escrita (ex.: criar categoria e registrar movimento de estoque) recusada pela API com `403` e sem efeito; salvar em `VAL_DIR/resultado-q.json` (FR-005)
- [X] T019 [P] [US3] Escrever e executar `VAL_DIR/pw/repeticao-r.mjs` (R1–R3): catálogo e preço conforme o papel; Produção, Custos e Materiais fora da navegação; acesso por URL negado sem dados; zero requisições a `/admin/costing/`, à valorização ou com campos de custo e nenhum texto "R$" de custo, valor de estoque ou margem; salvar em `VAL_DIR/resultado-r.json` (FR-006)
- [X] T020 [US3] Escrever e executar `VAL_DIR/pw/repeticao-t.mjs` (T1–T4) com P: categoria criada na Beta pela interface; troca Alfa → Beta com lista carregada e com resposta da Alfa atrasada por `page.route`; nenhum dado da Alfa na Beta; áreas da Beta conforme `catalog_manager`; volta à Alfa sem a categoria da Beta; salvar em `VAL_DIR/resultado-t.json` (FR-007)

### Execução e registro

- [X] T021 [US3] Registrar em `problemas.md` as observações de Q, R e T com os campos de `Problema`; ação de escrita indevida, custo exibido ou solicitado sem permissão e dado de outra loja são bloqueantes (FR-010)
- [X] T022 [US3] Para cada bloqueante de causa `painel` de Q, R ou T, aplicar o ciclo da Fase 7 e repetir a repetição afetada até passar

**Checkpoint**: SC-003 atendido.

---

## Phase 6: User Story 4 — Gates, registro e aceite (Priority: P2)

**Goal**: registro completo, gates verdes depois da última correção e evidências no plano.

**Independent Test**: `problemas.md` completo; cada bloqueante corrigido com teste; gates com
resultado real depois da última correção; plano atualizado.

- [X] T023 [US4] Varrer `VAL_DIR/*.log`, os resultados `VAL_DIR/resultado-*.json` e o console coletado por senha, e-mail das contas, token e `Authorization`; registrar o resultado e tratar qualquer ocorrência vinda do painel como bloqueante; conferir nas requisições coletadas que toda mutação de estoque, valorização e produção levou `Idempotency-Key` e que nenhuma mutação foi repetida automaticamente (FR-015; research R9; edge cases)
- [X] T024 [US4] Revisar `problemas.md`: todo item com todos os campos de `Problema`; nenhum bloqueante de causa `painel` sem `Problema.teste` e `Problema.reexecução`; bloqueantes de backend e não bloqueantes como `pendência Parte 2` com decisão proposta (FR-009, FR-012, SC-004)
- [X] T025 [US4] Executar os gates da CI depois da última correção (mesmos comandos de T001) e registrar os resultados reais em `VAL_DIR/gates-final.log` (FR-013, SC-005)
- [X] T026 [US4] Atualizar `docs/frontend_admin_plano.md`: seção "### Evidências da etapa 15" (antes de "## Regras importantes") com ambiente (base `fdc_admin_stage15`, commit do backend, contas P/Q/R sem credenciais), passos executados e resultados, valores conferidos, problemas por gravidade e decisão, correções com testes, gates com resultados reais e link para `specs/013-validacao-gate-entrega/problemas.md`; pendências abertas como novos itens em "## Pontos a resolver na preparação"; manter a linha "15. Validação" **sem** "(concluída)" até o aceite do lojista (FR-014, FR-018)

**Checkpoint**: entrega pronta para o aceite do lojista (SC-006).

---

## Phase 7: Correção de bloqueantes do painel (ciclo TDD, condicional)

**Purpose**: aplicado uma vez por problema `PB-NNN` com `Problema.gravidade = bloqueante` e
`Problema.causa = painel`. Se não houver bloqueantes do painel, esta fase não gera alterações de
código e isso é registrado em `problemas.md`. O converge anexa aqui tarefas específicas
(`T0NN [USx] PB-NNN: …`) com os caminhos reais.

- [X] T027 Para cada `PB-NNN` bloqueante do painel: (1) escrever teste Vitest ao lado do módulo afetado em `frontend/src/<domínio>/` que reproduza o defeito; (2) executá-lo e confirmar a falha; (3) aplicar a menor correção na camada responsável (domínio puro, slice/hook ou componente), sem telas, rotas ou dependências novas; (4) executar o teste e a suíte do domínio; (5) `npm run lint` e `npm run format:check`; registrar o caminho do teste em `Problema.teste` (FR-011; research R7)
- [X] T028 Para bloqueante cuja correção exija mudança de backend, de contrato ou capacidade de etapa futura: não corrigir; registrar `Problema.decisão = pendência Parte 2` com decisão proposta e o contorno ou ponto de parada da jornada (Princípios II e VII)

---

> **Execução (23/12/2026)**: nenhum bloqueante; T027 e T028 não se aplicaram (sem código alterado).
> V e F foram executados passo a passo em sessão persistente (DA-007), com os mesmos `resultado-*.json`.

---

## Phase 8: Polish

- [X] T029 Conferir que nenhum arquivo de `VAL_DIR` nem credencial entrou no repositório (`git status --short` e busca pelos e-mails das contas nos arquivos alterados) e que as alterações no repositório se limitam a `specs/013-validacao-gate-entrega/`, `docs/frontend_admin_plano.md` e às correções da Fase 7
- [X] T030 Encerrar os processos iniciados (backend e `next dev`) pelo PID, sem remover a base nem volumes, e registrar no relatório como reproduzir (quickstart)

---

## Dependencies & Execution Order

- **Phase 1** → **Phase 2** → **US1** → **US2** (usa a variante de V5 e o preço de V6) → **US3**
  (usa os dados S15 de V e F) → **US4**.
- **Phase 7** é acionada dentro de US1–US3 sempre que surgir um bloqueante do painel; depois dela
  a jornada afetada é repetida.
- T025 roda depois da última tarefa da Phase 7; T026 depois de T023–T025.

### Parallel Opportunities

- T002 e T003 em paralelo.
- T018 e T019 em paralelo (contas diferentes, só leitura); T020 depois, porque cria dado na Beta e
  troca a loja de P.

## Parallel Example: User Story 3

```bash
Task: "Escrever e executar VAL_DIR/pw/repeticao-q.mjs (Q1–Q5)"
Task: "Escrever e executar VAL_DIR/pw/repeticao-r.mjs (R1–R3)"
```

## Implementation Strategy

1. Linha de base verde (T001) e ambiente novo (Phase 2).
2. MVP: jornada de Venda completa (US1).
3. Jornada de Fabricação (US2) — completa o gate com P.
4. Repetições (US3).
5. Fechamento (US4) e entrega para o aceite.

## Notes

- Nenhum commit, push ou branch.
- Não remover nem enfraquecer testes; não alterar a constituição nem o backend.
- Sem credenciais em arquivos do repositório, logs versionados ou saída.
