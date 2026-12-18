# Handover — implementação da etapa 7 (Estoque) do Admin

Você é o agente de implementação desta feature. Você não vê a conversa que a planejou: tudo o que
precisa está aqui e nos arquivos citados. Você é dono de toda a implementação: roda o implement,
valida, roda o converge e repete até convergir.

## Objetivo

Implementar a etapa 7 do plano do Admin: na página do produto, a coluna "Estoque" com o saldo de
cada variante e o link "Estoque"; a página de estoque da variante
(`/produtos/[produtoId]/variantes/[varianteId]/estoque`) com saldo, histórico paginado de
movimentos (inclusive `production_output` e `production_output_reversal`) e o diálogo "Registrar
movimento" (entrada, saída ou ajuste com motivo, observação e custo unitário opcional). Cada
intenção de movimento usa uma chave de idempotência gerada uma vez e reutilizada na nova
tentativa com os mesmos dados; saldo e histórico são atualizados após a confirmação do servidor.
Resultado esperado: todas as tarefas de `tasks.md` marcadas `[X]`, gates da CI verdes e
"Evidências da etapa 7" registradas no plano do Admin (sem marcar a etapa 7 como concluída).

## Localização

- Raiz do repositório: `/home/will/projetos/fdc/fdc_admin`
- Branch atual: `feat/estoque-variantes` (já criada; não crie outra)
- `FEATURE_DIR`: `/home/will/projetos/fdc/fdc_admin/specs/005-estoque-variantes`
  - `spec.md`, `plan.md`, `tasks.md`, `research.md`, `data-model.md`, `quickstart.md`
  - `contracts/stock-gateway.md`, `contracts/ui-stock.md`
  - `decisoes-autonomas.md` (D1–D5 já registradas; acrescente as suas a partir de D6)
- `.specify/feature.json` aponta para `specs/005-estoque-variantes`.
- Frontend em `frontend/`; contratos OpenAPI em `docs/`; backend irmão em `../fdc_backend`
  (somente leitura, para consulta).

## Comandos speckit

Leia cada arquivo inteiro e siga-o à risca (onde ele mandar perguntar ao usuário, aplique a regra
de Autonomia abaixo):

- implement: `/home/will/projetos/fdc/fdc_admin/.claude/skills/speckit-implement/SKILL.md`
- converge: `/home/will/projetos/fdc/fdc_admin/.claude/skills/speckit-converge/SKILL.md`

Scripts auxiliares em `.specify/scripts/bash/` (por exemplo
`check-prerequisites.sh --json --require-tasks --include-tasks`). Não há `.specify/extensions.yml`
(sem hooks).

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
cada decisão em `decisoes-autonomas.md` (fase, contexto, opções, escolha, justificativa). Só
encerre sem convergir diante de um bloqueio externo impossível de contornar (serviço indisponível,
credencial ausente, ferramenta que não pode ser instalada). Nesse caso, faça tudo o que for
possível e descreva o bloqueio no relatório.

## Regras do projeto que não podem ser violadas

Fontes: `frontend/AGENTS.md` (e `frontend/CLAUDE.md`), `.specify/memory/constitution.md` (v1.3.0),
`docs/frontend_admin_plano.md` ("Regras importantes"), ADR-003, ADR-006, ADR-013, ADR-018 e
ADR-024 em `docs/decisions/`.

- **Next.js desta versão tem mudanças incompatíveis**: antes de escrever código Next (rota nova),
  leia o guia relevante em `frontend/node_modules/next/dist/docs/` (rotas dinâmicas aninhadas,
  `useParams`, Suspense).
- **TDD (Princípio VI, não negociável)**: para cada tarefa de teste, escreva o teste, rode-o e
  confirme que falha (`npm test -- <arquivo>` em `frontend/`), implemente a menor solução e rode de
  novo. Testes ficam ao lado dos módulos (Vitest + Testing Library); localize elementos por papel,
  rótulo e texto, nunca por classe CSS.
- **Clean Architecture/DDD**: domínio `frontend/src/inventory/` (domain/application/
  infrastructure/state/ui) sem React, Next, Redux ou HTTP no `domain`; acesso à API só pelo
  cliente tipado (`createAuthorizedClient<InventoryPaths>` de `frontend/src/api/client.ts`);
  estado compartilhado em slice próprio (`stock`) registrado em `combineSlices`; componentes usam
  só `useAppDispatch`/`useAppSelector`/`useAppStore`; estado de formulário fica no componente.
  Siga os padrões de `frontend/src/pricing/` (etapa 6), que é o modelo mais próximo.
- **Contratos (Princípio II)**: use só `GET /stock`, `GET`/`POST /movements` do contrato
  `docs/openapi-admin-inventory.yaml` v1.3.0 e o tipo já gerado `frontend/src/api/generated/
  inventory.ts`. Não edite tipos gerados nem contratos; não presuma endpoints (não há `GET`
  individual de variante: use `locateVariant`, research R4) nem códigos de erro refinados (o
  `409` é genérico, D1). Status não documentado → `unexpected`.
- **Tenant (Princípio III)**: o slice `stock` e `variantsSlice.located` são limpos em
  `tenantContextReset` e `sessionEnded`; thunks usam `settle` para descartar respostas de outro
  contexto; a página de estoque volta à lista de produtos após a troca de loja.
