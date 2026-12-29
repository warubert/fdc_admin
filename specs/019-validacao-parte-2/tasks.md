---

description: "Tarefas da etapa 24 — validação da Parte 2"
---

# Tasks: Validação da Parte 2 (jornada da venda)

**Input**: documentos em `specs/019-validacao-parte-2/`

**Prerequisites**: [plan.md](plan.md), [spec.md](spec.md), [research.md](research.md), [data-model.md](data-model.md), [roteiro-jornadas.md](contracts/roteiro-jornadas.md), [quickstart.md](quickstart.md)

**Tests**: obrigatórios (Princípios VI e VIII). O teste de cada história é o passo do
[roteiro](contracts/roteiro-jornadas.md), com esperado definido antes da execução. Toda correção de
código começa por um teste Vitest que falha (T027).

**Organization**: por história. `VAL_DIR` e `SEC_DIR` estão em [plan.md](plan.md), fora do
repositório.

## Format: `[ID] [P?] [Story] Description`

US1 jornada da venda (Parte 2), US2 jornada da Parte 1, US3 papéis, US4 troca de loja, US5 problemas
e aceite. A US2 vem antes da US1 porque cria o produto vendido nela.

Em toda tarefa de roteiro: comparar valores conforme research R5, registrar cada passo em
`VAL_DIR/resultado.md` (campos `Passo.esperado`, `Passo.observado`, `Passo.valores` e
`Passo.situação` de [data-model.md](data-model.md)) e abrir um item em `problemas.md` para cada
divergência. Um bloqueante do painel aciona T027 antes de seguir.

---

## Phase 1: Setup

- [X] T001 Criar `VAL_DIR` e `SEC_DIR` (700) e rodar as verificações da CI como linha de base na cópia `VAL_DIR/gates/` (quickstart §1; research R4), gravando o resultado real em `VAL_DIR/gates-base.log`
- [X] T002 [P] Instalar `playwright-core@1.56.1` em `VAL_DIR/pw/` e escrever `VAL_DIR/pw/lib.mjs`: login lendo `SEC_DIR/contas.json`, escolha de loja, coleta de requisições (método, rota, `Idempotency-Key`, status; nunca `Authorization`), erros do console e verificação de rolagem a 360 px
- [X] T003 [P] Escrever `VAL_DIR/pw/api.mjs` (consulta autenticada e comparação de decimais como texto, research R5) e `VAL_DIR/pw/loja.mjs` (compra pela API pública com comprador fictício e `Idempotency-Key`, research R1)
- [X] T004 [P] Criar `specs/019-validacao-parte-2/problemas.md` com os campos e as regras de [data-model.md](data-model.md): `Problema.id`, `Problema.passo`, `Problema.papel`, `Problema.descrição`, `Problema.evidência`, `Problema.gravidade`, `Problema.causa`, `Problema.decisão`, `Problema.teste` e `Problema.reexecução`

---

## Phase 2: Foundational (ambiente novo e contas)

**⚠️ CRITICAL**: nenhuma jornada começa antes desta fase.

- [X] T005 Criar a base `fdc_admin_stage24` e `SEC_DIR/backend.env`, aplicar as migrações, confirmar a base vazia e rodar `bootstrap-owner` para P na Loja Alfa, gravando `SEC_DIR/contas.json` (quickstart §2; `Conta.credencial` em [data-model.md](data-model.md)); registrar o commit do backend em `VAL_DIR/ambiente.md`
- [X] T006 Trocar o backend da porta 3000 pelo da base nova (research R3), com log em `SEC_DIR/backend.log`; conferir que o PID encerrado é o de `target/debug/fdc_backend`, `health/ready` e o CORS de `http://localhost:5173`; não tocar no painel em 5173
- [X] T007 Inserir por SQL, só em `fdc_admin_stage24`, a Loja Beta e a membership `owner` de P (research R2; D1) e conferir em `/identity` que P vê as duas lojas
- [X] T008 Com P, na página "Equipe", convidar A, C, I e K na Alfa e C na Beta com os papéis de [data-model.md](data-model.md); aceitar pela API com os tokens do MailCatcher (C na Beta autenticado com a conta existente); acrescentar as contas a `SEC_DIR/contas.json` e conferir os papéis em `/identity`
- [X] T009 Criar pela API, com P, um cupom ativo de 10% na Alfa (D3)

