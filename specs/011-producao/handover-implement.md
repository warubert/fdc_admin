# Handover — Implementação da Etapa 13 (Produção)

Você é o agente de implementação desta feature e é dono de toda a implementação: roda o
`implement`, valida, roda o `converge` e repete até convergir. Você **não vê** a conversa que gerou
estes artefatos; tudo o que precisa está aqui e nos arquivos citados. Responda e escreva em
português do Brasil.

## Objetivo

Implementar no painel administrativo (Next.js em `frontend/`) a Etapa 13 do plano do Admin:
ordens de produção (lista geral, lista por variante, criação pela variante, edição, atualização da
ficha, planejamento, disponibilidade de materiais, liberação com reserva, cancelamento), execução
(iniciar, pausar e retomar ordem e operações), apontamentos de consumo, perda, mão de obra, máquina
e refugo com estorno, uso de materiais, entregas de peças boas com estorno, conclusão e
encerramento. Resultado esperado: todas as tarefas de `tasks.md` marcadas `[X]`, testes e gates
verdes, `docs/frontend_admin_plano.md` com as evidências da etapa 13 (sem marcá-la concluída — o
aceite é do lojista).

## Localização

- Raiz do repositório: `/home/will/projetos/fdc/fdc_admin`
- Branch atual: `feat/producao` (criada a partir da `main` `cc35e5d` a pedido do usuário; não crie outra)
- `FEATURE_DIR`: `specs/011-producao/` (registrado em `.specify/feature.json`)
- Artefatos: `specs/011-producao/spec.md`, `plan.md`, `tasks.md`, `research.md`,
  `data-model.md`, `quickstart.md`, `contracts/production-gateway.md`,
  `contracts/ui-production.md`, `decisoes-autonomas.md`, `checklists/requirements.md`
- Contrato da API: `docs/openapi-admin-production.yaml` (v1.2.0) e
  `docs/decisions/ADR-023-producao.md` — **não altere os contratos**
- Referências de código mais próximas: `frontend/src/costing/` e `frontend/src/valuation/`
  (etapa 12), `frontend/src/engineering/` (etapa 11: `useVariantContext`,
  `useLeaveAfterTenantSwitch`, índices de nomes, `twoStores`), `frontend/src/materialStock/`
  (decimais de seis casas, intenção por chave), `frontend/src/inventory/` (`movementDraft` para
  inteiros, `formatOccurredAt`, `STORE_TIME_ZONE`), `frontend/src/resources/` (colaboradores,
  `loadIndexPages`)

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
cada decisão em `specs/011-producao/decisoes-autonomas.md` (continue a numeração a partir de D8;
formato: fase, contexto, opções, escolha, justificativa). Só encerre sem convergir diante de um
bloqueio externo impossível de contornar (serviço indisponível, credencial ausente, ferramenta que
não pode ser instalada). Nesse caso, faça tudo o que for possível e descreva o bloqueio no
relatório.

## Regras do projeto que não podem ser violadas

Fontes: `frontend/AGENTS.md` (e `frontend/CLAUDE.md`), `.specify/memory/constitution.md` v1.3.0,
`docs/frontend_admin_plano.md` ("Regras importantes"), ADRs `docs/decisions/ADR-013`, `ADR-023`,
`ADR-019`, `ADR-024`.

- **TDD (Princípio VI, inegociável)**: para cada tarefa de teste, escreva o teste, rode
  (`npx vitest run <arquivo>` em `frontend/`) e confirme que **falha**; depois implemente a menor
  solução e rode de novo. Testes ao lado dos módulos; localizar elementos por papel, rótulo e texto,
  nunca por classe CSS.
- **Next.js**: esta versão (16) tem mudanças incompatíveis; leia `frontend/node_modules/next/dist/docs/`
  antes de escrever rotas (App Router, `params` assíncrono, `useParams`, `useSearchParams` com
  `Suspense`) e siga as páginas existentes em `frontend/src/app/(painel)/`.
