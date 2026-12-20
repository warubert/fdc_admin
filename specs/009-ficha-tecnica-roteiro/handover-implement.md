# Handover — implementação da Etapa 11 (Ficha técnica e roteiro)

Você é o agente de implementação desta feature e não tem acesso à conversa que a especificou.
Este documento é autossuficiente. Responda e registre tudo em português do Brasil.

## Objetivo

Implementar no frontend administrativo a ficha técnica e o roteiro por variante. Cada variante da
página do produto ganha o link "Ficha técnica", que leva a
`/produtos/{produtoId}/variantes/{varianteId}/ficha-tecnica`, com a versão vigente destacada e a
lista paginada de versões. Cada versão tem página própria em `.../ficha-tecnica/{versaoId}`, com
itens (material, tipo, quantidade, unidade, perda planejada) e operações (sequência, nome, centro
de trabalho, máquina, preparação, tempo por unidade).

No rascunho, diálogos incluem, editam e removem itens e operações e editam a observação. Cada
confirmação salva na hora o conteúdo inteiro com o número de edição (`revision`). Também é
preciso implementar:

- criar rascunho vazio, revisão ou cópia de qualquer versão de outra variante, com
  `Idempotency-Key` por intenção;
- aprovar, tornar obsoleta e excluir rascunho;
- recusas do servidor exibidas com mensagens próprias, e a referência inativa com a mensagem da
  API.

Resultado esperado: todas as tarefas de `tasks.md` concluídas por TDD, `speckit converge`
reportando **Converged** e todos os gates verdes.

## Localização

- Raiz do repositório: `/home/will/projetos/fdc/fdc_admin` (frontend em `frontend/`)
- Branch atual: `feat/ficha-tecnica-roteiro` (já criada a partir da `main` `c86c720`; não crie outra)
- `FEATURE_DIR`: `specs/009-ficha-tecnica-roteiro/` (registrado em `.specify/feature.json`)
- Artefatos em `FEATURE_DIR`: `spec.md`, `plan.md`, `tasks.md`, `research.md`, `data-model.md`,
  `contracts/engineering-gateway.md`, `contracts/ui-engineering.md`, `quickstart.md`,
  `decisoes-autonomas.md`, `checklists/requirements.md`
- Contrato da API: `docs/openapi-admin-engineering.yaml` (v1.0.0; **não alterar**). Contratos já
  usados e reaproveitados: `docs/openapi-admin-materials.yaml`, `docs/openapi-admin-resources.yaml`,
  `docs/openapi-admin-catalog.yaml`.
- ADR do domínio: `docs/decisions/ADR-021-engenharia-do-produto.md`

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
coerente com a documentação, a constituição, os ADRs, o spec e as decisões existentes. Registre
cada decisão em `specs/009-ficha-tecnica-roteiro/decisoes-autonomas.md`, continuando a numeração
(D8, D9, …) no formato existente: fase, contexto, opções, escolha e justificativa.

Só encerre sem convergir diante de um bloqueio externo impossível de contornar (serviço
indisponível, credencial ausente, ferramenta que não pode ser instalada). Nesse caso, faça tudo o
que for possível e descreva o bloqueio no relatório.

## Regras do projeto que não podem ser violadas

Fontes: `.specify/memory/constitution.md` (v1.3.0), `frontend/AGENTS.md` (e `frontend/CLAUDE.md`),
`docs/frontend_admin_plano.md` ("Regras importantes"), ADR-013 (Redux), ADR-014 (sessão),
ADR-021 (engenharia) e ADR-024 (Tailwind).

- **TDD (não negociável)**: para cada comportamento, escreva o teste primeiro, rode e confirme que
  falha, implemente o mínimo e rode de novo. Os testes ficam ao lado dos módulos (Vitest + Testing
  Library) e localizam por papel, rótulo ou texto, nunca por classe CSS. Nunca remova, enfraqueça
  ou desabilite testes ou verificações.
- **Next.js 16 tem mudanças incompatíveis**: antes de escrever rotas, leia o guia relevante em
  `frontend/node_modules/next/dist/docs/`. Siga o padrão da rota de estoque da variante
  (`frontend/src/app/(painel)/produtos/[produtoId]/variantes/[varianteId]/estoque/page.tsx` e
  `frontend/src/inventory/ui/VariantStockScreen.tsx`).