**Checkpoint**: cinco contas, duas lojas e base sem dado de negócio, exceto o cupom.

---

## Phase 3: User Story 2 — Jornada da Parte 1 (Priority: P1)

**Goal**: cadastrar, só pela interface, o produto que será vendido.

**Independent Test**: V1 a V10 passam numa loja vazia.

- [X] T010 [US2] Escrever `VAL_DIR/pw/v.mjs` com as verificações de V1 a V10 do [roteiro](contracts/roteiro-jornadas.md), parametrizado por conta, loja e sufixo
- [X] T011 [US2] Executar V1 a V6 com P na Alfa (login, áreas vazias, categoria, produto, variantes, preço efetivo, ativação), guardando os indicadores zerados de V2 em `VAL_DIR/indicadores-antes.json`
- [X] T012 [US2] Executar V7 a V10 com P na Alfa (estoque e histórico, material, custos e margem, fotos)

---

## Phase 4: User Story 1 — Jornada da venda (Priority: P1) 🎯 MVP

**Goal**: aceite da etapa: venda completa, sem pagamento.

**Independent Test**: L0 a L17 passam com o produto de V.

- [X] T013 [US1] Escrever `VAL_DIR/pw/l.mjs` com as verificações de L0 a L17 do [roteiro](contracts/roteiro-jornadas.md), parametrizado como em T010
- [X] T014 [US1] Executar L0 a L3 com P na Alfa (loja fechada, abertura, publicação, frete)
- [X] T015 [US1] Executar L4 a L10 (compra, CEP não atendido, aviso, detalhe, confirmação, expedição, baixa do estoque, rastreio)
- [X] T016 [US1] Executar L11 a L16 (reserva, cancelamento, cupom, falta de estoque, pedido aguardando, retirada da vitrine)
- [X] T017 [US1] Executar L17: comparar os indicadores com a API, com `VAL_DIR/indicadores-antes.json` e com a soma em centavos dos pedidos confirmados

**Checkpoint**: jornada completa com o proprietário.

---

## Phase 5: User Story 3 — As jornadas em cada papel (Priority: P2)

**Goal**: cada papel faz só o que pode, sem consultas indevidas.

**Independent Test**: a tabela "Papéis" do roteiro é cumprida para A, C, I e K.

- [X] T018 [US3] Escrever `VAL_DIR/pw/papeis.mjs`: menu esperado, endereço de cada área ausente (falta de permissão, zero consultas à área), botões de escrita ausentes e escrita proibida pela API (`403`, sem efeito)
- [X] T019 [US3] Executar com A (`auditor`): todas as áreas em leitura, inclusive custos, fotos, estoque e sino
- [X] T020 [US3] Executar com C (`catalog_manager`): V3 a V6, custos, V10, L2 e conteúdo da vitrine com dados `S24-C`; o resto negado
- [X] T021 [US3] Executar com I (`inventory_manager`): V7 na variante criada por C, materiais em leitura, "Venda" sem ligação ao pedido; o resto negado
- [X] T022 [US3] Executar com K (`customer_manager`): os dois pedidos próprios da tabela "Papéis" (um "Entregue", um cancelado) e L17; o resto negado

---

## Phase 6: User Story 4 — Segunda loja e troca (Priority: P2)

**Goal**: jornadas completas na Beta e nenhum dado atravessando a troca.

**Independent Test**: B1 a B6 passam.

