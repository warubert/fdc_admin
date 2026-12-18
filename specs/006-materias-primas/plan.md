# Implementation Plan: Matérias-primas — categorias de material, materiais e conversões de unidade

**Branch**: `feat/materias-primas` | **Date**: 2026-12-18 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/006-materias-primas/spec.md`

## Summary

Criar a área "Materiais" do painel: lista paginada de materiais com filtro por estado
(`/materiais`), página de cada material com edição, ativação/inativação e a seção "Unidades e
conversões" (`/materiais/[materialId]`), e as categorias de material com criação, renomeação e
exclusão (`/materiais/categorias`). O fator de conversão vem do servidor e é exibido de forma
exata, sem ponto flutuante; o painel envia só o código da unidade. Conforme o clarify, o domínio
também ganha o analisador de quantidade de material (até seis casas, texto exato), testado e sem
uso em tela até a etapa 9. Os tipos do contrato de matérias-primas passam a ser gerados e
verificados na CI. Novo domínio `frontend/src/materials/` com slices `materialCategories` e
`materials`.

## Technical Context

**Language/Version**: TypeScript 5.9, Node conforme `.nvmrc`

**Primary Dependencies**: Next.js 16 (App Router; consultar `node_modules/next/dist/docs/` antes
das rotas), React 19, Redux Toolkit 2 + react-redux 9, openapi-fetch 0.17 com tipos de
`src/api/generated/materials.ts` (novo, gerado por `openapi-typescript` 7), Tailwind CSS v4,
lucide-react. Nenhuma dependência nova.

**Storage**: N/A (estado só em memória; ADR-013)

**Testing**: Vitest + Testing Library (jsdom), testes ao lado dos módulos (`*.test.ts(x)`), fakes
de gateway em `materials/application/testing/`

**Target Platform**: navegador (Admin same-site com a API em `localhost`)

**Project Type**: aplicação web (frontend em `frontend/`)

**Performance Goals**: listas com 25 itens por consulta; índice de categorias com no máximo 10
consultas de 100; cadastrar categoria, material e conversão em < 2 min (SC-001)

**Constraints**: fatores e quantidades só como texto decimal (Princípio V); só status documentados
(Princípio II, `503` tratado como indisponível); unidade-base nunca enviada na edição; 320 px sem
rolagem horizontal; sem log de credenciais

**Scale/Scope**: 1 domínio novo (~30 módulos), 3 rotas novas, alterações pontuais em `store.ts`,
`navigation.ts`, `package.json`, workflow da CI, `frontend/AGENTS.md` e plano do Admin

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Princípio | Como o plano cumpre | Status |
| --------- | ------------------- | ------ |
| I. Backend como autoridade | Permissões só orientam a UI; dimensões e fatores vêm do servidor; `409`/`422`/`404` decidem; estado exibido após mutação é o devolvido pelo servidor | ✅ |
| II. Contratos OpenAPI | Só rotas de `openapi-admin-materials.yaml` v1.2.0, via cliente gerado (`materials.ts`), versionado junto e verificado na CI; nenhuma rota de estoque de materiais | ✅ |
| III. Tenant e troca de contexto | Slices limpos em `tenantContextReset`/`sessionEnded`; `settle` descarta respostas antigas; página do material volta à lista | ✅ |
| IV. Credenciais | Cliente autenticado existente; nada é logado | ✅ |
| V. Integridade de dados | Fator exibido por manipulação de texto; analisador de quantidade produz texto exato até 6 casas; nenhuma mutação repetida automaticamente; contrato não pede `Idempotency-Key` nestas rotas | ✅ |
| VI. Testes primeiro | Tarefas começam por testes que falham (domínio → gateway → thunks/slices → UI → rotas) | ✅ |
| VII. Escopo incremental | Sem saldo, movimentos, custos ou ficha; analisador antecipado por decisão explícita do clarify; sem dependências novas | ✅ |
| VIII. TDD/DDD/Clean/SOLID | Domínio `materials` separado de `catalog` e `inventory`; regras em funções puras; portas por agregado; slices por agregado | ✅ |
| Restrições técnicas / UX mínima | Carregando, erro, vazio e sem permissão em todas as telas; 320 px | ✅ |

Re-check pós-design (Phase 1): sem violações. Complexity Tracking registra o reaproveitamento das
peças genéricas do catálogo (R2).

## Fronteiras e camadas (Princípio VIII)

- **Domínio `materials`** (`frontend/src/materials/domain/`, sem React, Redux ou HTTP):
  `unit.ts`, `materialCategory.ts`, `material.ts`, `conversion.ts`, `materialQuantity.ts`,
  `materialsPagination.ts` ([data-model.md](data-model.md)).
- **Aplicação** (`application/`): `ports.ts` (`MaterialCategoryGateway`, `MaterialGateway`,
  `MaterialsDeps`), `materialsThunk.ts` (`createMaterialCategoryThunk`, `createMaterialThunk` sobre
  `catalogThunkCreator`), `materialCategoryThunks.ts`, `materialThunks.ts`, `testing/` (fakes).
- **Infraestrutura** (`infrastructure/`): `materialDto.ts` (validação e conversão das respostas),
  `httpMaterialCategoryGateway.ts`, `httpMaterialGateway.ts`
  ([contracts/materials-gateways.md](contracts/materials-gateways.md)).
- **Estado** (`state/`): `materialCategoriesSlice.ts`, `materialsSlice.ts`,
  `materialSelectors.ts`; registro em `frontend/src/store/store.ts` (`combineSlices`, `StoreDeps`,
  gateways em `makeStore`).
- **UI** (`ui/`): `MaterialsScreen`, `MaterialTable`, `MaterialStatusFilter`, `MaterialFormDialog`,
  `MaterialDetailScreen`, `MaterialStatusDialog`, `MaterialConversionsSection`,
  `EnableConversionDialog`, `RemoveConversionDialog`, `MaterialCategoriesScreen`,
  `MaterialCategoryTable`, `MaterialCategoryFormDialog`, `DeleteMaterialCategoryDialog`,
  `materialMessages.ts`, `materialsRoute.ts`, `materialsStyles.ts`
  ([contracts/ui-materials.md](contracts/ui-materials.md)).
- **Rotas** (`frontend/src/app/(painel)/materiais/`): `page.tsx`, `categorias/page.tsx`,
  `[materialId]/page.tsx` — Server Components finos com `<Suspense>`.
- **Navegação**: `identity/domain/navigation.ts` ganha a área "Materiais".
- **Configuração**: `frontend/package.json` (`api:generate`), `.github/workflows/frontend.yml` e
  `frontend/AGENTS.md` (lista de tipos gerados), `frontend/src/api/generated/materials.ts`
  (gerado).
- **Documentação**: `docs/frontend_admin_plano.md` — seção "Evidências da etapa 8" e o ajuste do
  aceite (FR-025), sem marcar a etapa como concluída.

## Project Structure

### Documentation (this feature)

```text
specs/006-materias-primas/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   ├── materials-gateways.md
│   └── ui-materials.md
├── checklists/requirements.md
├── decisoes-autonomas.md
└── tasks.md
```

### Source Code (repository root)

```text
frontend/
├── package.json                       # api:generate + materials
├── AGENTS.md                          # lista de tipos gerados
└── src/
    ├── api/generated/materials.ts     # gerado
    ├── app/(painel)/materiais/
    │   ├── page.tsx
    │   ├── categorias/page.tsx
    │   └── [materialId]/page.tsx
    ├── identity/domain/navigation.ts  # área "Materiais"
    ├── store/store.ts                 # slices e gateways
    └── materials/
        ├── domain/       unit, materialCategory, material, conversion, materialQuantity, materialsPagination
        ├── application/  ports, materialsThunk, materialCategoryThunks, materialThunks, testing/
        ├── infrastructure/ materialDto, httpMaterialCategoryGateway, httpMaterialGateway
        ├── state/        materialCategoriesSlice, materialsSlice, materialSelectors
        └── ui/           telas, diálogos, mensagens, rotas, estilos
.github/workflows/frontend.yml          # git ls-files + materials.ts
docs/frontend_admin_plano.md            # evidências da etapa 8
```

**Structure Decision**: aplicação web única em `frontend/`, com o novo domínio `materials` nas
mesmas camadas de `catalog` e `inventory`.

## Complexity Tracking

| Violation | Why Needed | Simpler Alternative Rejected Because |
| --------- | ---------- | ------------------------------------ |
| `materials` importa peças genéricas de `catalog` (thunk, `settle`, HTTP, paginação, mensagens comuns, estilos de tabela) | Evitar duplicação, como o `inventory` já faz (R2) | Mover para `shared/` exigiria refatorar importações de catálogo, preços e estoque, fora do escopo (Princípio VII) |
