# Implementation Plan: Categorias do catálogo — listagem, criação, edição com categoria pai e exclusão

**Branch**: `002-categorias-catalogo` (sugerida; não criada) | **Date**: 2026-12-15 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/002-categorias-catalogo/spec.md`

## Summary

Entregar a Etapa 4 do [plano do Admin](../../docs/frontend_admin_plano.md): área "Categorias"
com listagem paginada pela URL, criação e edição em diálogo (nome, slug, categoria pai com
filtro) e exclusão com confirmação (Clarifications 2026-12-15), tratando hierarquia, conflitos,
validações, permissões, resultado incerto e troca de loja conforme a API.

Abordagem técnica: novo domínio `src/catalog/` nas mesmas camadas de `src/identity/` — domínio
puro (paginação, hierarquia, rascunho), porta `CategoryGateway` com implementação HTTP sobre
`createAuthorizedClient`, thunks com descarte por `tenantContextVersion`/`RequestScope`, slice
`categories` (página + índice de até 1.000 categorias) que reage a `tenantContextReset` e
`sessionEnded`, e Client Components na rota `(painel)/categorias`. Formulário em estado local
integrado ao `UnsavedChanges` da Etapa 3. Desenvolvimento em TDD. Decisões em
[research.md](research.md).

## Technical Context

**Language/Version**: TypeScript 5.9 (strict), Node 24.13.1 (`.nvmrc`)

**Primary Dependencies**: Next.js 16.5 (App Router), React 19.3, Redux Toolkit 2.16 +
react-redux 9.3, openapi-fetch 0.17 (tipos via openapi-typescript 7.13), lucide-react. Nenhuma
dependência nova.

**Storage**: nenhum persistente; dados de categorias somente em memória, por loja (ADR-013).

**Testing**: Vitest 5.1 — ambiente `node` para domínio, gateway, thunks, slice e selectors;
`jsdom` por arquivo para componentes, com Testing Library e `next/navigation` simulado.
Integração real pelo [quickstart](quickstart.md).

**Target Platform**: navegadores modernos (desktop e móvel), mesmo site da API (ADR-014).

**Project Type**: aplicação web (frontend administrativo) consumindo a API REST do repositório
irmão.

**Performance Goals**: criar uma categoria (com ou sem pai) em < 1 min (SC-001); no máximo 10
consultas para montar o índice (teto de 1.000); página com 25 itens.

**Constraints**: backend é autoridade (ciclo, slug, permissões); sem repetição automática de
mutações; sem dados da loja anterior após a troca; sem rolagem horizontal a 320 px; nada de
tokens em logs; contrato de catálogo inalterado.

**Scale/Scope**: 1 rota (`/categorias`), ~7 componentes + `Dialog` compartilhado, 1 slice, 5
thunks, 1 gateway; até 1.000 categorias por loja para opções de pai.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Princípio / Seção | Como o plano atende | Status |
|-------------------|---------------------|--------|
| I. Backend como autoridade | Ciclo, slug, existência e permissão decididos pelo servidor; filtro de descendentes e ocultação de ações só orientam; `409`/`422`/`404`/`403`/`503` tratados como definitivos (R5–R7, R11) | ✅ |
| II. Contratos OpenAPI | Gateway sobre o cliente gerado de `openapi-admin-catalog.yaml`; contrato não alterado; lacunas (`503` não documentado, `404`/`422` ambíguos) registradas sem presumir endpoints (research, "Lacunas") | ✅ |
| III. Isolamento de tenant | Slice reseta em `tenantContextReset`/`sessionEnded`; thunks descartam por versão e `RequestScope`; página volta a 1 na troca; `404` sem revelar outra loja (R3, R9) | ✅ |
| IV. Credenciais e dados | Bearer do `CredentialStore` em memória; sem `credentials: 'include'` no catálogo; gateway não registra nada; quickstart verifica console | ✅ |
| V. Integridade de dados | Sem dinheiro nem estoque nesta etapa; mutações nunca repetidas automaticamente, resultado incerto avisado; `409`/`422`/`503` sem perda de dados (R7) | ✅ |
| VI. Testes primeiro | Ordem TDD por camada; cobre permissões, troca de loja, erros por operação, carregamento, lista vazia, fim da paginação; quickstart com backend local (R13) | ✅ |
| VII. Escopo e simplicidade | Exclusão incluída por decisão registrada na spec (Clarifications Q1) com atualização do plano do Admin; associação a produtos fica na Etapa 5; sem dependências novas; `Dialog` compartilhado justificado por 2 usos concretos | ✅ |
| VIII. TDD, DDD, Clean Architecture, SOLID, Redux | Domínio puro em `src/catalog/domain`; thunks dependem da porta; slice por domínio via `combineSlices`; formulário local; URL dona da página; API fora dos reducers | ✅ |
| Restrições técnicas | Next 16 consultado (`useSearchParams` + `Suspense`, `router.push`/`replace` com `scroll: false`); `makeStore` por instância; guias RTK instalados (`design-state-ownership`) | ✅ |
| Fluxo e gates | Gates da CI no quickstart; sem commit/push/branch sem pedido | ✅ |

**Resultado pré-pesquisa**: aprovado, sem violações.
**Re-check pós-design (Fase 1)**: aprovado. O desenho manteve o domínio sem framework, a porta
como única dependência dos thunks, a URL como dona da paginação e o descarte de contexto
reutilizado da Etapa 3; nenhuma entrada em Complexity Tracking.

## Project Structure

### Documentation (this feature)

```text
specs/002-categorias-catalogo/
├── plan.md              # Este arquivo
├── research.md          # Fase 0
├── data-model.md        # Fase 1
├── quickstart.md        # Fase 1
├── contracts/
│   ├── category-gateway.md
│   ├── categories-state.md
│   └── ui-routes.md
├── checklists/
│   └── requirements.md
└── tasks.md             # Fase 2 (/speckit-tasks — não criado aqui)
```

### Source Code (repository root)

```text
frontend/
├── src/
│   ├── api/
│   │   ├── client.ts                       # existente (createAuthorizedClient), sem mudança
│   │   └── generated/catalog.ts            # gerado, não editar
│   ├── catalog/
│   │   ├── domain/                         # puro: sem React/Next/Redux/HTTP
│   │   │   ├── category.ts                 # Category, CategoryDraft, CatalogError, validação, toCreateInput/toUpdateInput, isDraftDirty
│   │   │   ├── categoryHierarchy.ts        # descendantIds, parentOptions, filterParentOptions, parentLabel
│   │   │   ├── categoryPagination.ts       # parsePageParam, pageOffset, hasNextPage, pageAfterDelete, constantes
│   │   │   └── *.test.ts
│   │   ├── application/
│   │   │   ├── ports.ts                    # CategoryGateway, CategoryInput, CatalogDeps, Result
│   │   │   ├── categoryThunks.ts           # loadCategoryPage, loadCategoryIndex, create/update/deleteCategory
│   │   │   ├── categoryThunks.test.ts
│   │   │   └── testing/fakeCategoryGateway.ts
│   │   ├── infrastructure/
│   │   │   ├── httpCategoryGateway.ts
│   │   │   └── httpCategoryGateway.test.ts
│   │   ├── state/
│   │   │   ├── categoriesSlice.ts
│   │   │   ├── categorySelectors.ts
│   │   │   └── *.test.ts
│   │   └── ui/
│   │       ├── CategoriesScreen.tsx
│   │       ├── CategoryTable.tsx
│   │       ├── CategoryPagination.tsx
│   │       ├── CategoryFormDialog.tsx
│   │       ├── ParentCategoryField.tsx
│   │       ├── DeleteCategoryDialog.tsx
│   │       ├── categoryMessages.ts         # textos por operação/erro (puro)
│   │       └── *.test.tsx / *.test.ts      # @vitest-environment jsdom nos componentes
│   ├── shared/ui/
│   │   ├── Dialog.tsx                      # modal acessível reutilizável
│   │   └── Dialog.test.tsx
│   ├── identity/domain/navigation.ts       # + área "Categorias" (catalog.products.read)
│   ├── identity/ui/AdminShell.tsx          # + ícone FolderTree
│   ├── store/store.ts                      # + categoriesSlice no combineSlices; StoreDeps += CatalogDeps
│   ├── test/renderWithStore.tsx            # aceita gateway de categorias falso (via deps)
│   ├── App.css                             # estilos de tabela, paginação e campos do diálogo
│   └── app/(painel)/categorias/page.tsx    # Suspense + CategoriesScreen
docs/
└── frontend_admin_plano.md                 # Etapa 4 atualizada (exclusão) e evidências ao concluir
```

**Structure Decision**: aplicação web única em `frontend/`, com o novo domínio `src/catalog/`
nas camadas do Princípio VIII; `src/store/` continua como ponto de composição (slices e
dependências injetadas); `src/shared/ui/` recebe apenas o `Dialog`, usado por dois diálogos
desta etapa.

## Ordem de implementação (orientativa para `/speckit-tasks`)

1. **Fundação** (TDD): domínio (`categoryPagination`, `category`, `categoryHierarchy`), porta,
   gateway HTTP com fetch falso, gateway falso de teste, slice/selectors, thunks, composição no
   `makeStore`, `Dialog` compartilhado e `categoryMessages`.
2. **História 1 (P1) – Consultar**: área na navegação, rota, `CategoriesScreen` com permissão,
   estados, `CategoryTable`, `CategoryPagination` e URL.
3. **História 2 (P1) – Criar**: `CategoryFormDialog` em modo criação, `ParentCategoryField`,
   erros de campo, envio único, resultado incerto, recargas.
4. **História 3 (P2) – Editar**: modo edição, exclusão de descendentes, pai sempre enviado,
   slug mantido, `404` ambíguo, `422` com pai alterado.
5. **História 4 (P2) – Leitura e troca de loja**: ausência de ações, `403`, descarte na troca,
   confirmação de descarte, `401`.
6. **História 5 (P3) – Excluir**: `DeleteCategoryDialog`, `409`, `404`, página anterior,
   resultado incerto.
7. **Polimento**: 320 px, acessibilidade, gates da CI, roteiro do quickstart, atualização do
   plano do Admin.

## Complexity Tracking

Sem violações da constituição; nenhuma justificativa necessária.
