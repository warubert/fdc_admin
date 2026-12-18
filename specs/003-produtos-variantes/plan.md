# Implementation Plan: Produtos e variantes — listagem, rascunho, edição, variantes, ativação e arquivamento

**Branch**: `003-produtos-variantes` (sugerida; não criada) | **Date**: 2026-12-15 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/003-produtos-variantes/spec.md`

## Summary

Entregar a Etapa 5 do [plano do Admin](../../docs/frontend_admin_plano.md):
- área "Produtos" com lista paginada e filtro por estado no endereço;
- criação em rascunho e edição de nome e slug;
- página própria do produto (`/produtos/{id}`) com variantes (SKU e opções livres, criação,
  edição sem perda de opções e arquivamento);
- ativação, arquivamento e reativação com confirmação;
- associação de categorias com substituição completa.

Inclui a correção da Etapa 4 (História 7): as listas respeitam o deslocamento máximo de 10.000
itens do backend.

Abordagem técnica: mesmas camadas do domínio `src/catalog/` da Etapa 4.
- **Domínio puro**: produto, variante, opções, transições de estado, associação de categorias,
  paginação comum com o limite.
- **Portas**: `ProductGateway` e `VariantGateway`, com implementações HTTP sobre o cliente
  gerado da v1.2.0 (ADR-016 do backend: consulta individual, leitura das categorias e códigos
  refinados de conflito).
- **Thunks**: usam o `settle` extraído da Etapa 4.
- **Slices**: `products` e `variants`, distintos, que reagem a `tenantContextReset` e
  `sessionEnded`.
- **Telas**: Client Components nas rotas `(painel)/produtos` e `(painel)/produtos/[produtoId]`.

Formulários ficam em estado local integrado ao `UnsavedChanges`. Desenvolvimento em TDD. As
decisões estão em [research.md](research.md).

## Technical Context

**Language/Version**: TypeScript 5.9 (strict), Node 24.13.1 (`.nvmrc`)

**Primary Dependencies**: Next.js 16.5 (App Router; `useParams`, `useSearchParams`), React 19.3,
Redux Toolkit 2.16 + react-redux 9.3, openapi-fetch 0.17 (tipos via openapi-typescript 7.13),
Tailwind CSS v4 (ADR-017), lucide-react. Nenhuma dependência nova.

**Storage**: nenhum persistente; produtos, variantes e associações somente em memória, por loja
(ADR-013).

**Testing**: Vitest 5.1, com ambiente `node` para domínio, gateways, thunks, slices e
selectors. Componentes usam `jsdom` por arquivo, com Testing Library e `next/navigation`
simulado (`useParams`, `useSearchParams`, `useRouter`). A integração real segue o
[quickstart](quickstart.md).

**Target Platform**: navegadores modernos (desktop e móvel), no mesmo site da API (ADR-014).

**Project Type**: aplicação web (frontend administrativo) consumindo a API REST do repositório
irmão.

**Performance Goals**: criar produto e primeira variante com duas opções em < 2 min (SC-001).
A página do produto faz 3 consultas paralelas (produto, variantes, categorias) e mais até 10
para o índice de categorias, apenas ao editar as associações. Páginas de 25 itens.

**Constraints**:
- o backend é a autoridade sobre estados, SKU, slug, combinação e permissões;
- sem repetição automática de mutações e sem dados da loja anterior após a troca;
- edição de variante sempre com o conjunto completo de opções, e substituição de categorias
  sempre com a lista completa;
- deslocamento de lista ≤ 10.000;
- sem rolagem horizontal a 320 px e nada de tokens em logs.

**Scale/Scope**: 2 rotas novas e 1 alterada, cerca de 13 componentes, 2 slices, 12 thunks e 2
gateways. A refatoração na Etapa 4 se limita a `catalogThunk.ts`, `listPagination.ts` e
`ListPagination`.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Princípio / Seção | Como o plano atende | Status |
|-------------------|---------------------|--------|
| I. Backend como autoridade | Ativação, arquivamento, SKU, combinação, slug e permissões são decididos pelo servidor. A orientação de "variante ativa obrigatória" não bloqueia o envio, e as transições oferecidas só orientam. `409`, `422`, `404`, `403` e `503` são definitivos (R7, R13) | ✅ |
| II. Contratos OpenAPI | Gateways sobre os tipos gerados da v1.2.0, copiada do backend e regenerada. Os endpoints novos vieram de pedido ao backend e não foram presumidos. As lacunas estão registradas em research. O ajuste local no YAML de identidade está registrado até a correção na origem | ✅ |
| III. Isolamento de tenant | Os slices resetam em `tenantContextReset` e `sessionEnded`. Os thunks descartam respostas por versão e `RequestScope`. Na troca de loja, a página do produto volta à lista e a lista volta à página 1 sem filtro. `404` não revela outra loja (R3, R9) | ✅ |
| IV. Credenciais e dados | Bearer em memória, sem `credentials: 'include'` no catálogo e gateways sem logs. O quickstart verifica o console | ✅ |
| V. Integridade de dados | Produto, variante e associação ficam em tipos, portas e slices distintos. Opções e categorias nunca são removidas por omissão. Mutações não se repetem, e o resultado incerto é avisado. Sem dinheiro nem estoque nesta etapa | ✅ |
| VI. Testes primeiro | Ordem TDD por camada, com cobertura de permissões, troca de loja (lista e página do produto), erros por operação, carregamento, listas vazias, limite de deslocamento, endereço inválido e envio duplo. A suíte da Etapa 4 continua verde após as extrações, e o quickstart usa o backend local (R16) | ✅ |
| VII. Escopo e simplicidade | A História 7 (correção da Etapa 4) e a História 6 estão no escopo por decisões registradas na spec. Preço, estoque e vitrine ficam fora. Sem dependências novas. As extrações (`catalogThunk`, `listPagination`, `ListPagination`) atendem a 2 usos concretos | ✅ |
| VIII. TDD, DDD, Clean Architecture, SOLID, Redux | Domínio puro em `src/catalog/domain`. Thunks dependem só das portas, separadas por agregado (ISP). Um slice por conceito, formulários locais, URL dona da navegação e API fora dos reducers | ✅ |
| Restrições técnicas | Docs do Next 16 consultadas (`useParams` em Client Component; `Suspense` mantido). `makeStore` por instância. Guias do RTK instalados (`design-state-ownership`). Tailwind com tokens e módulos de estilo existentes | ✅ |
| Fluxo e gates | Gates da CI no quickstart. Sem commit, push ou branch sem pedido. Evidências registradas no plano do Admin ao concluir | ✅ |

**Resultado pré-pesquisa**: aprovado, sem violações.

**Re-check pós-design (Fase 1)**: aprovado. O desenho manteve:
- domínio sem framework;
- portas como única dependência dos thunks;
- produto e variante em slices distintos;
- URL como dona de página, filtro e produto aberto;
- descarte de contexto reaproveitado da Etapa 3.

As refatorações na Etapa 4 são extrações sem mudança de comportamento, protegidas pela suíte
existente. Nenhuma entrada em Complexity Tracking.

## Project Structure

### Documentation (this feature)

```text
specs/003-produtos-variantes/
├── plan.md              # Este arquivo
├── research.md          # Fase 0
├── data-model.md        # Fase 1
├── quickstart.md        # Fase 1
├── contracts/
│   ├── product-gateways.md
│   ├── products-state.md
│   └── ui-routes.md
├── checklists/
│   └── requirements.md
└── tasks.md             # Fase 2 (/speckit-tasks — não criado aqui)
```

### Source Code (repository root)

```text
docs/
├── openapi-admin-*.yaml                  # v1.2.0 copiados do backend (feito)
├── decisions/ADR-015…017                 # 015/016 do backend; 017 = Tailwind (renumerado)
└── frontend_admin_plano.md               # Etapa 5 (inclui correção da Etapa 4) e evidências ao concluir
frontend/
├── src/
│   ├── api/generated/catalog.ts          # regenerado (v1.2.0), não editar
│   ├── catalog/
│   │   ├── domain/                       # puro
│   │   │   ├── category.ts               # + CatalogError.reason (opcional)
│   │   │   ├── listPagination.ts         # novo: limite de deslocamento, parsePageParam, hasNextPage
│   │   │   ├── categoryPagination.ts     # delega a listPagination; hasNextPage com limite (FR-031)
│   │   │   ├── product.ts                # Product, ProductDraft, validação, inputs, transições
│   │   │   ├── productPagination.ts      # PRODUCT_PAGE_SIZE, parseStatusParam, productsHref
│   │   │   ├── variant.ts                # Variant, VariantDraft, validação de linhas, input completo, sugestões
│   │   │   ├── productCategories.ts      # seleção, escolhas (índice ∪ associadas), filtro, envio
│   │   │   └── *.test.ts
│   │   ├── application/
│   │   │   ├── ports.ts                  # + ProductGateway, VariantGateway; CatalogDeps ampliado
│   │   │   ├── catalogThunk.ts           # extraído: createCatalogThunk, settle, descarte
│   │   │   ├── categoryThunks.ts         # passa a usar catalogThunk (sem mudança de comportamento)
│   │   │   ├── productThunks.ts          # lista, produto, mutações, categorias do produto
│   │   │   ├── variantThunks.ts
│   │   │   ├── *.test.ts
│   │   │   └── testing/fakeProductGateway.ts, fakeVariantGateway.ts
│   │   ├── infrastructure/
│   │   │   ├── httpProductGateway.ts (+ test)
│   │   │   └── httpVariantGateway.ts (+ test)
│   │   ├── state/
│   │   │   ├── productsSlice.ts, variantsSlice.ts
│   │   │   ├── productSelectors.ts, variantSelectors.ts
│   │   │   └── *.test.ts
│   │   └── ui/
│   │       ├── ListPagination.tsx        # comum; CategoryPagination passa a usá-lo
│   │       ├── CategoriesScreen.tsx      # História 7: página além do limite sem consulta
│   │       ├── ProductsScreen.tsx, ProductTable.tsx, ProductStatusFilter.tsx
│   │       ├── ProductFormDialog.tsx
│   │       ├── ProductDetailScreen.tsx, ProductHeader.tsx, ProductStatusDialog.tsx
│   │       ├── VariantTable.tsx, VariantFormDialog.tsx, ArchiveVariantDialog.tsx
│   │       ├── ProductCategoriesSection.tsx, ProductCategoriesDialog.tsx
│   │       ├── productMessages.ts, variantMessages.ts
│   │       ├── productsRoute.ts          # hrefs de lista e produto
│   │       ├── catalogStyles.ts          # combinações comuns de tabela/lista do catálogo
│   │       ├── testing/renderProducts.tsx
│   │       └── *.test.tsx / *.test.ts    # @vitest-environment jsdom nos componentes
│   ├── identity/domain/navigation.ts     # + área "Produtos"; isAreaActive (sub-rotas)
│   ├── identity/ui/AdminShell.tsx        # + ícone Package; usa isAreaActive
│   ├── store/store.ts                    # + productsSlice, variantsSlice; gateways no makeStore
│   ├── test/renderWithStore.tsx          # aceita gateways falsos de produto e variante
│   └── app/(painel)/produtos/
│       ├── page.tsx                      # Suspense + ProductsScreen
│       └── [produtoId]/page.tsx          # Suspense + ProductDetailScreen
```

**Structure Decision**: aplicação web única em `frontend/`, estendendo o domínio
`src/catalog/` nas camadas do Princípio VIII. `src/store/` continua sendo o ponto de
composição. As peças comuns a categorias e produtos (thunk, paginação, componente de
paginação, estilos de lista) são extraídas para o próprio domínio do catálogo, sem tocar em
`src/shared`.

## Ordem de implementação (orientativa para `/speckit-tasks`)

1. **Fundação** (TDD):
   - extrair `catalogThunk.ts` e `listPagination.ts`, com a suíte da Etapa 4 verde;
   - `CatalogError.reason`;
   - domínio de produto, variante e categorias do produto;
   - portas e gateways HTTP com fetch falso, e gateways falsos;
   - slices e selectors, thunks, composição no `makeStore` e `renderWithStore`;
   - mensagens e `ListPagination`.
2. **História 7 (P2) – Correção da Etapa 4**: limite na tela e na paginação de categorias.
   Entra cedo porque a paginação comum nasce nela.
3. **História 1 (P1) – Consultar produtos**: navegação (`isAreaActive`), rota, `ProductsScreen`,
   filtro, tabela, paginação e endereço.
4. **História 2 (P1) – Criar e editar produto**: `ProductFormDialog`, rota do produto,
   `ProductDetailScreen` e `ProductHeader` (dados), ida à página após criar, erros, incerteza.
5. **História 3 (P1) – Variantes**: `VariantTable`, `VariantFormDialog` (linhas, validação,
   conjunto completo, códigos refinados), recargas.
6. **História 4 (P2) – Estados**: `ProductStatusDialog`, transições, orientação de variante
   ativa, `ArchiveVariantDialog`, `409` da última variante.
7. **História 5 (P2) – Leitura e troca de loja**: ausência de ações, `403`, descarte na lista e
   na página do produto, volta à lista, confirmação de descarte, `401`.
8. **História 6 (P3) – Categorias do produto**: seção, diálogo, índice, envio completo, `404`.
9. **Polimento**: 320 px, acessibilidade, gates da CI, roteiro do quickstart, plano do Admin
   (Etapa 5 e evidências).

## Complexity Tracking

Sem violações da constituição; nenhuma justificativa necessária.
