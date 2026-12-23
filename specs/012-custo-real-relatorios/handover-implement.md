# Handover — implementação da Etapa 14 (Custo real e relatórios)

Você é o agente de implementação. Você **não vê** a conversa que gerou estes artefatos: tudo o que
precisa está aqui e nos arquivos citados. Você é dono de toda a implementação: roda o implement,
valida, roda o converge e repete até convergir.

## Objetivo

Implementar no frontend administrativo (Next.js/React/TypeScript/Redux Toolkit) a etapa 14 do
plano do Admin, somente leitura: subpágina "Custo" da ordem de produção
(`/producao/{ordem}/custo`) com custo real provisório ou congelado (componentes, custo por peça,
retrabalho, linhas com nomes e pendências) e variação padrão × real por componente; relatórios
de custo por ordem encerrada e por variante (`/custos/relatorios/ordens` e `/variantes`) e de
produção por dia e variante (`/producao/relatorio`). Resultado esperado: todas as tarefas de
`tasks.md` concluídas com TDD, gates verdes e evidências registradas no plano do Admin.

## Localização

- Raiz do repositório: `/home/will/projetos/fdc/fdc_admin` (frontend em `frontend/`).
- Branch atual: `main` (sem branch dedicada; **não crie branch**, não faça commit nem push).
- `FEATURE_DIR`: `specs/012-custo-real-relatorios/`
  - [spec.md](spec.md) (inclui a seção Clarifications)
  - [plan.md](plan.md)
  - [tasks.md](tasks.md)
  - [research.md](research.md) (decisões R1–R14)
  - [data-model.md](data-model.md)
  - [contracts/report-gateways.md](contracts/report-gateways.md)
  - [contracts/ui-actual-cost-reports.md](contracts/ui-actual-cost-reports.md)
  - [quickstart.md](quickstart.md)
  - [decisoes-autonomas.md](decisoes-autonomas.md) (D1–D11; acrescente as suas)
