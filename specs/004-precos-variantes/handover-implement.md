# Handover — implementação da feature 004-precos-variantes (Etapa 6 — Preços)

Você é o agente de implementação. Você **não vê** a conversa que gerou estes artefatos: tudo o que
precisa está aqui e nos arquivos citados. Você é dono de toda a implementação: roda o implement,
valida, roda o converge e repete até convergir.

## Objetivo

Implementar a Etapa 6 do Admin: na página do produto (`/produtos/[produtoId]`), a tabela de
variantes passa a mostrar o preço vigente em BRL de cada variante ("R$ 129,90" ou "Sem preço"), e
quem tem `catalog.products.write` define ou altera o preço de variantes ativas num diálogo próprio.
O valor digitado no formato brasileiro é validado e normalizado por funções puras de texto e chega
à API (`PUT /api/v1/admin/catalog/variants/{variant_id}/price`) como string exata com até duas
casas, sem ponto flutuante; zero exige confirmação. O preço vive num domínio
(`frontend/src/pricing/`) e num slice Redux (`prices`) próprios. Também é verificado o
`.gitignore` da raiz (já criado). Resultado esperado: todas as tarefas de `tasks.md` concluídas,
todos os gates verdes, evidências registradas no plano do Admin.

## Localização

- Raiz do repositório: `/home/will/projetos/fdc/fdc_admin`
- Branch atual: `feat/precos-variantes` (não troque de branch)
- Frontend: `/home/will/projetos/fdc/fdc_admin/frontend` (comandos `npm` rodam daqui)
- `FEATURE_DIR`: `/home/will/projetos/fdc/fdc_admin/specs/004-precos-variantes`
  - `spec.md` — requisitos (FR-001…FR-023, FR-010a), histórias US1–US4, Clarifications
  - `plan.md` — camadas, arquivos alterados, estratégia de testes
  - `tasks.md` — T001…T040 em ordem (marque `[X]` ao concluir)
  - `data-model.md` — tipos, slice `prices`, transições, portas e thunks
  - `contracts/price-gateway.md` — mapeamento HTTP do gateway
  - `contracts/ui-price.md` — textos, rótulos, papéis e comportamento da UI
  - `research.md` — decisões R1–R12 (regras de parse em R3)
  - `quickstart.md` — gates e roteiro manual
  - `decisoes-autonomas.md` — decisões já tomadas; acrescente as suas
- `.specify/feature.json` já aponta para `specs/004-precos-variantes`.

## Comandos speckit

Leia cada arquivo **inteiro** e siga-o à risca (são as instruções dos comandos; scripts em
`.specify/scripts/bash/`, executados a partir da raiz do repositório):

- implement: `/home/will/projetos/fdc/fdc_admin/.claude/skills/speckit-implement/SKILL.md`
- converge: `/home/will/projetos/fdc/fdc_admin/.claude/skills/speckit-converge/SKILL.md`

Não há `.specify/extensions.yml` (nenhum hook). Quando um comando mandar pedir confirmação ao
usuário (por exemplo, checklists incompletos), aplique a regra de Autonomia abaixo: o checklist
`checklists/requirements.md` está 100% completo.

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
cada decisão em `specs/004-precos-variantes/decisoes-autonomas.md` (fase, contexto, opções,
escolha, justificativa; numere a partir de D2). Só encerre sem convergir diante de um bloqueio
externo impossível de contornar (serviço indisponível, credencial ausente, ferramenta que não pode
ser instalada). Nesse caso, faça tudo o que for possível e descreva o bloqueio no relatório.

## Regras do projeto que não podem ser violadas

Fontes: `/home/will/projetos/fdc/fdc_admin/.specify/memory/constitution.md` (v1.3.0),
`/home/will/projetos/fdc/fdc_admin/frontend/AGENTS.md` (leia inteiro antes de começar),
`docs/decisions/ADR-005`, `ADR-004`, `ADR-013` (Redux), `ADR-024` (Tailwind), `ADR-014` (sessão).

- **TDD (Princípio VI, não negociável)**: cada tarefa começa por um teste que falha; confirme a
  falha rodando o teste, implemente o mínimo, rode de novo, refatore com tudo verde. Testes ao lado
  dos módulos (`*.test.ts(x)`, Vitest + Testing Library), localizando elementos por papel/rótulo,
  nunca por classe CSS. É proibido remover, enfraquecer, pular (`.skip`/`.only`) ou desabilitar
  testes ou verificações.
- **Dinheiro (Princípio V)**: valores monetários são sempre `string`; nada de `Number`,
  `parseFloat`, `parseInt`, `toFixed`, `Intl.NumberFormat` ou aritmética sobre preço. Mutação
  nunca é repetida automaticamente; erros não apagam o valor digitado. Produto, variante e preço
  ficam em estados distintos (slice `prices` separado de `variants`).
- **Contratos (Princípio II)**: use só `GET`/`PUT /variants/{id}/price` do contrato
  `docs/openapi-admin-catalog.yaml`, pelo cliente tipado (`createAuthorizedClient<CatalogPaths>`).
  Não edite `frontend/src/api/generated/*` nem os contratos; `npm run api:generate` não pode gerar
  diff. Não presuma status não documentados (`429` → `unexpected`, decisão D1).
- **Tenant (Princípio III)**: o slice `prices` reage a `tenantContextReset` e `sessionEnded`;
  thunks usam `settle` (descarta respostas de contexto antigo) e `requestScope.signal()`.
