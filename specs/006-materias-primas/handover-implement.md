# Handover — implementação da etapa 8 (matérias-primas)

Você é o agente responsável por toda a implementação desta feature: rodar o implement, validar,
rodar o converge e repetir até convergir. Você não vê a conversa que gerou estes artefatos; tudo o
que precisa está aqui e nos arquivos citados.

## Objetivo

Implementar no frontend administrativo a área "Materiais": categorias de material (listar, criar,
renomear, excluir), materiais com unidade-base imutável (lista filtrável por estado, criação,
página do material, edição de nome e categoria, inativação e reativação) e conversões de unidade
(exibir o fator exato vindo do servidor, habilitar unidade compatível enviando só o código,
remover com o conflito de "em uso" explicado). Também: o analisador de quantidade de material com
até seis casas (domínio, testado, sem uso em tela), a geração dos tipos do contrato de
matérias-primas verificada na CI e a seção de evidências da etapa 8 no plano do Admin. Resultado
esperado: todas as tarefas de `tasks.md` marcadas `[X]`, todos os gates verdes e o converge
reportando **Converged**.

## Localização

- Raiz do repositório: `/home/will/projetos/fdc/fdc_admin`
- Branch atual: `feat/materias-primas` (já criada; não crie outra)
- `FEATURE_DIR`: `specs/006-materias-primas/`
- Artefatos: `specs/006-materias-primas/spec.md`, `plan.md`, `tasks.md`, `research.md`,
  `data-model.md`, `contracts/materials-gateways.md`, `contracts/ui-materials.md`,
  `quickstart.md`, `decisoes-autonomas.md`
- `.specify/feature.json` já aponta para `specs/006-materias-primas`.
- Frontend: `frontend/` (Next.js 16, React 19, TypeScript, Redux Toolkit, openapi-fetch, Tailwind
  v4, Vitest). Contrato: `docs/openapi-admin-materials.yaml` v1.2.0 (não altere).

## Comandos speckit

Leia cada arquivo **inteiro** e siga-o à risca (são skills do Claude Code; se a ferramenta Skill
estiver disponível, pode invocá-las como `speckit-implement` e `speckit-converge`):

- implement: `/home/will/projetos/fdc/fdc_admin/.claude/skills/speckit-implement/SKILL.md`
- converge: `/home/will/projetos/fdc/fdc_admin/.claude/skills/speckit-converge/SKILL.md`

Os scripts que eles mandam executar ficam em `.specify/scripts/bash/`. Não existe
`.specify/extensions.yml` (sem hooks). Onde o comando mandar pedir confirmação ao usuário, siga a
seção Autonomia abaixo.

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
cada decisão em `specs/006-materias-primas/decisoes-autonomas.md` (continue a numeração a partir de
D9; formato: fase, contexto, opções, escolha, justificativa). Só encerre sem convergir diante de um
bloqueio externo impossível de contornar (serviço indisponível, credencial ausente, ferramenta que
não pode ser instalada). Nesse caso, faça tudo o que for possível e descreva o bloqueio no
relatório.

## Regras do projeto que não podem ser violadas

Fontes: `.specify/memory/constitution.md` (v1.3.0), `frontend/AGENTS.md` (inclui o aviso sobre o
Next.js), `docs/frontend_admin_plano.md` ("Regras importantes"), ADR-007, ADR-003, ADR-013,
ADR-021 e ADR-024 em `docs/decisions/`.

- **TDD (Princípio VI, não negociável)**: para cada tarefa, escreva primeiro o teste, rode-o e
  confirme que falha, implemente a menor solução, rode de novo. Testes ficam ao lado dos módulos
  (`*.test.ts(x)`). Nunca remova, enfraqueça ou desabilite testes ou verificações.
- **Next.js desta versão tem mudanças incompatíveis**: leia o guia pertinente em
  `frontend/node_modules/next/dist/docs/` antes de escrever rotas ou código Next. Siga o padrão das
  rotas existentes (`frontend/src/app/(painel)/produtos/...`): Server Component fino com
  `<Suspense>` em volta de uma tela Client Component.
- **Clean Architecture/DDD**: domínio `frontend/src/materials/{domain,application,infrastructure,state,ui}`;
  domínio sem React, Next, Redux ou HTTP; acesso à API só pelo cliente tipado
  (`createAuthorizedClient` de `frontend/src/api/client.ts` com os tipos gerados de
  `src/api/generated/materials.ts`). Reaproveite as peças genéricas do catálogo como o domínio
  `inventory` faz (research R2): `catalogThunkCreator`/`settle`/`DISCARDED`, `catalogHttp`,
  `listPagination`, `ListPagination`, `catalogStyles`, `commonMutationMessage`/`general`.
- **Redux (ADR-013)**: slices `materialCategories` e `materials` registrados em `combineSlices`
  (`frontend/src/store/store.ts`); limpos em `tenantContextReset` e `sessionEnded`; só dados
  serializáveis; estado de formulário fica no componente; use só `useAppDispatch`/`useAppSelector`;
  consulte `frontend/node_modules/@reduxjs/toolkit/skills/` antes de criar slices.