- **Arquitetura**: crie o domínio novo `frontend/src/engineering/` com estas pastas:
  - `domain/`: puro, sem React, Redux, Next ou HTTP;
  - `application/`: portas e thunks sobre `catalogThunkCreator<Deps, EngineeringError>` + `settle`;
  - `infrastructure/`: gateway sobre o cliente tipado `openapi-fetch` gerado;
  - `state/`: slices `createSlice` e selectors puros;
  - `ui/`.

  Use `frontend/src/resources/` e `frontend/src/materialStock/` como referência. Componentes usam
  só `useAppDispatch`, `useAppSelector` e `useAppStore`. Reaproveite as portas existentes
  `MaterialGateway`, `WorkCenterGateway`, `MachineGateway`, `ProductGateway` e `VariantGateway`,
  sem mudar seus contratos.

- **Redux**: um store por sessão (`makeStore`), só em memória e sem persistência. Os slices
  `specifications` e `specificationReferences` são limpos em `tenantContextReset` e
  `sessionEnded`. Estado de diálogo, incluindo a intenção de criação, fica no componente. Antes de
  criar slices, consulte `frontend/node_modules/@reduxjs/toolkit/skills/` (guias citados no
  AGENTS.md).
- **Contratos**: tipos em `frontend/src/api/generated` só por `npm run api:generate`, nunca à mão.
  Não presuma endpoints, status ou códigos fora do contrato:
  - código refinado aceito só se documentado naquela operação; desconhecido vira
    `conflict`/`validation`;
  - `429` e status não documentados viram `unexpected`.
- **Tenant**: a troca de loja descarta dados e respostas pendentes (`settle` + versão de
  contexto). Respostas `401`, `403` e `404` não revelam dados de outra loja. As duas páginas
  voltam a `/produtos` após a troca.
- **Dados**: quantidade e minutos com até 6 casas e perda com até 4 casas, sempre como texto
  decimal exato.
  - Entrada por `parseDecimalInput` (`frontend/src/shared/domain/decimalInput.ts`, com
    `dotThreeDigits: 'ambiguous'`).
  - Exibição por `formatDecimalText`; validação de resposta por `isDecimalText`.
  - Proibido usar `Number(`, `parseFloat`, `parseInt`, `toFixed` ou `Intl.NumberFormat` em
    `frontend/src/engineering`.
  - A necessidade bruta e a quantidade-base são sempre as do servidor; nunca as envie.
- **Idempotência**: uma `Idempotency-Key` por intenção de criação de versão.
  - Nova tentativa com os mesmos dados reutiliza a chave e o corpo; dados alterados geram chave
    nova.
  - `idempotency_key_reused` descarta a chave.
  - Salvar (`PUT`) e aprovar não têm chave e nunca são repetidos: resultado incerto ou
    `stale_revision` oferecem "Recarregar versão".
  - Nenhuma escrita é repetida automaticamente, nem após `401`.
- **Privacidade**: nenhum `console` em `frontend/src/engineering`. Nunca registre tokens, senhas
  ou cabeçalhos `Authorization`. Autores das versões (IDs de usuário) não são exibidos.
- **Estilos**: Tailwind v4 por utilitários e tokens existentes. Reutilize
  `frontend/src/shared/ui/styles.ts` e os estilos de catálogo e recursos. Mantenha as classes
  ordenadas pelo `prettier-plugin-tailwindcss` (`npm run format`). Tabelas com `data-label` em
  todas as células; 320 px sem rolagem horizontal.
- **Escopo**: só o que está em `spec.md` e `tasks.md`. Fica de fora custo estimado ou padrão
  (etapa 12), ordens de produção (etapa 13) e dados de equipe. Nenhuma dependência nova. Nenhum
  fluxo existente (preço, estoque, ativação) passa a exigir ficha.

## Decisões do clarify (spec.md › Clarifications)

- Branch `feat/ficha-tecnica-roteiro`; sem commit nem push.
- Edição por diálogos que salvam na hora: cada confirmação envia o conteúdo inteiro (o salvo mais
  a mudança) com o `revision` lido. Não há alterações pendentes na tela, e aprovar usa sempre o
  conteúdo salvo. Se a gravação for recusada ou falhar, o diálogo continua aberto com os dados
  digitados.
