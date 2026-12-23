# Handover — Implementação da Etapa 12 (Custos e valorização)

Você é o agente de implementação desta feature e é dono de toda a implementação: roda o
`implement`, valida, roda o `converge` e repete até convergir. Você **não vê** a conversa que gerou
estes artefatos; tudo o que precisa está aqui e nos arquivos citados. Responda e escreva em
português do Brasil.

## Objetivo

Implementar no painel administrativo (Next.js em `frontend/`) a Etapa 12 do plano do Admin:
custo estimado da variante com composição e pendências, fixação e histórico do custo padrão,
resumo de custo por produto com faixas e margens, taxa de overhead por vigência (área "Custos"),
valorização de estoque por item (seção nas páginas de estoque) e da loja (`/custos/estoque`),
valorização inicial e reavaliação. Resultado esperado: todas as tarefas de `tasks.md` marcadas
`[X]`, testes e gates verdes, `docs/frontend_admin_plano.md` com as evidências da etapa 12 (sem
marcá-la concluída — o aceite é do lojista).

## Localização

- Raiz do repositório: `/home/will/projetos/fdc/fdc_admin`
- Branch atual: `feat/custos-valorizacao` (criada a partir da `main` `e90dd7d` a pedido do usuário)
- `FEATURE_DIR`: `specs/010-custos-valorizacao/` (registrado em `.specify/feature.json`)
- Artefatos: `specs/010-custos-valorizacao/spec.md`, `plan.md`, `tasks.md`, `research.md`,
  `data-model.md`, `quickstart.md`, `contracts/costing-gateway.md`,
  `contracts/valuation-gateway.md`, `contracts/ui-costs.md`, `decisoes-autonomas.md`,
  `checklists/requirements.md`
- Contratos da API: `docs/openapi-admin-costing.yaml` (v1.1.0), `docs/openapi-admin-inventory.yaml`
  (v1.3.0) — **não altere os contratos**
- Referência de código mais próxima: `frontend/src/engineering/` (etapa 11), `frontend/src/materialStock/`,
  `frontend/src/inventory/`, `frontend/src/resources/`

## Comandos speckit

Leia cada arquivo **inteiro** e siga-o à risca (são instruções; os scripts ficam em
`.specify/scripts/bash/`):

- implement: `/home/will/projetos/fdc/fdc_admin/.claude/skills/speckit-implement/SKILL.md`
- converge: `/home/will/projetos/fdc/fdc_admin/.claude/skills/speckit-converge/SKILL.md`

Não há `.specify/extensions.yml` (nenhum hook a executar). Onde esses comandos mandarem perguntar
algo ao usuário ou pedir confirmação, aplique a regra de autonomia abaixo.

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
cada decisão em `specs/010-custos-valorizacao/decisoes-autonomas.md` (continue a numeração a partir
de D10; formato: fase, contexto, opções, escolha, justificativa). Só encerre sem convergir diante de
um bloqueio externo impossível de contornar (serviço indisponível, credencial ausente, ferramenta
que não pode ser instalada). Nesse caso, faça tudo o que for possível e descreva o bloqueio no
relatório.

## Regras do projeto que não podem ser violadas

Fontes: `frontend/AGENTS.md` (e `frontend/CLAUDE.md`), `.specify/memory/constitution.md` v1.3.0,
`docs/frontend_admin_plano.md` ("Regras importantes"), ADRs `docs/decisions/ADR-013`, `ADR-018`,
`ADR-022`, `ADR-024`.

- **TDD (Princípio VI, inegociável)**: para cada tarefa de teste, escreva o teste, rode
  (`npx vitest run <arquivo>` em `frontend/`) e confirme que **falha**; depois implemente a menor
  solução e rode de novo. Testes ao lado dos módulos; localizar elementos por papel, rótulo e texto,
  nunca por classe CSS.
- **Next.js**: esta versão tem mudanças incompatíveis; leia `frontend/node_modules/next/dist/docs/`
  antes de escrever rotas (App Router, `useParams`, `useSearchParams` com `Suspense`).
- **Redux (ADR-013)**: slices por domínio com `createSlice`, registrados em `combineSlices` em
  `frontend/src/store/store.ts`; hooks tipados `useAppDispatch`/`useAppSelector`; store por sessão,
  só em memória; slices com dados da loja reagem a `tenantContextReset` e `sessionEnded`. Consulte
  `frontend/node_modules/@reduxjs/toolkit/skills/` antes de criar slices.
- **Clean Architecture / DDD**: domínio puro (sem React, Next, Redux, HTTP) em `domain/`; portas em
  `application/`; HTTP em `infrastructure/` com o cliente tipado (`openapi-fetch`) e tipos gerados;
  estado em `state/`; apresentação em `ui/`. Domínios novos `frontend/src/costing/` e
  `frontend/src/valuation/` (plan.md › Fronteiras e camadas).
- **Contratos (Princípio II)**: tipos em `frontend/src/api/generated` só por `npm run api:generate`,
  nunca editados à mão; aceitar só códigos `409` documentados por operação (research R6).
- **Dinheiro e decimais (Princípio V)**: só texto decimal; proibido `Number(`, `parseFloat`,
  `parseInt`, `toFixed`, `Intl.NumberFormat` em `frontend/src/costing`, `frontend/src/valuation` e
  `frontend/src/shared/domain/decimalDisplay.ts`. Custos com 6 casas e BRL com 2, **só completando
  zeros**, nunca cortando nem arredondando (research R3). O cliente nunca soma ou recalcula custos.
  Custo ausente = "Indisponível"/"Sem custo", nunca zero.
