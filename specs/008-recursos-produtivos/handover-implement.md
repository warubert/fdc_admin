# Handover — implementação da Etapa 10 (Recursos produtivos)

Você é o agente de implementação desta feature e não tem acesso à conversa que a especificou.
Este documento é autossuficiente. Responda e registre tudo em português do Brasil.

## Objetivo

Implementar no frontend administrativo a área "Recursos" (`/recursos`): centros de trabalho e
máquinas (lista + página própria com taxas), funções e colaboradores (lista com diálogos), com
criação, edição, ativação e inativação; na página do centro, a taxa de mão de obra, e na da
máquina, a taxa de máquina (depreciação + energia + manutenção, total do servidor), cada uma com
taxa vigente hoje (UTC), histórico com fim derivado e situação, inclusão com `Idempotency-Key`
por intenção e cancelamento de taxa futura. Resultado esperado: todas as tarefas de `tasks.md`
concluídas por TDD, `speckit converge` reportando **Converged** e todos os gates verdes.

## Localização

- Raiz do repositório: `/home/will/projetos/fdc/fdc_admin` (frontend em `frontend/`)
- Branch atual: `feat/recursos-produtivos` (já criada a partir de `origin/main`; não crie outra)
- `FEATURE_DIR`: `specs/008-recursos-produtivos/` (registrado em `.specify/feature.json`)
- Artefatos: `spec.md`, `plan.md`, `tasks.md`, `research.md`, `data-model.md`,
  `contracts/resources-gateway.md`, `contracts/ui-resources.md`, `quickstart.md`,
  `decisoes-autonomas.md`, `checklists/requirements.md` — todos em `FEATURE_DIR`
- Contrato da API: `docs/openapi-admin-resources.yaml` (v1.0.0; **não alterar**)
- ADR do domínio: `docs/decisions/ADR-019-recursos-produtivos.md`

## Comandos speckit

Leia cada arquivo **inteiro** e siga-o à risca (são instruções, não skills a invocar):

- implement: `/home/will/projetos/fdc/fdc_admin/.claude/skills/speckit-implement/SKILL.md`
- converge: `/home/will/projetos/fdc/fdc_admin/.claude/skills/speckit-converge/SKILL.md`

Não existe `.specify/extensions.yml`; ignore as seções de hooks. Onde o comando mandar pedir
confirmação ao usuário, aplique a seção Autonomia abaixo.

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
cada decisão em `specs/008-recursos-produtivos/decisoes-autonomas.md` continuando a numeração
(D5, D6, …) no formato existente (fase, contexto, opções, escolha, justificativa). Só encerre sem
convergir diante de um bloqueio externo impossível de contornar (serviço indisponível, credencial
ausente, ferramenta que não pode ser instalada). Nesse caso, faça tudo o que for possível e
descreva o bloqueio no relatório.

## Regras do projeto que não podem ser violadas

Fontes: `.specify/memory/constitution.md` (v1.3.0), `frontend/AGENTS.md` (e `frontend/CLAUDE.md`),
`docs/frontend_admin_plano.md` ("Regras importantes"), ADR-013 (Redux), ADR-014 (sessão),
ADR-019 (recursos), ADR-024 (Tailwind).

- **TDD (não negociável)**: para cada comportamento, escreva o teste primeiro, rode e confirme que
  falha, implemente o mínimo e rode de novo. Testes ao lado dos módulos (Vitest + Testing Library),
  localizando por papel/rótulo/texto, nunca por classe CSS. Nunca remova, enfraqueça ou desabilite
  testes ou verificações.
- **Next.js 16 tem mudanças incompatíveis**: antes de escrever rotas, leia o guia relevante em
  `frontend/node_modules/next/dist/docs/`. Siga o padrão das rotas existentes
  (`frontend/src/app/(painel)/materiais/**`).
- **Arquitetura**: domínio novo `frontend/src/resources/` com `domain/` (puro: sem React, Redux,
  Next ou HTTP), `application/` (portas, thunks), `infrastructure/` (gateways sobre o cliente
  tipado `openapi-fetch` gerado), `state/` (slices `createSlice` + selectors puros), `ui/`. Siga
  `frontend/src/materials/` e `frontend/src/materialStock/` como referência. Componentes usam só
  `useAppDispatch`/`useAppSelector`/`useAppStore`.
- **Redux**: um store por sessão (`makeStore`), só em memória, sem persistência; slices limpos em
  `tenantContextReset` e `sessionEnded`; estado de formulário fica no componente. Antes de criar
  slices, consulte `frontend/node_modules/@reduxjs/toolkit/skills/` (guias citados no AGENTS.md).
- **Contratos**: tipos em `frontend/src/api/generated` só por `npm run api:generate`, nunca à mão.
  Não presuma endpoints, status ou códigos de erro fora do contrato (código `409` desconhecido →
  conflito genérico).
- **Tenant**: troca de loja descarta dados e respostas pendentes (`settle` + versão de contexto);
  `401`/`403`/`404` sem revelar dados de outra loja; páginas de detalhe voltam à lista após a
  troca; a lista descarta o sinal `listRequired` ao montar (defeito D17 da etapa 8).
