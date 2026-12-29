# Handover: implementação da etapa 22 (Vitrine)

Você é o agente de implementação desta feature. Você **não vê** a conversa que gerou os artefatos:
tudo o que precisa está aqui e nos arquivos citados. Você é dono de toda a implementação: roda o
implement, valida, roda o converge e repete até convergir. Responda e escreva em português do
Brasil.

## Objetivo

Implementar no painel administrativo (Next.js + React + Redux Toolkit) a etapa 22 do plano do
Admin: a área "Vitrine" passa a ter seções de Informações da loja (com logo), Páginas, Banners (com
imagem), Coleções (produtos e ordem), Homepage (seções e ordem) e Configurações (abrir/fechar,
fuso, domínios), além da lista de produtos publicados que já existe (etapa 20). Rascunho e versão
publicada sempre distinguíveis; publicar, agendar e retirar conforme o contrato; imagens
conferidas antes do envio e baixadas com o token; configurações e domínios só com
`storefront.settings.manage`. Resultado esperado: as 91 tarefas de `tasks.md` concluídas, todos os
gates verdes e o roteiro manual executado com o backend local.

## Localização

- Raiz do repositório: `/home/will/projetos/fdc/fdc_admin` (frontend em `frontend/`).
- Branch atual: `main` (sem branch dedicada; **não crie branch**).
- `FEATURE_DIR`: `specs/017-vitrine/`
  - `spec.md` (histórias US1–US6, FR-001 a FR-023 com FR-013a/b, SC-001 a SC-008, Clarifications)
  - `plan.md` (estrutura de arquivos, Constitution Check, Complexity Tracking do dnd-kit)
  - `research.md` (decisões R1–R15 — leia antes de codificar)
  - `data-model.md` (tipos, validações, transições, estado dos slices)
  - `contracts/content-gateway.md`, `contracts/storefront-gateway.md`, `contracts/ui-routes.md`
    (rotas, erros por operação, rótulos e mensagens exatos)
  - `quickstart.md` (gates automatizados e roteiro manual)
  - `tasks.md` (91 tarefas, TDD, em ordem)
  - `decisoes-autonomas.md` (decisões já tomadas D1–D11; acrescente as suas)
- Contrato da API: `docs/openapi-admin-storefront.yaml` (v1.0.0; tipos já gerados em
  `frontend/src/api/generated/storefront.ts` — **não mude contratos nem tipos gerados**).
- ADRs: `docs/decisions/ADR-028-…`, `ADR-029-…`, `ADR-030-…`; mudanças da Parte 2 em
  `docs/frontend_simplificacao.md#parte-2-loja-e-vendas`.
- Código de referência: `frontend/src/storefront/` (publicação de produto, etapa 20),
  `frontend/src/media/` (envio e download de imagens com token), `frontend/src/orders/` (etapa 21:
  thunks com `catalogThunkCreator`/`settle`, erros com `429`, diálogos), `frontend/src/shipping/`,
  `frontend/src/catalog/infrastructure/catalogHttp.ts`, `frontend/src/shared/`.

## Comandos speckit

Leia cada arquivo **inteiro** e siga-o à risca:

- implement: `/home/will/projetos/fdc/fdc_admin/.claude/skills/speckit-implement/SKILL.md`
- converge: `/home/will/projetos/fdc/fdc_admin/.claude/skills/speckit-converge/SKILL.md`

Os scripts que eles mandarem executar ficam em `.specify/scripts/bash/`. Não há
`.specify/extensions.yml` (nenhum hook). `.specify/feature.json` já aponta para
`specs/017-vitrine`. Onde um comando mandar pedir confirmação ao usuário, aplique a regra de
Autonomia abaixo.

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
cada decisão em `specs/017-vitrine/decisoes-autonomas.md` (fase, contexto, opções, escolha,
justificativa), continuando a numeração (D12 em diante). Só encerre sem convergir diante de um
bloqueio externo impossível de contornar (serviço indisponível, credencial ausente, ferramenta que
não pode ser instalada). Nesse caso, faça tudo o que for possível e descreva o bloqueio no
relatório.