- **Idempotência**: `Idempotency-Key` gerada uma vez por intenção; nova tentativa reutiliza a mesma
  chave e o mesmo corpo; nenhuma escrita repetida automaticamente, nem após `401` (research R5).
- **Permissões e tenant (Princípios I e III)**: sem a permissão, nada de custo é exibido **nem
  consultado**; troca de loja descarta respostas e dados; `404` sem revelar dados de outra loja.
- **Segurança (Princípio IV)**: nada de `console.` em código de produção; não registrar tokens,
  credenciais nem dados pessoais; autores (ids de usuário) não são exibidos.
- **Estilos (ADR-024)**: Tailwind v4 por utilitários e tokens; reutilize `src/shared/ui/styles.ts`
  e os estilos de domínio; sem CSS por componente; 320 px sem rolagem horizontal (`data-label` nas
  células de tabela).
- **Escopo (Princípio VII)**: nada de custo real, variação, relatórios (etapa 14) ou produção
  (etapa 13); nenhuma dependência nova.

## Decisões do clarify (2026-12-21)

1. Branch `feat/custos-valorizacao` (já criada; não crie outra).
2. Nova área "Custos" no menu, visível com `costing.read` ou com `inventory.costs.read` +
   `inventory.stock.read`, com `/custos` (página inicial), `/custos/estoque` e `/custos/overhead`.
3. A lista da loja mostra totais gerais (todos os itens) e lista **só materiais**; valor por
   variante fica no estoque da variante e no resumo do produto; a lacuna é registrada no plano do
   Admin.
4. Histórico valorizado em **seção separada** abaixo do histórico de movimentos atual (que não muda).
5. Página do produto: coluna "Custo" (link "Custo de {SKU}") **e** seção "Custo do produto".

Decisões autônomas já tomadas (D1–D9 em `decisoes-autonomas.md`), entre elas: dois domínios novos
(D1); exibição 6/2 casas completando zeros (D2); `anyOfPermissionSets` na navegação (D3); "hoje" da
taxa de overhead = `date` de `GET /overhead-rates/effective` (D4); mensagens próprias para `409` de
valorização (D5); duas consultas em `/custos/estoque` (D6); reuso de índices/hooks da engenharia
(D7); DTOs e gateways completos na Fase 2 (D8).

## Validação obrigatória (a partir de `frontend/`, Node 24.13.1 do `.nvmrc`)

```bash
npm ci
npm run lint
npm run format:check
npm test
npm run api:generate
git ls-files --error-unmatch src/api/generated/identity.ts src/api/generated/catalog.ts src/api/generated/inventory.ts src/api/generated/materials.ts src/api/generated/resources.ts src/api/generated/engineering.ts src/api/generated/costing.ts
git diff --exit-code -- src/api/generated
npm run build
```

- `costing.ts` é novo: marque-o com `git add -N src/api/generated/costing.ts` (sem commit) para que
  `git ls-files` o encontre; `git diff --exit-code` então mostra só esse arquivo como novo — isso é
  esperado e deve ser relatado assim (como na etapa 11 com `engineering.ts`). Confira também que
  `api:generate` regenera `costing.ts` byte a byte (SHA-256 antes e depois iguais) e não altera os
  seis tipos anteriores.
- Use `npm run format` para ordenar classes antes do `format:check`.
- Varredura (T085): `grep -rnE "console\.|Number\(|parseFloat|parseInt|toFixed|Intl\.NumberFormat" src/costing src/valuation src/shared/domain/decimalDisplay.ts --include=*.ts --include=*.tsx | grep -v "\.test\."` deve sair vazio.
- `npm run build` deve listar `/custos`, `/custos/estoque`, `/custos/overhead`,
  `/produtos/[produtoId]/variantes/[varianteId]/custo` e `.../custo/padroes/[padraoId]`.
- T089 (roteiro manual do `quickstart.md`) exige backend local em `http://localhost:3000`
  (repositório irmão `../fdc_backend`). Verifique com `curl -s http://localhost:3000/api/v1/health/ready`.
  Se não estiver no ar, **não** suba bancos nem rode bootstrap; registre o bloqueio externo e
  marque T089 como pendente com o motivo.

## Limites

- Não sair do escopo do spec/`tasks.md`.
- Não fazer commit, push nem criar branch (o usuário não autorizou); `git add -N` só para o tipo
  gerado novo.
- Não remover, pular nem enfraquecer testes ou verificações existentes.
- Não alterar a constituição nem os contratos OpenAPI.
- Não descartar alterações existentes; não rodar limpeza destrutiva.

## Formato do relatório final

1. Número de rodadas de implement/converge (com as linhas `Converge rodada N: X tarefas anexadas`).
2. Tarefas concluídas (IDs).
3. Tarefas pendentes e o motivo.
4. Arquivos alterados e criados (agrupados por domínio/camada).
5. Migrations: não se aplica (frontend) — confirme.
6. Cada comando de validação executado, com o resultado real da última rodada (números de arquivos
   e testes do `npm test`, saída do lint, do format:check, do build com as rotas, do `git diff`).
7. Decisões registradas em `decisoes-autonomas.md` (IDs e resumo de uma linha).
8. Bloqueios externos.