- Contratos OpenAPI: `docs/openapi-admin-costing.yaml` (v1.1.0) e
  `docs/openapi-admin-production.yaml`. ADRs: `docs/decisions/ADR-022-custeio.md` (seção "Custo
  real e variação (Ciclo 22)"), `ADR-023-producao.md`, `ADR-003`, `ADR-013`, `ADR-024`.
- Backend irmão (para o roteiro manual e consulta de regras): `/home/will/projetos/fdc/fdc_backend`.

## Comandos speckit

Leia cada arquivo **inteiro** e siga-o à risca (os comandos são instruções; os scripts ficam em
`.specify/scripts/bash/`; não há `.specify/extensions.yml`, então não há hooks):

- implement: `/home/will/projetos/fdc/fdc_admin/.claude/skills/speckit-implement/SKILL.md`
- converge: `/home/will/projetos/fdc/fdc_admin/.claude/skills/speckit-converge/SKILL.md`

Onde um comando pedir confirmação ou sugerir algo ao usuário, aplique a seção Autonomia abaixo.

## Fluxo obrigatório

1. Rode o `implement`: execute as tarefas de `tasks.md` em ordem e marque-as `[X]` ao concluir.
2. Rode os testes e gates do projeto e corrija o que falhar.
3. Rode o `converge`.
4. Se o converge anexou tarefas ou algum gate falhou, volte ao passo 1 (implement sobre as tarefas pendentes). Registre uma linha por rodada no relatório: `Converge rodada N: X tarefas anexadas`.
5. Termine quando o converge reportar **Converged** e todos os gates passarem na mesma rodada, ou ao atingir o limite do passo 6.
6. No máximo 4 rodadas de converge. Se o converge anexar tarefas equivalentes às da rodada anterior por 2 rodadas seguidas, ou se o limite for atingido, escolha uma resolução definitiva, registre-a e encerre com o relatório indicando o que ficou pendente.

## Autonomia

Não pergunte nada ao usuário nem pare para pedir decisão. Decida pela opção mais conservadora e
coerente com a documentação, a constituição, os ADRs, o spec e as decisões existentes, e
registre cada decisão em `decisoes-autonomas.md` (fase, contexto, opções, escolha,
justificativa), continuando a numeração (D12, D13…). Só encerre sem convergir diante de um
bloqueio externo impossível de contornar (serviço indisponível, credencial ausente, ferramenta
que não pode ser instalada). Nesse caso, faça tudo o que for possível e descreva o bloqueio no
relatório.

## Regras do projeto que não podem ser violadas

Leia antes de começar: `frontend/AGENTS.md` (e `frontend/CLAUDE.md`),
`.specify/memory/constitution.md` (v1.3.0) e o plano `docs/frontend_admin_plano.md` ("Regras
importantes" e "Evidências da etapa 12/13" como modelo de registro). Resumo:

- **TDD (não negociável)**: para cada tarefa, escreva o teste primeiro, rode e confirme que
  **falha**, implemente a menor solução, rode de novo. Testes Vitest ao lado dos módulos. Nunca
  remova, enfraqueça, pule (`.skip`/`.only`) ou desabilite testes ou verificações.
- **Next.js desta versão tem mudanças incompatíveis**: leia o guia relevante em
  `frontend/node_modules/next/dist/docs/` antes de escrever rotas (App Router, `params`
  assíncrono, `useSearchParams` com `Suspense`) e siga as páginas existentes em
  `frontend/src/app/(painel)/`.
- **Redux**: um slice por domínio com `createSlice`, registrado em `combineSlices` em
  `frontend/src/store/store.ts`; hooks tipados `useAppDispatch`/`useAppSelector`; reducers e
  selectors puros testados antes; chamadas à API fora dos reducers; nenhum store singleton nem
  persistência; slices com dados da loja limpos em `tenantContextReset` e `sessionEnded`. Leia os
  guias em `frontend/node_modules/@reduxjs/toolkit/skills/` citados no AGENTS.md.
- **Clean Architecture/DDD**: domínio sem React/Next/Redux/HTTP; UI → hooks/slices → thunks →
  portas → gateways HTTP sobre o cliente tipado gerado. Siga os padrões de
  `frontend/src/costing/` e `frontend/src/production/` (thunk com `settle`, gateway que nunca
  lança, fakes em `application/testing/`, `renderCosting`/`renderProduction`, `twoStores`,
  `OrderFrame`, `useLeftAfterTenantSwitch`). Confira os nomes exatos exportados antes de importar.
- **Contratos**: só as cinco rotas de `contracts/report-gateways.md`; nenhum endpoint presumido;
  **não altere** contratos nem `frontend/src/api/generated/*` (já estão em dia; R1).
- **Backend é autoridade**: o cliente nunca soma, recalcula ou arredonda custos; nulo é
  "Indisponível"/"Sem percentual", nunca zero.
- **Decimais**: só texto; nenhum `Number(`, `parseFloat`, `parseInt`, `toFixed`,
  `Intl.NumberFormat` nem `console.` nos módulos novos (fora de testes).
- **Permissões**: custo real, variação e relatórios de custo só com `costing.read` +
  `production.read`; relatório de produção só com `production.read`; colaborador só com
  `resources.employees.read`; sem permissão, nenhuma requisição.
- **Tenant**: troca de loja descarta dados e respostas atrasadas; `401/403/404` sem revelar dados
  de outra loja.
- **Segurança/LGPD**: nada de tokens, senhas, e-mails ou `Authorization` em logs, código,
  fixtures ou arquivos versionados; ids nunca exibidos como rótulo.
- **Estilos**: Tailwind v4 com utilitários e tokens (ADR-024); reutilize
  `frontend/src/shared/ui/styles.ts` e a classe compartilhada de tabela com `data-label` nas
  células; 320 px sem rolagem horizontal; testes localizam por papel/rótulo/texto, nunca por
  classe; rode `npm run format` para ordenar classes.

## Decisões do clarify (2026-12-23)

1. **Variante nos relatórios**: "Variante sem identificação" sem contexto; a página de ordens da
   variante ganha links para os relatórios já filtrados (`?variante&produto`), e a variante do
   contexto mostra o SKU. O catálogo nunca é varrido.
2. **Custo da ordem**: subpágina "Custo" (`/producao/{ordem}/custo`), na navegação da ordem, só
   com `costing.read` + `production.read`.
3. **Relatórios em cada área**: `/custos/relatorios/ordens`, `/custos/relatorios/variantes`
   (custo + produção) e `/producao/relatorio` (`production.read`).
4. **Relatório por variante**: cada linha com "Ver ordens" (relatório por ordem filtrado por
   aquela variante no mesmo período); vindo da variante, a linha dela aparece com SKU e destacada.

## Restrições surgidas no plan/analyze (ver decisoes-autonomas.md)

- Período: até 366 dias **inclusivos** (`fim − início + 1 ≤ 366`, regra do backend); padrão:
  últimos 30 dias inclusivos até hoje UTC (D1).
- 50 linhas por página com o `total` da API; deslocamento ≤ 10.000; página além do total
  corrigida uma única vez (D2, D11).
- Portas novas `ActualCostGateway` e `OutputReportGateway`, sem alterar as existentes (D3).
- `not_started` = `{ kind: 'conflict', code: 'not_started' }`, exibido como estado informativo (D4).
- Valores com `formatMoney`, preservando as seis casas recebidas (D5); "Sem percentual" só com
  padrão zero exato (D6).
- SKU só para a variante do contexto, via `frontend/src/catalog/ui/useContextVariantSku.ts`
  (D7, D10).
- `429`: custeio → `unexpected`; produção → indisponível com `rateLimited` (D9).
- Trabalho na `main`, sem branch nem commit (D8).

## Validação obrigatória

A partir de `frontend/` (Node conforme `/home/will/projetos/fdc/fdc_admin/.nvmrc`; use `nvm use`
se disponível):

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

Mais: a varredura de proibidos (T062), a revisão de 320 px (T063) e o roteiro manual do
`quickstart.md` com o backend local (T064). Para o roteiro: consulte o README do backend e
"Preparação local" do plano; use uma base **dedicada** existente (ex.: `fdc_admin_stage3`) e
**nunca** rode `bootstrap-owner` em base compartilhada. Ambiente usado nas etapas 12–13:
Postgres do compose do backend, base `fdc_admin_stage3`; subir com `docker compose start` em
`../fdc_backend`, backend com um `backend.env` gerado de `.env.example` do backend (`JWT_SECRET` e
`RATE_LIMIT_SECRET` aleatórios, `CORS_ALLOWED_ORIGINS=http://localhost:5173`, `DATABASE_URL`
para `fdc_admin_stage3`) e `cargo run` (porta 3000); Admin com `npm run dev` em `frontend/`
(porta 5173). Contas: A = `owner` da Loja Alfa e `catalog_manager` da Loja Beta; B = `auditor`
da Alfa (papel em `memberships.role_key`). Procure um `contas.json` em
`/tmp/claude-1000/s/*/scratchpad/val*/`; se não existir (o `/tmp` foi limpo), redefina as
senhas pelo fluxo do backend: `POST /api/v1/auth/password-reset` → token no MailCatcher
(`127.0.0.1:1080`) → `POST /api/v1/auth/password-reset/confirm` com senha aleatória, lendo os
e-mails da base por papel, e guarde-as em um `contas.json` (permissão 600) no **seu scratchpad**,
nunca no repositório. Nunca copie senhas, e-mails ou tokens para arquivos versionados nem para o
relatório. Os dados de teste são semeados pela API com um sufixo `QA<número>`. Use
`playwright-core` com `channel: 'chrome'` (instalado fora do repositório) para o roteiro. Se o
backend não puder subir, registre como bloqueio externo e não declare o aceite da etapa.

Observação: ao rodar o vitest, um diretório `frontend/.vitest/` pode ser criado pelo proxy de
comandos; apague-o antes do `npm run format:check`.

## Limites

- Não sair do escopo do spec/`tasks.md` (nada de exportação, gráficos, totais no cliente ou
  telas de outras etapas).
- Não fazer commit, push nem criar branch; preservar alterações existentes; nenhuma limpeza
  destrutiva.
- Não remover nem enfraquecer testes; não alterar a constituição; não alterar contratos nem tipos
  gerados.
- Não marcar a etapa 14 como concluída no plano antes do aceite do lojista (registre só as
  evidências).

## Formato do relatório final

1. Número de rodadas de implement/converge (com as linhas `Converge rodada N: X tarefas anexadas`).
2. Tarefas concluídas (IDs).
3. Tarefas pendentes e o motivo.
4. Arquivos alterados e criados (agrupados por domínio/camada).
5. Migrations (esperado: nenhuma — frontend).
6. Cada comando de validação executado, com o resultado real da última rodada (ex.: número de
   arquivos e testes do `npm test`, rotas listadas no `build`).
7. Resultado do roteiro manual (passos que passaram/falharam) ou o bloqueio que o impediu.
8. Decisões registradas em `decisoes-autonomas.md` nesta fase (IDs e resumo).
9. Bloqueios externos.
