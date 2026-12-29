# Handover: implementar a etapa 23 (Indicadores de vendas) com Spec Kit

Você é o agente de implementação desta feature e não vê a conversa que a especificou. Tudo o que
precisa está aqui e nos arquivos citados. Você é dono de toda a implementação: roda o implement,
valida, roda o converge e repete até convergir.

## Objetivo

Implementar a etapa 23 do painel administrativo (Next.js + Redux Toolkit, em `frontend/`): nova área
"Indicadores" (`/indicadores`, após "Pedidos", com `sales.orders.read`) que consulta
`GET /api/v1/admin/sales/metrics` para um período (padrão: últimos 30 dias no fuso da loja; até 366
dias) e mostra resumo (vendas, total, subtotal, descontos, frete, ticket médio), pedidos por estado,
evolução diária (tabela + barras proporcionais ao total) e produtos mais vendidos. Valores só do
backend, sem cálculo; nenhum texto sugere dinheiro recebido; período vazio sem erro. Resultado
esperado: todas as tarefas de `tasks.md` marcadas `[X]`, gates verdes, roteiro manual executado (ou
bloqueio registrado) e evidências no plano do Admin.

## Localização

- Raiz do repositório: `/home/will/projetos/fdc/fdc_admin` (frontend em `frontend/`).
- Branch atual: `main`, sem branch dedicada (nenhuma foi pedida). **Não crie branch, não faça
  commit nem push.**
- `FEATURE_DIR`: `specs/018-indicadores-vendas/` (também em `.specify/feature.json`).
- Artefatos: `specs/018-indicadores-vendas/spec.md`, `plan.md`, `tasks.md`, `research.md`,
  `data-model.md`, `contracts/sales-metrics-gateway.md`, `contracts/ui-routes.md`, `quickstart.md`,
  `decisoes-autonomas.md`, `checklists/requirements.md`.
- Contrato da API: `docs/openapi-admin-orders.yaml` (v1.0.0; descrição "Indicators"; schema
  `SalesMetrics`); tipos já gerados em `frontend/src/api/generated/orders.ts`. Regras:
  `docs/decisions/ADR-035-operacao-de-pedidos-expedicao-e-indicadores.md`, seção "Indicadores".

## Comandos speckit

- implement: `/home/will/projetos/fdc/fdc_admin/.claude/skills/speckit-implement/SKILL.md`
- converge: `/home/will/projetos/fdc/fdc_admin/.claude/skills/speckit-converge/SKILL.md`

Leia cada arquivo **inteiro** e siga-o à risca (incluindo os scripts de `.specify/scripts/bash/`
que ele mandar rodar). Não existe `.specify/extensions.yml`, então não há hooks. Onde o comando
mandar perguntar ou pedir confirmação ao usuário, aplique a regra de Autonomia abaixo.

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
cada decisão em `specs/018-indicadores-vendas/decisoes-autonomas.md` (fase, contexto, opções,
escolha, justificativa), continuando a numeração (D8, D9…). Só encerre sem convergir diante de um
bloqueio externo impossível de contornar (serviço indisponível, credencial ausente, ferramenta que
não pode ser instalada). Nesse caso, faça tudo o que for possível e descreva o bloqueio no
relatório.

## Regras do projeto que não podem ser violadas

Fontes: `.specify/memory/constitution.md` (v1.3.0), `frontend/AGENTS.md`, `README.md`,
`docs/frontend_admin_plano.md`, ADRs em `docs/decisions/` (principalmente ADR-013 estado Redux,
ADR-014 sessão, ADR-024 Tailwind, ADR-035 pedidos e indicadores).

- **TDD (Princípio VI, não negociável)**: para cada tarefa, escreva primeiro o teste, confirme que
  ele falha, implemente a menor solução e rode de novo. Testes ficam ao lado dos módulos (Vitest +
  Testing Library). Nunca remova, enfraqueça ou desabilite testes ou verificações.