- **Credenciais (Princípio IV)**: nenhum `console.*`, nenhum token/cabeçalho em logs ou testes.
- **Arquitetura (Princípio VIII / AGENTS.md)**: domínio sem React/Next/Redux/HTTP; gateway que
  nunca lança; slices com `createSlice`, registrados em `combineSlices` em
  `frontend/src/store/store.ts`; componentes usam só `useAppDispatch`/`useAppSelector`/
  `useAppStore`; nada de store global nem persistência.
- **Estilos (ADR-024)**: utilitários Tailwind no `className` com os tokens existentes; reutilize
  `frontend/src/shared/ui/styles.ts` e `frontend/src/catalog/ui/catalogStyles.ts`; combinação nova
  reutilizada vai para `frontend/src/pricing/ui/priceStyles.ts`; nada de CSS por componente nem
  valores arbitrários de cor; rode `npm run format` (ordem de classes pelo plugin do Prettier).
- **Next.js 16**: esta versão tem mudanças incompatíveis; se precisar tocar em algo específico do
  Next, leia antes o guia em `frontend/node_modules/next/dist/docs/`. A feature não deve exigir
  rota, layout ou config nova.
- **Escopo (Princípio VII)**: não antecipe estoque (etapa 7), custo/margem (etapa 12), listas de
  preço, preço na lista de produtos nem preço no formulário de variante; nenhuma dependência nova.
- **Padrões a imitar**: `frontend/src/catalog/` inteiro (especialmente
  `infrastructure/httpVariantGateway.ts` + teste, `application/variantThunks.ts`,
  `state/variantsSlice.ts`, `ui/VariantFormDialog.tsx`, `ui/ProductVariantsSection.tsx`,
  `ui/testing/renderProducts.tsx`, `ui/testing/twoStores.tsx`, `ui/productMessages.ts`).
  Os testes existentes da página do produto dependem dos auxiliares de teste: T016 deve injetar o
  fake de preço por padrão para que nenhum teste existente faça HTTP real.

## Decisões do clarify (2026-12-18)

- Preço editado num **diálogo próprio** ("Definir preço"/"Alterar preço"), a partir de uma coluna
  "Preço" na tabela de variantes; não no formulário de SKU/opções nem inline.
- **Formato BR completo**: aceita "129,90", "129.90", "1.234,56", prefixo "R$"; ponto seguido de
  exatamente três dígitos ("1.234") é milhar (regras completas em research.md R3).
- **Zero com confirmação** explícita ("A variante ficará com preço R$ 0,00.") antes do envio.

## Restrições que surgiram no plan/analyze

- D1: `429` e qualquer status não documentado no preço → `unexpected` (resultado incerto, sem
  reenvio); nada de tipo de erro `rate_limited`.
- `404` na consulta = "Sem preço" (convertido no thunk, research R4); `404` na gravação fecha o
  diálogo, anuncia "Esta variante não está mais disponível." e recarrega a lista.
- Após `204`, a linha mostra o **valor enviado**, sem nova consulta (FR-012).
- Ação de preço só em variante **ativa**, com situação `priced`/`missing`, e com
  `catalog.products.write`; variantes arquivadas mostram o preço sem ação.
- `loadVariantPage.pending` limpa o slice `prices` (troca de produto/página/recarga).
- Não marque a etapa 6 como concluída na tabela "Etapas" de `docs/frontend_admin_plano.md`; só
  acrescente "### Evidências da etapa 6" (T040). O aceite é do lojista.

## Validação obrigatória

A partir de `/home/will/projetos/fdc/fdc_admin/frontend` (iguais ao workflow
`.github/workflows/frontend.yml`):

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

E, a partir da raiz: `git status --short` (sem `node_modules/`, `.vite/`, `.vitest-cache/`,
`.next/`, `*.tsbuildinfo`) e `git ls-files -ci --exclude-standard` (saída vazia).

Roteiro manual (T039): só se o backend local já estiver rodando em `http://localhost:3000`
(`curl -s http://localhost:3000/api/v1/health/ready`) e houver credenciais de teste disponíveis
sem pedir ao usuário. Nunca execute bootstrap, migrations em base compartilhada nem crie
credenciais. Se não for possível, registre como bloqueio externo e siga.

## Limites

- Não saia do escopo do spec/`tasks.md`.
- **Não faça commit, push, nem crie ou troque de branch.** Não execute limpeza destrutiva
  (`git clean`, `git reset --hard`, `git checkout -- .`, remover pastas fora de artefatos de build).
- Preserve as alterações já existentes na árvore (`.gitignore` da raiz e os artefatos em
  `specs/004-precos-variantes/`).
- Não remova nem enfraqueça testes; não altere a constituição; não edite tipos gerados nem
  contratos.

## Formato do relatório final

1. Número de rodadas de implement/converge (uma linha `Converge rodada N: X tarefas anexadas` por
   rodada).
2. Tarefas concluídas (IDs).
3. Tarefas pendentes e o motivo.
4. Arquivos criados e alterados (caminhos).
5. Migrations: nenhuma esperada (frontend) — confirme.
6. Cada comando de validação executado na última rodada, com o resultado real (passou/falhou,
   contagem de arquivos e testes do Vitest, avisos relevantes).
7. Decisões registradas em `decisoes-autonomas.md` (IDs e resumo).
8. Bloqueios externos (por exemplo, roteiro manual sem backend).