- **Credenciais (Princípio IV)**: nada de `console`, nem log de token, corpo, cabeçalho ou chave.
- **Dados (Princípio V)**: `Idempotency-Key` uma vez por intenção, reutilizada só com o mesmo
  pedido normalizado; nunca repetir automaticamente uma mutação; custo unitário só como texto
  decimal (sem `Number`, `parseFloat`, `parseInt`, `toFixed`, `Intl.NumberFormat`); quantidades
  inteiras; `409`/`422`/`503` exibidos sem perder os dados do formulário.
- **Estilos (ADR-024)**: Tailwind v4 com utilitários e tokens existentes; reutilize
  `frontend/src/shared/ui/styles.ts` e `frontend/src/catalog/ui/catalogStyles.ts`; nada de CSS por
  componente; `npm run format` ordena as classes.
- **Escopo (Princípio VII)**: só o que está no spec/`tasks.md`; sem valorização, limiares,
  estoque baixo, materiais, locais, nem novas dependências.

## Decisões do clarify (spec → Clarifications, 2026-12-18)

1. Histórico e registro numa página própria da variante
   (`/produtos/[produtoId]/variantes/[varianteId]/estoque`), aberta pelo link "Estoque" da linha;
   a tabela de variantes mostra o saldo na coluna "Estoque".
2. Custo unitário opcional incluído agora: só com `inventory.costs.read` **e**
   `inventory.stock.adjust`, só em entrada e ajuste positivo, até 6 casas, texto exato.
3. Ajuste informado pela diferença com sinal; o diálogo mostra o saldo previsto só como orientação.
4. `inventory_manager` sem leitura de catálogo: lacuna registrada no plano (ponto 3), sem
   presumir endpoints.

## Restrições do plan e do analyze

- D1: um único texto para `409` (saldo negativo/fora do limite ou chave reutilizada).
- D2: no custo, um único ponto seguido de exatamente três dígitos ("1.234", "0.125") é recusado
  com "Use vírgula para separar as casas decimais.".
- D3: `locateVariant` percorre `GET /products/{id}/variants` com `limit` 100 até achar, página
  incompleta ou deslocamento 10.000.
- D4: fuso `America/Sao_Paulo` numa constante única (`STORE_TIME_ZONE`).
- D5: extrair `frontend/src/shared/domain/decimalInput.ts` e fazer `parsePriceInput` delegar, sem
  alterar `frontend/src/pricing/domain/money.test.ts`.
- A UI obtém a chave nova com `dispatch(issueIdempotencyKey())` (thunk síncrono que devolve
  `extra.newIdempotencyKey()`); `makeStore` usa `crypto.randomUUID()` por padrão e os testes
  injetam um gerador determinístico.
- Citações `data-model.md → Entity.field` nas tarefas são a fonte canônica de restrições.

## Validação obrigatória

A partir de `frontend/` (Node `24.13.1`, conforme `.nvmrc`), os comandos do workflow
`.github/workflows/frontend.yml`:

```bash
npm ci
npm run lint
npm run format:check
npm test
npm run api:generate
git ls-files --error-unmatch src/api/generated/identity.ts src/api/generated/catalog.ts src/api/generated/inventory.ts
git diff --exit-code -- src/api/generated
npm run build
```

E também: `npx prettier --check ../docs/frontend_admin_plano.md ../specs/005-estoque-variantes`
(se os arquivos de spec forem cobertos pela configuração do Prettier) e a verificação de T050
(`grep` por `console`, `Number(`, `parseFloat`, `parseInt`, `toFixed`, `Intl.NumberFormat` em
`frontend/src/inventory/` e `frontend/src/shared/domain/decimalInput.ts`; `Intl.DateTimeFormat`
para datas é permitido).

Roteiro manual (T052, `quickstart.md`): só execute se houver backend local respondendo em
`http://localhost:3000/api/v1/health/ready` **e** credenciais já disponíveis sem pedi-las. Não
crie contas, não rode `bootstrap-owner`, não peça senhas. Sem isso, registre o bloqueio em
`decisoes-autonomas.md` e deixe as linhas do roteiro como pendentes nas evidências.

## Limites

- Não sair do escopo do spec/`tasks.md`.
- Não fazer commit, push nem criar branch.
- Não remover, pular (`.skip`/`.only`) nem enfraquecer testes ou verificações; ajustes em testes
  existentes só para acrescentar as novas expectativas (por exemplo a chave `stock` no store),
  registrados em `decisoes-autonomas.md`.
- Não alterar a constituição, contratos OpenAPI nem tipos gerados.
- Não marcar a etapa 7 como concluída no plano do Admin.

## Formato do relatório final

1. Número de rodadas de implement/converge (uma linha `Converge rodada N: X tarefas anexadas` por
   rodada).
2. Tarefas concluídas (IDs).
3. Tarefas pendentes e o motivo.
4. Arquivos criados/alterados (caminhos).
5. Migrations (esperado: nenhuma).
6. Cada comando de validação executado na última rodada, com o resultado real (inclua a contagem
   de arquivos e testes do `npm test`).
7. Decisões registradas em `decisoes-autonomas.md` (D6 em diante), resumidas.
8. Bloqueios externos.