- **Tenant/segurança**: respostas de contexto antigo são descartadas (`settle`); a página do
  material volta a `/materiais` após trocar de loja (lógica fora da verificação de permissão, como
  `useLeaveAfterTenantSwitch` em `frontend/src/inventory/ui/VariantStockScreen.tsx`); nada de
  `console`, tokens ou dados pessoais em logs; nenhum `localStorage`/`sessionStorage`.
- **Decimais (Princípio V)**: fator e quantidade só como texto; proibido `Number(`, `parseFloat`,
  `parseInt`, `toFixed` ou `Intl.NumberFormat` em `frontend/src/materials/`. O fator é exibido por
  manipulação de texto (research R4).
- **Contrato (Princípio II)**: só rotas de `docs/openapi-admin-materials.yaml` (nunca as de
  `/admin/inventory/materials/...`, que são da etapa 9); status não documentado → `unexpected`;
  tipos gerados nunca editados à mão e versionados junto (`npm run api:generate`).
- **Estilos (ADR-024)**: utilitários Tailwind no `className`, sem CSS novo nem cores arbitrárias;
  testes nunca localizam por classe CSS; rode `npm run format` (ordem das classes).
- **Escopo**: não antecipe estoque de materiais, ficha técnica ou custos; sem dependências novas;
  sem refatorações amplas.

## Decisões tomadas no clarify e no analyze

- Navegação: área única "Materiais" — `/materiais` (lista, `?pagina=N&estado=ativo|inativo`),
  `/materiais/[materialId]` (página com conversões) e `/materiais/categorias` (`?pagina=N`).
- Aceite: o painel não envia fatores (o contrato não os aceita do cliente) nem quantidades nesta
  etapa; o aceite se cumpre pela exibição exata dos fatores e pelo analisador
  `parseMaterialQuantityInput` (FR-026, research R5), testado e sem uso em tela. O plano do Admin
  deve registrar esse ajuste (T057) sem marcar a etapa 8 como concluída.
- Branch `feat/materias-primas`.
- Decisões D1–D8 em `decisoes-autonomas.md`: reaproveitar peças do catálogo; rótulos de unidade
  próprios em português; zeros à direita do fator removidos na exibição; analisador com modos
  `positive`/`signed`, zero recusado e ponto ambíguo recusado; teto de 1.000 no índice de
  categorias; `503` como indisponível; `404` na edição do material recarrega índice e material.

## Validação obrigatória

A partir de `frontend/` (Node 24.13.1, conforme `.nvmrc`; já instalado), os comandos do workflow
`.github/workflows/frontend.yml`:

```bash
npm ci
npm run lint
npm run format:check
npm test
npm run api:generate
git ls-files --error-unmatch src/api/generated/identity.ts src/api/generated/catalog.ts src/api/generated/inventory.ts src/api/generated/materials.ts
git diff --exit-code -- src/api/generated
npm run build
```

Observações:
- O arquivo `src/api/generated/materials.ts` é novo e não versionado. Para que o `git ls-files` e
  o `git diff` façam sentido sem commit, use `git add -N frontend/src/api/generated/materials.ts`
  (intent-to-add, não é commit) e registre isso no relatório.
- Também rode o roteiro de `quickstart.md` (T061). Na preparação deste handover o backend local
  respondia `200` em `http://localhost:3000/api/v1/health/ready`. Use-o somente se estiver no ar.
  Não crie bases, não rode migrations nem `bootstrap-owner`, não reinicie o backend e não busque
  senhas em arquivos. Sem credenciais das contas de validação disponíveis no ambiente, registre o
  roteiro manual como **não executado (credenciais ausentes)** no relatório e no plano do Admin, e
  deixe-o para o lojista. Não declare o aceite como validado.

## Limites

- Não saia do escopo de `spec.md`/`tasks.md`.
- Não faça commit, push, nem crie branch; não faça limpeza destrutiva; preserve alterações
  existentes.
- Não remova nem enfraqueça testes; não altere a constituição nem os contratos OpenAPI.
- O bloco `nextjs-agent-rules` de `frontend/AGENTS.md` pode ser recriado pelo `next dev`; não o
  remova.

## Formato do relatório final

1. Número de rodadas de implement/converge e uma linha `Converge rodada N: X tarefas anexadas` por
   rodada.
2. Tarefas concluídas (IDs) e tarefas pendentes com o motivo.
3. Arquivos alterados e criados (agrupados por camada), migrations (esperado: nenhuma).
4. Cada comando de validação executado, com o resultado real da última rodada (número de arquivos
   e de testes do `npm test`, rotas listadas no `build`).
5. Resultado do roteiro de `quickstart.md`, ou o motivo de não ter sido executado.
6. Decisões novas registradas em `decisoes-autonomas.md` (IDs e resumo).
7. Bloqueios externos.