## Regras do projeto que não podem ser violadas

Fontes: `.specify/memory/constitution.md` (v1.3.0), `frontend/AGENTS.md` (e `frontend/CLAUDE.md`),
`frontend/README.md`, ADR-013 (Redux), ADR-014 (sessão), ADR-024 (Tailwind).

- **TDD (Princípio VI, não negociável)**: para cada comportamento, escreva o teste primeiro,
  confirme que falha, implemente o mínimo, rode de novo. Testes ficam ao lado dos módulos (Vitest);
  testes de componente com `// @vitest-environment jsdom` na primeira linha e Testing Library;
  nunca localize elementos por classe CSS (use papéis e rótulos). Proibido remover, enfraquecer ou
  pular testes.
- **Backend como autoridade**: permissões e `canOffer*` só orientam; `409/422` decidem; nenhuma
  vigência recalculada no cliente; nenhum `tenant_id` enviado.
- **Contratos**: só o cliente tipado (`createAuthorizedClient<paths>`); não presuma rotas; `PUT`
  sempre com o corpo inteiro; status não documentado → `unexpected`, exceto `429` → `unavailable` +
  `retryAfterSeconds` (research R8).
- **Tenant**: todo slice novo volta ao inicial em `tenantContextReset` e `sessionEnded`; thunks
  descartam resultado de outra `tenantContextVersion` (use `settle`); URLs de objeto revogadas;
  formulários com `useUnsavedChanges`.
- **Credenciais**: token só em memória; imagens só por `fetch` com token; nada em log, nem em
  fixtures.
- **Mutações**: nunca repetidas automaticamente; criar banner e criar seção não são idempotentes
  (research R9).
- **Clean Architecture/DDD/Redux**: domínio puro sem React/Next/Redux/HTTP; chamadas à API fora dos
  reducers; um slice por domínio (`content` novo, `storefront` estendido); estado de formulário,
  ordem local e diálogos no componente; hooks tipados de `frontend/src/store/hooks.ts`; sem store
  global de módulo; Server Components não leem o store.
- **Next.js 16**: leia `frontend/node_modules/next/dist/docs/` antes de criar layouts e rotas
  (`params` assíncrono; `useSearchParams` exige `Suspense`).
- **Tailwind v4**: utilitários com os tokens de `src/app/globals.css`; reutilize
  `src/shared/ui/styles.ts` e os módulos de estilos; sem CSS por componente nem classes globais;
  variantes como mapas completos; classes ordenadas pelo Prettier.
- **UX mínima**: carregamento, erro, vazio e sem permissão em toda tela; 360 px sem rolagem
  horizontal; datas no fuso da loja.
- **Escopo**: só a etapa 22 (não antecipe indicadores da etapa 23); sem editor rico, prévia da
  loja, auditoria ou verificação de domínio.
- **Dependência nova**: só `@dnd-kit/core@^6.3.1`, `@dnd-kit/sortable@^10.0.0`,
  `@dnd-kit/utilities@^3.2.2` (T001); nenhuma outra versão muda.

## Decisões do clarify (spec.md → Clarifications)

1. Tudo nesta feature, as seis histórias em ordem de prioridade (US1 P1; US2–US5 P2; US6 P3).
2. Produtos de coleções e de "produtos em destaque" são escolhidos da lista de **produtos
   publicados** na vitrine; os referenciados que deixaram de estar visíveis aparecem marcados.
3. Reordenação de produtos da coleção e de seções da homepage por **arrastar e soltar**, com mouse,
   toque e teclado; a ordem completa é enviada ao salvar.
4. Arraste com **dnd-kit** (núcleo + sortable).
5. O aceite inclui **validação manual no navegador** com o backend local (proprietário, gestor de
   catálogo, auditor e troca de loja).

