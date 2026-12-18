# Handover — implementação da etapa 9 (estoque de materiais)

Você é o agente de implementação desta feature e não tem acesso à conversa que a especificou.
Este documento é autossuficiente. Você é dono de toda a implementação: roda o implement, valida,
roda o converge e repete até convergir.

## Objetivo

Implementar no Admin (Next.js/React/TypeScript/Redux Toolkit em `frontend/`) a página de estoque
de cada material, `/materiais/[materialId]/estoque`, aberta pela ação "Estoque" da página do
material. Ela mostra o saldo na unidade-base, o histórico paginado de movimentos (com motivos de
compra e da produção), a disponibilidade (físico, reservado e disponível, que pode ser negativo) e
as reservas ativas, além do diálogo "Registrar movimento" (entrada, saída ou ajuste, na
unidade-base ou numa conversão habilitada, com quantidade de até seis casas como texto exato,
sete motivos manuais, observação e custo unitário opcional). Cada intenção usa uma
`Idempotency-Key` gerada uma única vez. O resultado esperado são todas as tarefas de `tasks.md`
marcadas `[X]`, todos os gates passando e o converge reportando **Converged**.

## Localização

- Raiz do repositório: `/home/will/projetos/fdc/fdc_admin`
- Branch atual: `feat/estoque-materiais` (criada a partir da `main` com autorização do usuário).
  Permaneça nela.
- `FEATURE_DIR`: `specs/007-estoque-materiais/` (também gravado em `.specify/feature.json`)
- Artefatos:
  - `specs/007-estoque-materiais/spec.md` (inclui a seção Clarifications)
  - `specs/007-estoque-materiais/plan.md`
  - `specs/007-estoque-materiais/tasks.md` (57 tarefas, T001–T057)
  - `specs/007-estoque-materiais/research.md` (decisões R1–R10)
  - `specs/007-estoque-materiais/data-model.md`
  - `specs/007-estoque-materiais/contracts/material-stock-gateway.md`
  - `specs/007-estoque-materiais/contracts/ui-material-stock.md`
  - `specs/007-estoque-materiais/quickstart.md`
  - `specs/007-estoque-materiais/decisoes-autonomas.md` (D1, D2; acrescente as suas como D3 em diante)
- Contratos da API: `docs/openapi-admin-materials.yaml` (saldo e movimentos) e
  `docs/openapi-admin-inventory.yaml` (disponibilidade). Os tipos gerados
  `frontend/src/api/generated/materials.ts` e `inventory.ts` já existem e não podem mudar.

## Comandos speckit

Leia cada arquivo **inteiro** e siga suas instruções à risca. Não há `.specify/extensions.yml`
(não há hooks):

- implement: `/home/will/projetos/fdc/fdc_admin/.claude/skills/speckit-implement/SKILL.md`
- converge: `/home/will/projetos/fdc/fdc_admin/.claude/skills/speckit-converge/SKILL.md`

Os scripts que eles mandam executar ficam em `.specify/scripts/bash/`. Onde o comando mandar
perguntar algo ao usuário ou pedir confirmação, aplique a regra de Autonomia abaixo. Se o
implement perguntar sobre checklists incompletos, `checklists/requirements.md` está completo.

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
cada decisão em `specs/007-estoque-materiais/decisoes-autonomas.md` (fase, contexto, opções,
escolha, justificativa), numerando a partir de D3. Só encerre sem convergir diante de um bloqueio
externo impossível de contornar (serviço indisponível, credencial ausente, ferramenta que não pode
ser instalada). Nesse caso, faça tudo o que for possível e descreva o bloqueio no relatório.

## Regras do projeto que não podem ser violadas

Fontes: `.specify/memory/constitution.md` (v1.3.0, Princípios I a VIII), `frontend/AGENTS.md`
(leia inteiro antes de codar, inclusive o aviso sobre a versão do Next e a consulta a
`frontend/node_modules/next/dist/docs/` e a `frontend/node_modules/@reduxjs/toolkit/skills/`),
`docs/frontend_admin_plano.md` ("Regras importantes"), ADR-003, ADR-007, ADR-013, ADR-018,
ADR-023 e ADR-024 em `docs/decisions/`.

- **TDD (não negociável)**: para cada tarefa de implementação, o teste correspondente é escrito
  antes, executado e visto **falhando**; depois vem a menor solução, o teste verde e a
  refatoração. Testes ficam ao lado dos módulos (`*.test.ts(x)`, Vitest + Testing Library),
  localizando elementos por papel, rótulo ou texto e nunca por classe CSS.
- **Clean Architecture/DDD**: `materialStock/domain` não importa React, Next, Redux nem HTTP; a
  API fica isolada no gateway (cliente tipado `openapi-fetch`); slices e selectors são funções
  puras; o estado de formulário fica no componente. Slice novo `materialStock`, registrado em
  `combineSlices`; use só `useAppDispatch`/`useAppSelector`/`useAppStore`.