- **Next.js desta versão tem mudanças incompatíveis**: leia `frontend/node_modules/next/dist/docs/`
  antes de criar a página (`useSearchParams` com `Suspense`, como `app/(painel)/pedidos/page.tsx`).
- **Redux**: um slice por domínio em `combineSlices` (`frontend/src/store/store.ts`); hooks tipados;
  reducers/selectors puros e testados primeiro; chamada à API em thunk (`gatewayThunks` de
  `shared/application/gatewayThunk.ts`, que usa `settle`); o slice zera em
  `tenantContextReset`/`sessionEnded`; período e quantidade ficam no endereço, não no store;
  consulte `frontend/node_modules/@reduxjs/toolkit/skills/`.
- **Clean Architecture/DDD**: `salesMetrics/domain/` sem React, Next, Redux ou HTTP;
  `application/` (porta, thunk, fake), `infrastructure/` (gateway sobre `createAuthorizedClient` e os
  tipos gerados, `attempt`/`COMMON_ERRORS` de `catalog/infrastructure/catalogHttp.ts`), `state/`,
  `ui/`. Modelos: `orders/` (gateway e validação estrita) e `content/ui/BannersScreen.tsx` (`useLoad`
  + `key={contextVersion}`).
- **Contratos (II)**: só o cliente tipado; nada muda em `docs/openapi-*.yaml` nem em
  `src/api/generated/` (nunca edite à mão; `api:generate` deve sair sem diff). Resposta fora do
  contrato é recusada inteira.
- **Backend como autoridade (I)**: nenhum número exibido é calculado no navegador (só formatação com
  `formatMoney` e `formatDateText`); ticket médio nulo = "Sem vendas no período"; estados como vêm.
- **Integridade (V)**: dinheiro só como texto; a largura das barras usa centavos `BigInt`, nunca
  `number`/`parseFloat` sobre dinheiro; `429` respeita `Retry-After`; nada é repetido
  automaticamente.
- **Tenant (III)**: troca de loja descarta números e respostas pendentes; nada é consultado durante
  a troca.
- **Dados (IV)**: nada em `console`/logs nem em `localStorage`/`sessionStorage`/cookies.
- **Nenhum texto sugere dinheiro recebido** (ADR-035; FR-009): veja a expressão de palavras inteiras
  em research R8; "Aguardando pagamento" é permitido.
- **Estilos**: Tailwind v4 só com tokens e os módulos de estilos existentes (`shared/ui/styles.ts`,
  `orders/ui/orderStyles.ts`); sem CSS por componente nem classes arbitrárias; a largura da barra
  vai em `style` por ser dado (research R7); testes não localizam por classe CSS; `npm run format`
  ordena as classes.
- **UX mínima**: carregamento, erro, vazio e sem permissão; 360 px sem rolagem horizontal.
- **Escopo (VII)**: só a etapa 23; sem exportação, comparação de períodos, cupons, avisos nem a
  validação completa da Parte 2 (etapa 24).

## Decisões do clarify (Session 2026-12-29, em `spec.md`)

- Nova área "Indicadores" no menu (`/indicadores`), após "Pedidos", com `sales.orders.read`; a
  Visão geral não muda.
- Evolução diária: barras horizontais só com estilos, proporcionais ao total do dia, junto da tabela
  acessível.
- Período padrão: últimos 30 dias inclusivos até hoje, no fuso da loja.
- Aceite inclui o roteiro manual curto do `quickstart.md` com o backend local.

## Restrições que surgiram no plano e no analyze (ver `decisoes-autonomas.md` D1–D7)

- Módulo próprio `frontend/src/salesMetrics/` com `SalesMetricsGateway` (não alterar
  `OrdersGateway`).
- Slice mínimo `salesMetrics: { key, data }`; `selectSalesMetrics(key)` só devolve dados da chave
  atual.