- Rota própria por versão: a página da ficha (vigente + lista) e a página da versão (conteúdo +
  ações) são separadas.
- Cópia de **qualquer** versão (rascunho, aprovada ou obsoleta) de outra variante da loja, em três
  passos: produto → variante → versão, com a vigente destacada no topo.
- Tabela de variantes com **só** o link "Ficha técnica", sem consulta extra por variante.

## Restrições surgidas no plan e no analyze (decisoes-autonomas.md D1–D7)

- D1: `429` vira `unexpected`.
- D2: índices próprios de materiais, centros e máquinas no slice `specificationReferences`, com
  páginas de 100 e teto de 1.000, pelos gateways existentes. Conversões vêm de
  `MaterialGateway.get` sob demanda.
- D3: salvar e aprovar sem "Tentar de novo"; só "Recarregar versão".
- D4: autores não exibidos.
- D5: material identificado pelo nome (não tem código); centro e máquina por código e nome.
- D6: o rascunho aberto é detectado pela página de versões carregada; fora dela, vale a recusa
  `draft_already_exists`. A página da versão também identifica a variante e carrega a primeira
  página de versões.
- Arquivo gerado novo: use `git add -N frontend/src/api/generated/engineering.ts` (só intenção de
  adicionar, sem commit), para tornar verificável o gate `git ls-files --error-unmatch`, como na
  etapa 10.
- Roteiro manual (T081): só se o backend local puder ser usado. Credenciais e ambiente ficam fora
  do repositório:
  - contas: `/tmp/claude-1000/s/434201998448/scratchpad/val10/contas.json`;
  - ambiente: `.../val10/backend.env`;
  - para subir: `docker compose start` e `set -a; . backend.env; cargo run` em
    `../fdc_backend`, base `fdc_admin_stage3`;
  - Playwright: `playwright-core` em `/tmp/claude-1000/s/434201998448/scratchpad/pw`, com
    `channel: 'chrome'`.

  Nunca imprima nem grave as credenciais, nunca execute `bootstrap-owner` e não crie bases. Se os
  arquivos não existirem ou o backend não responder em
  `http://localhost:3000/api/v1/health/ready`, registre o roteiro como pendente para o aceite.
  Crie os dados com o sufixo `QA<5 dígitos>`. Pare só os processos que você iniciou.

## Validação obrigatória (a partir de `frontend/`, Node de `.nvmrc`)

```bash
npm ci --dry-run          # não apague node_modules; use npm ci de verdade só se faltar dependência
npm run lint
npm run format:check
npm test
npm run api:generate
git ls-files --error-unmatch src/api/generated/identity.ts src/api/generated/catalog.ts src/api/generated/inventory.ts src/api/generated/materials.ts src/api/generated/resources.ts src/api/generated/engineering.ts
git diff --exit-code -- src/api/generated
npm run build             # deve listar .../variantes/[varianteId]/ficha-tecnica e .../ficha-tecnica/[versaoId]
```

Também: `grep -rnE "console\.|Number\(|parseFloat|parseInt|toFixed|Intl\.NumberFormat" src/engineering`
sem ocorrências fora de arquivos de teste.

## Limites

- Não sair do escopo de `spec.md` e `tasks.md`.
- Não fazer commit, push nem criar branch. Não executar limpeza destrutiva; preservar alterações
  existentes. O único comando de staging permitido é o `git add -N` acima.
- Não remover nem enfraquecer testes. Não alterar a constituição nem os contratos OpenAPI.
- Não marcar a etapa 11 como concluída no plano do Admin; só registrar as evidências.

## Formato do relatório final

1. Número de rodadas de implement/converge e uma linha por rodada (`Converge rodada N: X tarefas anexadas`).
2. Tarefas concluídas (IDs) e tarefas pendentes com o motivo.
3. Arquivos criados e alterados (agrupados por camada) e migrations (esperado: nenhuma).
4. Cada comando de validação executado na última rodada, com o resultado real: contagem de
   arquivos e testes do `npm test`, rotas do build e saída dos `git` de verificação. Inclua o
   resultado por linha do roteiro manual, se executado.
5. Decisões registradas em `decisoes-autonomas.md` (IDs e uma linha cada).
6. Bloqueios externos (por exemplo, backend local indisponível para T081).