- **Dinheiro e quantidades**: só texto decimal exato. Em `frontend/src/materialStock` é proibido
  `Number(`, `parseFloat`, `parseInt`, `toFixed`, `Intl.NumberFormat` e `console` (a aritmética
  exata usa `BigInt` escalado; research R4). Sem arredondamento.
- **Idempotência**: uma chave por intenção; nova tentativa com os mesmos dados reutiliza a chave;
  qualquer mudança gera chave nova; nunca reenviar automaticamente (nem após `401`).
- **Tenant e sessão**: o slice é limpo em `tenantContextReset` e `sessionEnded`; respostas de
  contexto antigo são descartadas (`settle`/`DISCARDED`); a página volta a `/materiais` após a
  troca de loja (research R7).
- **Backend como autoridade**: permissões só orientam a UI; os totais de disponibilidade vêm do
  servidor; o saldo após o registro vem de `balance_after`.
- **Contratos**: não presuma status, códigos ou endpoints fora dos contratos; não edite
  `src/api/generated`.
- **Segurança**: nada de tokens, senhas, cabeçalhos `Authorization` ou dados pessoais em logs,
  fixtures ou código; `actor_user_id` não é exibido.
- **Estilos**: Tailwind v4 com tokens existentes e módulos de estilos existentes; sem CSS novo por
  componente nem cores arbitrárias; 320 px sem rolagem horizontal; classes ordenadas pelo Prettier.
- **Escopo**: só a etapa 9. Fora: limiar de estoque baixo, valorização, reavaliação, ordens de
  produção, coluna de saldo na lista `/materiais`, extração dos hooks de troca de loja existentes.
  Sem dependências novas.

## Decisões do clarify (18/12/2026)

1. O estoque fica numa **página própria**, `/materiais/[materialId]/estoque`, aberta pela ação
   "Estoque" da página do material, que só aparece com `inventory.stock.read`.
2. **Custo unitário** opcional em entrada e ajuste positivo, como na etapa 7: só com
   `inventory.costs.read` e `inventory.stock.adjust`, até seis casas, por unidade escolhida,
   enviado como `unit_cost` em texto exato e omitido se vazio.
3. **Sem coluna de saldo** na lista `/materiais`.
4. Trabalho na branch `feat/estoque-materiais`.

Restrições vindas do analyze: D1 (o `production_manager` é testado com `materials.read` e
`inventory.stock.read`, sem `inventory.stock.adjust`) e D2 (hook local de saída após a troca de
loja, sem extrair os existentes). Toda tarefa de implementação cita os campos do data-model que
implementa; respeite essas restrições.

## Validação obrigatória

A partir de `/home/will/projetos/fdc/fdc_admin/frontend` (Node 24.13.1, já ativo):

```bash
npm ci            # se apagar node_modules for um problema, use `npm ci --dry-run` e registre
npm run lint
npm run format:check
npm test
npm run api:generate
git ls-files --error-unmatch src/api/generated/identity.ts src/api/generated/catalog.ts src/api/generated/inventory.ts src/api/generated/materials.ts
git diff --exit-code -- src/api/generated
npm run build     # deve listar a rota /materiais/[materialId]/estoque
grep -rnE "console|Number\(|parseFloat|parseInt|toFixed|Intl\.NumberFormat" src/materialStock   # deve sair vazio
```

Durante o TDD, use `npx vitest run <arquivo>` para ver cada teste falhar e depois passar. O
roteiro manual de `quickstart.md` (backend local e Playwright) **não** faz parte desta execução:
não o rode nem declare que foi validado. Registre-o como pendente em `docs/frontend_admin_plano.md`
(T057).

## Limites

- Não saia do escopo do spec e de `tasks.md` (tarefas anexadas pelo converge fazem parte do escopo).
- Não faça commit, push nem crie ou troque de branch.
- Não remova, enfraqueça, pule (`.skip`/`.only`) nem desabilite testes ou verificações.
- Não altere a constituição, os contratos OpenAPI nem os tipos gerados.
- Não marque a etapa 9 como concluída no plano do Admin: isso depende do aceite do lojista.
- Preserve as alterações existentes na árvore (os artefatos em `specs/007-estoque-materiais/`).

## Formato do relatório final

1. Número de rodadas de implement/converge, com uma linha `Converge rodada N: X tarefas anexadas`
   por rodada e o veredito final do converge.
2. Tarefas concluídas (IDs) e tarefas pendentes, com o motivo.
3. Arquivos criados e alterados (caminhos).
4. Migrations: nenhuma esperada (é só frontend); confirme.
5. Cada comando de validação executado na última rodada, com o resultado real (contagem de
   arquivos e testes do `npm test`, saídas vazias ou não, rota listada no build).
6. Decisões registradas em `decisoes-autonomas.md` (D3 em diante), com um resumo de cada uma.
7. Bloqueios externos, se houver.
