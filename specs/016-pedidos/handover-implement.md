# Handover: implementar a etapa 21 (Pedidos) com Spec Kit

Você é o agente de implementação desta feature e não vê a conversa que a especificou. Tudo o que
precisa está aqui e nos arquivos citados. Você é dono de toda a implementação: roda o implement,
valida, roda o converge e repete até convergir.

## Objetivo

Implementar a etapa 21 do painel administrativo (Next.js + Redux Toolkit, em `frontend/`): área
"Pedidos" com lista filtrável e paginada e detalhe do pedido; confirmar, cancelar com motivo,
expedir e acrescentar evento de rastreio (os dois últimos com `Idempotency-Key` por intenção,
reutilizada no reenvio); sino de avisos de pedido no cabeçalho; ligação "Venda" → pedido no
histórico do estoque. Resultado esperado: todas as tarefas de `tasks.md` marcadas `[X]`, gates do
projeto verdes, roteiro manual executado (ou bloqueio registrado) e evidências no plano do Admin.

## Localização

- Raiz do repositório: `/home/will/projetos/fdc/fdc_admin` (frontend em `frontend/`).
- Branch atual: `main`, sem branch dedicada (nenhuma foi pedida). **Não crie branch, não faça
  commit nem push.**
- `FEATURE_DIR`: `specs/016-pedidos/` (também em `.specify/feature.json`).
- Artefatos: `specs/016-pedidos/spec.md`, `plan.md`, `tasks.md`, `research.md`, `data-model.md`,
  `contracts/orders-gateway.md`, `contracts/notifications-gateway.md`, `contracts/ui-routes.md`,
  `quickstart.md`, `decisoes-autonomas.md`, `checklists/requirements.md`.
- Contratos da API: `docs/openapi-admin-orders.yaml` (v1.0.0), `docs/openapi-admin-notifications.yaml`
  (v1.2.0), `docs/openapi-admin-inventory.yaml` (campo `reference` do movimento).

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
cada decisão em `specs/016-pedidos/decisoes-autonomas.md` (fase, contexto, opções, escolha,
justificativa), continuando a numeração (D8, D9…). Só encerre sem convergir diante de um bloqueio
externo impossível de contornar (serviço indisponível, credencial ausente, ferramenta que não pode
ser instalada). Nesse caso, faça tudo o que for possível e descreva o bloqueio no relatório.

## Regras do projeto que não podem ser violadas

Fontes: `.specify/memory/constitution.md` (v1.3.0), `frontend/AGENTS.md`, `README.md`,
`docs/frontend_admin_plano.md`, ADRs em `docs/decisions/` (principalmente ADR-013 estado Redux,
ADR-014 sessão, ADR-024 Tailwind, ADR-034 e ADR-035 pedidos, ADR-010 avisos).

- **TDD (Princípio VI, não negociável)**: para cada tarefa, escreva primeiro o teste, confirme que
  ele falha, implemente a menor solução e rode de novo. Testes ficam ao lado dos módulos (Vitest +
  Testing Library). Nunca remova, enfraqueça ou desabilite testes ou verificações.
- **Next.js desta versão tem mudanças incompatíveis**: leia `frontend/node_modules/next/dist/docs/`
  antes de criar páginas (rota dinâmica `/pedidos/[pedidoId]`, `params` e `useSearchParams` com
  `Suspense`).
- **Redux**: um slice por domínio em `combineSlices` (`frontend/src/store/store.ts`); hooks tipados
  (`useAppDispatch`, `useAppSelector`); reducers/selectors puros e testados primeiro; chamadas à API
  em thunks (padrão `catalogThunkCreator` + `settle` de `catalog/application/catalogThunk.ts`);
  slices com dados da loja zeram em `tenantContextReset`/`sessionEnded`; estado de formulário e de
  diálogo fica no componente; consulte `frontend/node_modules/@reduxjs/toolkit/skills/`.
- **Clean Architecture/DDD**: `domain/` sem React, Next, Redux ou HTTP; `application/` (portas e
  thunks), `infrastructure/` (gateway HTTP sobre `createAuthorizedClient` e tipos gerados), `state/`,
  `ui/`. Siga os módulos `storefront/` e `shipping/` como modelo.
- **Contratos (Princípio II)**: só o cliente tipado gerado; tipos em `frontend/src/api/generated/`
  só por `npm run api:generate`, nunca editados à mão. Nesta etapa entra
  `src/api/generated/notifications.ts` (T001).
- **Backend como autoridade (I)**: permissões só orientam a interface; a resposta da API decide;
  nunca enviar totais ou `tenant_id`; nunca recalcular dinheiro.