## Restrições que surgiram no analyze (ver decisoes-autonomas.md)

- Endereço (slug) da página bloqueado em `published`/`scheduled` e liberado em `draft` (contrato),
  coleção bloqueada enquanto `published` (D9).
- Fuso da loja lido de `GET /admin/storefront/settings` pelo layout da vitrine; fallback
  `STORE_TIME_ZONE` (D3).
- A imagem publicada não é baixada: só metadados (D4).
- Nomes de produto: lista de publicados + catálogo para ausentes, se houver
  `catalog.products.read` (D5).
- Opções de coleção da homepage: `loadCollectionOptions` (até 10 páginas de 100) (D10).
- Tela pequena conferida no roteiro manual, não por classe CSS (D11).

## Validação obrigatória

A partir de `frontend/` (workflow `.github/workflows/frontend.yml` e `frontend/AGENTS.md`):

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

- Se o filtro do vitest criar `frontend/.vitest/`, apague-o antes do `format:check` (já existe uma
  pasta não rastreada assim na árvore; pode apagá-la).
- `npm ci` com o `next dev` no ar quebra o dev server: pare-o, apague `frontend/.next/dev` e suba de
  novo.
- **Roteiro manual (T090, quickstart.md)**: as instruções de ambiente ficam fora do repositório em
  `/home/will/.local/share/fdc-validacao/` (`contas.json` com as contas P = proprietário da Loja
  Alfa e gestor de catálogo da Loja Beta, Q = auditor, R = gestor de catálogo; `backend.env` para o
  backend). Subir: `docker compose start` em `../fdc_backend`; `set -a; . backend.env; set +a`;
  `sqlx migrate run`; `cargo run` (porta 3000); `npm run dev` em `frontend/` (porta 5173).
  Playwright não está no repositório: instale `playwright-core@1.56.1` no scratchpad
  (`/tmp/claude-1000/s/954603795498/scratchpad`) e use o Chromium em
  `~/.cache/ms-playwright/chromium-1194/chrome-linux/chrome`. **Nunca** copie senhas, tokens ou o
  conteúdo de `contas.json` para o repositório, para logs ou para o relatório. Nunca rode
  `bootstrap-owner`. Se as senhas não funcionarem, redefina-as pelo fluxo de recuperação
  (`POST /api/v1/auth/password-reset` → token no MailCatcher em `127.0.0.1:1080` → `POST
  /api/v1/auth/password-reset/confirm`) e grave no mesmo `contas.json`. Se o backend não puder
  subir, registre como bloqueio externo e não marque T090/T091.
- Pare os processos que você iniciou (dev server, backend) ao terminar, pelo PID.

## Limites

- Não sair do escopo de `spec.md`/`tasks.md`.
- Não fazer commit, push nem criar branch (a constituição proíbe sem pedido explícito).
- Não remover nem enfraquecer testes ou verificações; não alterar a constituição; não alterar
  contratos OpenAPI nem tipos gerados.
- Preservar alterações existentes que não sejam suas.
- T091 (marcar a etapa 22 como concluída no plano do Admin) só depois de T089 e T090 aprovados.

## Formato do relatório final

1. Número de rodadas de implement/converge, com as linhas `Converge rodada N: X tarefas anexadas`.
2. Tarefas concluídas (IDs) e tarefas pendentes com o motivo.
3. Arquivos criados e alterados (agrupados por módulo) e dependências adicionadas.
4. Migrations: nenhuma esperada (frontend); confirme.
5. Cada comando de validação executado na última rodada com o resultado real (passou/falhou, número
   de testes, erros).
6. Resultado de cada passo do roteiro manual (ou o motivo de não ter sido executado).
7. Decisões registradas em `decisoes-autonomas.md` (D12 em diante), com uma linha cada.
8. Bloqueios externos, se houver.