- **Redux (ADR-013)**: slices `productionOrders` e `productionRecords` com `createSlice`,
  registrados em `combineSlices` em `frontend/src/store/store.ts`; hooks tipados; store por sessão,
  só em memória; reset em `tenantContextReset` e `sessionEnded`; `requestId` descarta respostas
  antigas. Consulte `frontend/node_modules/@reduxjs/toolkit/skills/` antes de criar slices.
  Formulários, intenções e o índice de colaboradores ficam em estado local.
- **Clean Architecture / DDD**: domínio puro em `frontend/src/production/domain/`; portas em
  `application/`; HTTP em `infrastructure/` com o cliente tipado (`openapi-fetch`) e os tipos
  gerados; estado em `state/`; apresentação em `ui/` (plan.md › Fronteiras e camadas).
- **Contratos (Princípio II)**: tipos em `frontend/src/api/generated` só por `npm run api:generate`,
  nunca editados à mão; aceitar só os códigos `409` documentados por operação
  (contracts/production-gateway.md); nenhuma rota fora do contrato; `GET /reports/output` fica fora
  (etapa 14).
- **Decimais (Princípio V)**: quantidades de material e horas só como texto decimal exato (até seis
  casas, `parseDecimalInput` com `dotThreeDigits: 'ambiguous'`); exibição com `formatDecimalText`,
  sem arredondar. Proibido `Number(`, `parseFloat`, `parseInt`, `toFixed`, `Intl.NumberFormat` em
  `frontend/src/production` (fora de testes). Peças são inteiras: validar `^\d{1,7}$` e limites e
  converter os dígitos validados com `+digits` (padrão de `inventory/domain/movementDraft.ts`).
- **Idempotência (clarify Q2)**: `Idempotency-Key` só onde o contrato define (criação da ordem,
  apontamentos, entregas, estornos), uma por intenção, reutilizada só com o mesmo pedido numa nova
  tentativa consciente. Transições vão sem chave, com botão desabilitado durante o envio. Nenhuma
  escrita é repetida automaticamente, nem após `401`.
- **Permissões e tenant (Princípios I e III)**: sem `production.read`, nada de produção é exibido
  **nem consultado**; escrita só com `production.manage`; colaboradores só com
  `resources.employees.read`; troca de loja descarta respostas e dados; `404` sem revelar dados de
  outra loja.
- **Segurança (Princípio IV)**: nada de `console.` em código de produção; não registrar tokens,
  credenciais nem dados pessoais; ids de usuário e mensagens da API não são exibidos; ids nunca
  aparecem como rótulo.
- **Estilos (ADR-024)**: Tailwind v4 por utilitários e tokens; reutilize `src/shared/ui/styles.ts`
  e os estilos de domínio (tabela compartilhada com `data-label`, `TABLE_HEADER_NOWRAP_CLASS`); sem
  CSS por componente; 320 px sem rolagem horizontal.
- **Escopo (Princípio VII)**: nada de relatórios, custo real ou variação (etapa 14); nenhuma
  dependência nova; nenhum custo exibido.

## Decisões do clarify (2026-12-23)

1. Branch `feat/producao` (já criada).
2. **Variante**: a ordem é criada pela variante (`/produtos/{p}/variantes/{v}/producao`, com SKU);
   a lista geral `/producao` não mostra SKU; as páginas da ordem recebem `?produto&variante`
   quando abertas pela variante e mostram o SKU só se `variante === order.variant_id`; sem isso,
   "Variante sem identificação". Nunca varrer o catálogo.
3. **Idempotência**: seguir o contrato (acima); o plano do Admin registra essa leitura do aceite.
4. **Escopo**: a etapa 13 inteira numa feature, em fases US1–US6.
5. **Layout**: página da ordem (resumo) + subpáginas `apontamentos`, `materiais`, `entregas`, com
   navegação no topo.

Decisões autônomas já tomadas (D1–D7 em `decisoes-autonomas.md`): rotas `/producao/{id}` com
contexto por parâmetros (D1); horas com até seis casas (D2); "Tentar de novo" consciente após
resultado incerto de transição (D3); índice de colaboradores só em estado local (D4); dois slices
(D5); variante arquivada esconde "Nova ordem" (D6); roteiro com backend local obrigatório para o
aceite (D7).