- [X] T023 [US4] Escrever `VAL_DIR/pw/b.mjs` com B2 a B6, incluindo a retenção de respostas (research R8)
- [X] T024 [US4] Executar B1: V2 a V10, L0 a L12 e L17 com P na Beta, com `v.mjs` e `l.mjs`
- [X] T025 [US4] Executar B2 (dados carregados) e B3 (resposta atrasada) em todas as áreas listadas
- [X] T026 [US4] Executar B4 (descarte), B5 (C muda de papel) e B6 (volta à Alfa)

---

## Phase 7: User Story 5 — Problemas, correções e aceite (Priority: P2)

**Goal**: evidência verificável e nenhum bloqueante do painel aberto.

**Independent Test**: registro completo, correções com teste e CI verde.

- [X] T027 [US5] Condicional, a cada bloqueante do painel, no momento em que aparecer: escrever em `frontend/src/<domínio>/` o teste que falha, confirmar a falha, aplicar a menor correção, rodar o domínio e repetir os passos afetados; se não houver bloqueante, registrar "nenhum" em `problemas.md` e marcar como concluída
- [X] T028 [US5] Executar X1 a X4 sobre os registros das jornadas e, para X4, abrindo cada área a 360 px
- [X] T029 [US5] Classificar cada item de `specs/019-validacao-parte-2/problemas.md` por `Problema.gravidade` e `Problema.causa`, e propor uma `Problema.decisão` para os que não são corrigidos ([data-model.md](data-model.md))
- [X] T030 [US5] Conferir que cada bloqueante do painel tem `Problema.teste` e `Problema.reexecução` preenchidos em `specs/019-validacao-parte-2/problemas.md`
- [X] T031 [US5] Repetir as verificações da CI depois da última correção na cópia refeita `VAL_DIR/gates/` (quickstart §1), gravando `VAL_DIR/gates-final.log`

---

## Phase 8: Polish & Cross-Cutting Concerns

- [X] T032 Devolver o ambiente: encerrar só o backend iniciado em T006, subir o original com `/home/will/.local/share/fdc-validacao/backend.env`, separado da sessão, e conferir `health/ready` e o login de uma conta de `/home/will/.local/share/fdc-validacao/contas.json`
- [X] T033 Atualizar `docs/frontend_admin_plano.md`: "Evidências da etapa 24" (ambiente, resultado por passo, problemas, verificações), pendências em "Pontos a resolver", inclusive a compra pela tela da loja pública (FR-003), e a etapa como "validada, aguardando aceite do lojista"
- [X] T034 Executar X5: varrer `git diff`, arquivos novos em `specs/019-validacao-parte-2/` e registros de `VAL_DIR` por senhas, tokens, `Authorization` e e-mails de `SEC_DIR/contas.json`; conferir com `git status` que só arquivos previstos mudaram

---

## Dependencies & Execution Order

- Phase 1 → Phase 2 → US2 → US1 → US3 → US4 → US5 → Phase 8.
- T011 e T012 dependem de T010; T014 a T017, de T012 e T013.
- US3 usa a loja aberta, o frete e um pedido expedido da US1; T021 usa a variante de T020.
- T024 reaproveita os roteiros de US2 e US1. T025 e T026 dependem de T024.
- T027 pode ocorrer a qualquer momento a partir de T011 e sempre antes de T030 e T031.
- T033 depende de T031 e T032; T034 é a última.

## Parallel Opportunities

T002, T003 e T004 são independentes. Os roteiros T013, T018 e T023 podem ser escritos enquanto outro
executa. As execuções são sequenciais, porque compartilham estoque, pedidos e indicadores.

## Implementation Strategy

O MVP é US2 + US1: a jornada completa com o proprietário. US3 e US4 cobrem as repetições do gate, e a
US5 fecha o aceite. Se uma fase parar por bloqueio externo, registrar e seguir com as independentes.

## Phase 9: Convergence

- [X] T035 Consolidar em `VAL_DIR/pw/l.mjs` as verificações de L13 a L16 e em `VAL_DIR/pw/b.mjs` as de B4 a B6, executadas até aqui por comandos avulsos, per T013 e T023 (partial)