- **Dados**: valores de taxa só como texto decimal exato (até 6 casas, `^[0-9]{1,9}(\.[0-9]{1,6})?$`);
  proibido `Number(`, `parseFloat`, `parseInt`, `toFixed`, `Intl.NumberFormat` em
  `frontend/src/resources`. Soma exata por `addDecimalText` (`frontend/src/materialStock/domain/decimalText.ts`).
  A taxa de máquina **nunca** envia `hourly_rate`. Zero é taxa válida e diferente de "sem taxa".
- **Idempotência**: uma `Idempotency-Key` por intenção de inclusão de taxa; nova tentativa com os
  mesmos dados reutiliza chave e corpo; dados alterados → chave nova; `idempotency_key_reused` →
  chave nova na próxima; nunca repetir uma escrita automaticamente (nem após `401`).
- **Privacidade (LGPD)**: colaboradores só com `resources.employees.read` (sem a permissão, nenhuma
  chamada ao gateway de colaboradores); nome e matrícula fora de logs, endereços e mensagens
  técnicas; nenhum `console` em `frontend/src/resources`. Nunca registre tokens, senhas ou
  cabeçalhos `Authorization`.
- **Valores de taxa** só com `resources.read` + `inventory.costs.read`; incluir/cancelar com
  `resources.manage` + `inventory.costs.read`; sem a permissão, nenhuma consulta de taxas.
- **Estilos**: Tailwind v4 por utilitários e tokens existentes; reutilize
  `frontend/src/shared/ui/styles.ts` e o módulo de estilos do domínio; classes ordenadas pelo
  `prettier-plugin-tailwindcss` (`npm run format`); 320 px sem rolagem horizontal.
- **Escopo**: só o que está em `spec.md`/`tasks.md`. Nada de ficha técnica, roteiro, custo de
  produto, overhead, apontamentos ou vínculo colaborador–usuário. Nenhuma dependência nova.

## Decisões do clarify (spec.md › Clarifications)

- Área única "Recursos" com links internos `/recursos/centros`, `/recursos/maquinas`,
  `/recursos/funcoes`, `/recursos/colaboradores`, cada um só com sua permissão de leitura;
  `/recursos` leva à primeira entrada permitida.
- Funções e colaboradores sem página própria: diálogos a partir da lista. Centros e máquinas com
  página (`/recursos/centros/[centroId]`, `/recursos/maquinas/[maquinaId]`).
- Formulário de taxa de máquina mostra "Total previsto: R$ X por hora" (soma exata dos três
  componentes válidos); após salvar, vale o total devolvido pelo servidor.
- "Hoje" é a data UTC em toda a seção de taxas; o formulário mostra "As datas de vigência seguem
  o calendário UTC.".
- Branch `feat/recursos-produtivos`; sem commit nem push.

## Restrições surgidas no analyze (decisoes-autonomas.md D1–D4)

- D1: portas por agregado (`WorkCenterDeps`, `MachineDeps`, `JobFunctionDeps`, `EmployeeDeps`),
  registradas no store pela história que implementa cada gateway.
- D2: a página da máquina carrega o índice de centros para indicar centro inativo.
- D3: `git add -N frontend/src/api/generated/resources.ts` (só intenção de adicionar, sem commit)
  para tornar verificável o gate `git ls-files --error-unmatch`.
- D4: o roteiro com o backend local (T091) só é executado se o backend responder em
  `http://localhost:3000/api/v1/health/ready` e houver credenciais disponíveis fora do
  repositório; senão, registrar como pendente para o aceite. Nunca execute `bootstrap-owner` nem
  crie bases de dados; nunca grave credenciais.
- Também: `catalogThunkCreator`/`settle` ganham parâmetro de tipo de erro opcional sem mudar o
  comportamento existente (research R2); `AdminArea` ganha `anyOfPermissions` (R10).

## Validação obrigatória (a partir de `frontend/`, Node de `.nvmrc`)

```bash
npm ci --dry-run          # não apague node_modules; use npm ci de verdade só se faltar dependência
npm run lint
npm run format:check
npm test
npm run api:generate
git ls-files --error-unmatch src/api/generated/identity.ts src/api/generated/catalog.ts src/api/generated/inventory.ts src/api/generated/materials.ts src/api/generated/resources.ts
git diff --exit-code -- src/api/generated
npm run build             # deve listar as sete rotas /recursos…
```

Também: `grep -rnE "console\.|Number\(|parseFloat|parseInt|toFixed|Intl\.NumberFormat" src/resources`
sem ocorrências fora de arquivos de teste.

## Limites

- Não sair do escopo de `spec.md`/`tasks.md`.
- Não fazer commit, push nem criar branch; não executar limpeza destrutiva; preservar alterações
  existentes. O único comando de staging permitido é o `git add -N` da decisão D3.
- Não remover nem enfraquecer testes; não alterar a constituição nem o contrato OpenAPI.
- Não marcar a etapa 10 como concluída no plano do Admin (só registrar evidências).

## Formato do relatório final

1. Número de rodadas de implement/converge e uma linha por rodada (`Converge rodada N: X tarefas anexadas`).
2. Tarefas concluídas (IDs) e tarefas pendentes com o motivo.
3. Arquivos criados e alterados (agrupados por camada), migrations (esperado: nenhuma).
4. Cada comando de validação executado na última rodada, com o resultado real (contagem de
   arquivos e testes do `npm test`, rotas do build, saída dos `git` de verificação).
5. Decisões registradas em `decisoes-autonomas.md` (IDs e uma linha cada).
6. Bloqueios externos (por exemplo, backend local indisponível para T091).