- **Tenant (III)**: troca de loja descarta dados, respostas pendentes, diálogos e intenções.
- **Dados (IV)**: nada em `console`/logs; contato e endereço só no detalhe; filtro de cliente só com
  UUID no endereço; nada em `localStorage`/`sessionStorage`/cookies.
- **Integridade (V)**: dinheiro como texto decimal; `Idempotency-Key` gerada uma vez por intenção e
  reutilizada no reenvio com os mesmos dados; sem repetição automática de mutação; `429` respeita
  `Retry-After`.
- **Nenhum texto afirma que o pedido foi pago** (ADR-035; FR-011).
- **Estilos**: Tailwind v4 só com tokens e os módulos de estilos existentes; sem CSS por componente
  nem cores arbitrárias; testes não localizam por classe CSS; `npm run format` ordena as classes.
- **UX mínima**: carregamento, erro, vazio e sem permissão em toda tela; 360 px sem rolagem
  horizontal.
- **Escopo (VII)**: só a etapa 21; não antecipar indicadores (etapa 23) nem vitrine (etapa 22); o
  sino mostra só avisos de pedido.

## Decisões do clarify (Session 2026-12-29, em `spec.md`)

- Aviso: sino no cabeçalho com contador de não lidos e lista dos avisos de pedido (novo e
  cancelado); abrir marca como lido e leva ao detalhe; outros tipos ficam para depois.
- Filtro por cliente: só a partir do detalhe ("Ver pedidos deste cliente"), filtro ativo removível,
  sem campo de busca.
- Formulários de cancelar, expedir e evento em diálogos.
- Aceite inclui roteiro manual no navegador com backend local (quickstart, passos 1 a 18).

## Restrições que surgiram no plano e no analyze (ver `decisoes-autonomas.md` D1–D7)

- `429` (não documentado no contrato de pedidos) → `{ kind: 'unavailable', retryAfterSeconds }`
  com `parseRetryAfter` (research R7).
- Número do pedido no aviso extraído do texto por `#(\d+)`; título em português pelo `event_type`.
- Sino: contador por `GET /admin/notifications?unread=true&limit=100` filtrado para avisos de
  pedido ("99+" acima de 99); lista por `limit=20` ao abrir; sem atualização periódica.
- Validação local de instantes (futuro, antes da confirmação, antes do último evento); `422`
  continua genérico.
- 25 pedidos por página; filtros aplicados por "Filtrar".
- Fechar diálogo com dados digitados pede confirmação de descarte; troca de loja fecha o diálogo e
  descarta a intenção.
- "Acrescentar evento" não é oferecido com 200 eventos.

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

Notas: `notifications.ts` é novo; para o `ls-files` passar ele precisa estar no índice
(`git add frontend/src/api/generated/notifications.ts` é permitido; **não** faça commit). Se o
vitest filtrado criar `frontend/.vitest/`, apague-o antes do `format:check`. Se `npm ci` rodar com
o `next dev` no ar, pare o dev server e apague `frontend/.next/dev` antes de subir de novo.

Roteiro manual (T061, `quickstart.md`): as credenciais das contas de validação ficam fora do
repositório em `/home/will/.local/share/fdc-validacao/contas.json` (base `fdc_admin_stage15`;
`backend.env` na mesma pasta). Subir: `docker compose start` em `../fdc_backend`; carregar
`backend.env` (`set -a; . backend.env; set +a`), `sqlx migrate run`, `cargo run` (porta 3000);
`npm run dev` em `frontend/` (porta 5173). Para o navegador automatizado, instale
`playwright-core@1.56.1` num diretório temporário fora do repositório e use o Chromium em
`~/.cache/ms-playwright/chromium-1194/chrome-linux/chrome`. Nunca copie credenciais, tokens, contato
ou endereço para o repositório, logs ou relatório. Se a conta `customer_manager` não existir, crie-a
só na base dedicada `fdc_admin_stage15` (convite pela "Equipe" ou SQL de membership) e registre a
decisão. Nunca rode bootstrap em base compartilhada. Pare ao final apenas os processos que você
iniciou. Se o ambiente não subir, registre o bloqueio e siga com o resto.

## Limites

- Não sair do escopo do spec e de `tasks.md` (o converge pode anexar tarefas dentro do escopo).
- Não fazer commit, push nem criar branch.
- Não remover nem enfraquecer testes; não alterar a constituição nem os contratos OpenAPI.
- Só marcar a etapa 21 como concluída em `docs/frontend_admin_plano.md` (T062) se os gates e o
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