- Endereço `de`/`ate`/`produtos`: mal formado → padrão (com `router.replace`); período bem formado
  mas invertido ou > 366 dias → erro no formulário sem consulta; `produtos` mal formado (`07`) ou
  fora de 1–50 → 10.
- Seletor "Produtos na lista" com 5/10/20/50 (+ valor válido do endereço).
- "Hoje" por `storeDate(clock.now(), STORE_TIME_ZONE)` (nova função em `shared/domain/storeTime.ts`).
- `429` (não listado no contrato) → `{ kind: 'unavailable', retryAfterSeconds }`; `401` pelo
  `onUnauthorized` existente.

## Validação obrigatória (a partir de `frontend/`, como no workflow `.github/workflows/frontend.yml`)

```bash
npm ci
npm run lint
npm run format:check
npm test
npm run api:generate
git ls-files --error-unmatch src/api/generated/identity.ts src/api/generated/catalog.ts src/api/generated/inventory.ts src/api/generated/materials.ts src/api/generated/storefront.ts src/api/generated/shipping.ts src/api/generated/orders.ts src/api/generated/notifications.ts
git diff --exit-code -- src/api/generated
npm run build
```

Notas: se o vitest filtrado criar `frontend/.vitest/`, apague-o antes do `format:check`. Se
`npm ci` rodar com o `next dev` no ar, pare o dev server e apague `frontend/.next/dev` antes de
subir de novo. `npm run format` pode ser usado para corrigir a formatação dos arquivos que você
criou ou alterou.

Roteiro manual (T041, `quickstart.md`): as credenciais das contas de validação ficam fora do
repositório em `/home/will/.local/share/fdc-validacao/contas.json` (base `fdc_admin_stage15`;
`backend.env` na mesma pasta). Subir: `docker compose start` em `../fdc_backend`; carregar
`backend.env` (`set -a; . backend.env; set +a`), `sqlx migrate run`, `cargo run` (porta 3000);
`npm run dev` em `frontend/` (porta 5173). Para o navegador automatizado, instale
`playwright-core@1.56.1` num diretório temporário fora do repositório e use o Chromium em
`~/.cache/ms-playwright/chromium-1194/chrome-linux/chrome`. Nunca copie credenciais, tokens ou
dados de compradores para o repositório, logs ou relatório. Se faltar uma conta de papel
(`customer_manager`, `catalog_manager`, `auditor`), use a base dedicada `fdc_admin_stage15` para
criá-la (convite pela "Equipe" ou membership) e registre a decisão. Se faltarem pedidos, crie-os
pela API pública da loja na base dedicada. Nunca rode bootstrap em base compartilhada. Pare ao
final apenas os processos que você iniciou. Se o ambiente não subir, registre o bloqueio e siga com
o resto.

## Limites

- Não sair do escopo do spec e de `tasks.md` (o converge pode anexar tarefas dentro do escopo).
- Não fazer commit, push nem criar branch.
- Não remover nem enfraquecer testes; não alterar a constituição nem os contratos OpenAPI.
- Só marcar a etapa 23 como concluída em `docs/frontend_admin_plano.md` (T042) se os gates e o
  roteiro manual passarem; caso contrário, registre as evidências e as pendências sem marcar.

## Formato do relatório final

1. Número de rodadas de implement/converge, com as linhas `Converge rodada N: X tarefas anexadas`.
2. Tarefas concluídas (IDs).
3. Tarefas pendentes e o motivo.
4. Arquivos alterados e criados (agrupados por módulo).
5. Migrations: nenhuma esperada (frontend); diga se houve alguma.
6. Cada comando de validação executado, com o resultado real da última rodada (contagem de testes,
   saída do lint, build).
7. Resultado do roteiro manual passo a passo (ou o bloqueio).
8. Decisões registradas em `decisoes-autonomas.md` nesta fase (D8 em diante), com justificativa.
9. Bloqueios externos.