## Validação obrigatória (a partir de `frontend/`, Node do `.nvmrc`)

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

- `production.ts` é novo: marque-o com `git add -N src/api/generated/production.ts` (sem commit)
  para que `git ls-files` o encontre; `git diff --exit-code` então mostra só esse arquivo como novo
  — isso é esperado e deve ser relatado assim. Confira que `api:generate` regenera `production.ts`
  byte a byte (SHA-256 antes e depois iguais) e não altera os sete tipos anteriores.
- Use `npm run format` para ordenar classes antes do `format:check`. Se existir
  `frontend/.vitest/` criado pelo filtro do RTK, apague-o antes do `format:check`.
- Varredura (T079): `grep -rnE "console\.|Number\(|parseFloat|parseInt|toFixed|Intl\.NumberFormat|reports/output" src/production --include=*.ts --include=*.tsx | grep -v "\.test\."` deve sair vazio.
- `npm run build` deve listar `/producao`, `/producao/[ordemId]`, `/producao/[ordemId]/apontamentos`,
  `/producao/[ordemId]/materiais`, `/producao/[ordemId]/entregas` e
  `/produtos/[produtoId]/variantes/[varianteId]/producao`.
- **T082 (roteiro manual do `quickstart.md`, obrigatório para o aceite)**: o usuário já autorizou
  subir o ambiente local dedicado. Procure as contas em
  `/tmp/claude-1000/s/*/scratchpad/val*/contas.json` (última: `val12`, com `backend.env`,
  `api.py`, `seed.py`, `roteiro.mjs` e `pw/` com `playwright-core`, `channel: 'chrome'`). Suba com
  `docker compose start` em `../fdc_backend`, `set -a; . <val>/backend.env; cargo run` (porta
  3000; confira `curl -s http://localhost:3000/api/v1/health/ready`) e `npm run dev` em
  `frontend/` (porta 5173). Use só a base dedicada `fdc_admin_stage3`; **nunca** rode
  `bootstrap-owner` nem remova volumes. Se as senhas não estiverem disponíveis, redefina-as pelo
  fluxo de recuperação do backend (`POST /api/v1/auth/password-reset` → token no MailCatcher em
  `127.0.0.1:1080` → `POST /api/v1/auth/password-reset/confirm` com senha aleatória), guardando-as
  só no scratchpad com permissão 600. Semeie pela API os dados do quickstart (sufixo QA novo)
  num diretório novo do scratchpad. Nunca escreva senhas, tokens ou e-mails no repositório, nos
  relatórios ou na saída. Se o backend não subir, registre o bloqueio externo e deixe T082 pendente
  com o motivo.

## Limites

- Não sair do escopo do spec/`tasks.md`.
- Não fazer commit, push nem criar branch (o usuário não autorizou); `git add -N` só para o tipo
  gerado novo.
- Não remover, pular nem enfraquecer testes ou verificações existentes.
- Não alterar a constituição nem os contratos OpenAPI.
- Não descartar alterações existentes; não rodar limpeza destrutiva.
- Não marcar a etapa 13 como concluída no plano do Admin (o aceite é do lojista).

## Formato do relatório final

1. Número de rodadas de implement/converge (com as linhas `Converge rodada N: X tarefas anexadas`).
2. Tarefas concluídas (IDs).
3. Tarefas pendentes e o motivo.
4. Arquivos alterados e criados (agrupados por domínio/camada).
5. Migrations: não se aplica (frontend) — confirme.
6. Cada comando de validação executado, com o resultado real da última rodada (números de arquivos
   e testes do `npm test`, saída do lint, do format:check, do build com as rotas, do `git diff`, da
   varredura).
7. Resultado do roteiro manual (passos que passaram/falharam, defeitos encontrados e corrigidos).
8. Decisões registradas em `decisoes-autonomas.md` (IDs e resumo de uma linha).
9. Bloqueios externos.
