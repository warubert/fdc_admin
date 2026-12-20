# Implementation Plan: Ficha técnica e roteiro por variante, com versões

**Branch**: `feat/ficha-tecnica-roteiro` | **Date**: 2026-12-20 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/009-ficha-tecnica-roteiro/spec.md`

## Summary

A partir da página do produto, cada variante ganha o link "Ficha técnica"
(`/produtos/{id}/variantes/{vid}/ficha-tecnica`), com a versão vigente destacada e a lista
paginada de versões. Cada versão tem página própria (`.../ficha-tecnica/{versaoId}`) com itens e
operações. No rascunho, diálogos adicionam, editam e removem itens e operações e editam a
observação, salvando na hora o conteúdo inteiro com o número de edição (`PUT`). Há ações para
criar rascunho vazio, revisão ou cópia de qualquer versão de outra variante (com
`Idempotency-Key` por intenção), aprovar, tornar obsoleta e excluir rascunho. As recusas do
servidor são exibidas com mensagens próprias em português, inclusive a referência inativa
(a mensagem da API, em inglês, não é exibida).
Novo domínio `frontend/src/engineering/` com os slices `specifications` e
`specificationReferences`. Os índices de materiais, centros e máquinas reutilizam os gateways
existentes. Os tipos gerados do contrato de engenharia entram no `api:generate` e na CI.

## Technical Context

**Language/Version**: TypeScript 5.9, Node conforme `.nvmrc`

**Primary Dependencies**: Next.js 16, React 19, Redux Toolkit 2 + react-redux 9, openapi-fetch
com tipos gerados por openapi-typescript (novo `src/api/generated/engineering.ts` a partir de
`docs/openapi-admin-engineering.yaml` v1.0.0, sem alterar o contrato), Tailwind CSS v4, lucide-react.
Nenhuma dependência nova.

**Storage**: N/A (estado só em memória; ADR-013)

**Testing**: Vitest + Testing Library (jsdom), testes ao lado dos módulos, gateways falsos em
`engineering/application/testing/`, utilitário de render com store e `twoStores` (padrão de
`resources/ui/testing/`) para telas e troca de loja

**Target Platform**: navegador (Admin same-site com a API em `localhost`)

**Project Type**: aplicação web (frontend em `frontend/`)

**Performance Goals**: página da versão carrega versão e índices de referência em paralelo;
montar ficha com 3 itens e 2 operações e aprovar em < 5 min (SC-001)

**Constraints**: decimais só como texto (Princípio V; nada de `Number(`, `parseFloat`,
`parseInt`, `toFixed`, `Intl.NumberFormat` em `frontend/src/engineering`); só códigos de erro
documentados por operação (Princípio II); nenhuma repetição automática de escrita; 320 px sem
rolagem horizontal; nenhum fluxo existente passa a exigir ficha (FR-020)

**Scale/Scope**: 1 domínio novo (~30 módulos com testes), 2 rotas novas, alterações pontuais em
~7 módulos existentes

## Constitution Check

_GATE: Must pass before Phase 0 research. Re-check after Phase 1 design._

| Princípio                       | Como o plano cumpre                                                                                                                                                                                                                                                      | Status |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------ |
| I. Backend como autoridade      | Permissões só orientam a UI; vigente vem de `GET .../current`; necessidade bruta e quantidade-base são as do servidor; criação/aprovação oferecidas por orientação, recusas `409`/`422` decidem; nenhum `tenant_id` enviado                                              | ✅     |
| II. Contratos OpenAPI           | Só operações do contrato de engenharia v1.0.0 e dos contratos já usados (materiais, recursos, catálogo), via cliente tipado gerado; códigos refinados aceitos só os documentados na operação (R2); `429` não documentado → `unexpected`; tipos gerados versionados (R15) | ✅     |
| III. Tenant e troca de contexto | Dois slices limpos em `tenantContextReset`/`sessionEnded`; `settle` descarta respostas antigas; páginas voltam a `/produtos` após troca; intenções de criação vivem no diálogo e somem com ele (R6, R11)                                                                 | ✅     |
| IV. Credenciais e dados         | Nada logado; autores (IDs de usuário) não exibidos; mensagens da API só em tela                                                                                                                                                                                          | ✅     |
| V. Integridade de dados         | Quantidade/minutos até 6 casas e perda até 4 como texto exato (R3); `Idempotency-Key` por intenção, reutilizada só com o mesmo corpo (R6); salvar/aprovar com `revision`, sem repetição (R5)                                                                             | ✅     |
| VI. Testes primeiro             | Cada tarefa começa por teste que falha (domínio → gateway → thunks/slices → UI → rotas)                                                                                                                                                                                  | ✅     |
| VII. Escopo incremental         | Sem custo estimado/padrão (etapa 12), ordens (etapa 13) ou dados de equipe; nenhuma dependência; extensão mínima de `VariantTable` (R9)                                                                                                                                  | ✅     |
| VIII. TDD/DDD/Clean/SOLID       | Camadas domain/application/infrastructure/state/ui; regras puras (conteúdo, validação, intenção, faixa decimal, formatação); um gateway para o agregado versão; reutilização de portas de outros domínios por abstração                                                  | ✅     |
| Restrições técnicas / UX mínima | Carregando, falha com nova tentativa, vazio, sem permissão, variante arquivada, referência inativa ou não carregada; 320 px; instantes no fuso da loja                                                                                                                   | ✅     |

Re-check pós-design (Phase 1): sem violações; Complexity Tracking vazio.

## Fronteiras e camadas (Princípio VIII)

- **Domínio `engineering`** (novo, sem React, Redux ou HTTP) — detalhes em
  [data-model.md](data-model.md): `domain/specification.ts`, `domain/specificationContent.ts`
  (R4), `domain/specificationDraft.ts` (FR-010), `domain/decimalRange.ts` (R3),
  `domain/versionIntent.ts` (R6), `domain/engineeringError.ts` (R2),
  `domain/engineeringPermissions.ts` (R10), `domain/specificationFormat.ts` (R13).
- **Aplicação**: `application/ports.ts` (`SpecificationGateway`, `EngineeringDeps`),
  `application/engineeringThunk.ts` (criador via `catalogThunkCreator<…, EngineeringError>` +
  `settle`), `application/specificationThunks.ts` (consultas e escritas da versão),
  `application/referenceThunks.ts` (índices de materiais, centros e máquinas; produtos, variantes
  e versões para o diálogo de cópia; conversões do material), `application/testing/` (gateway
  falso e store de teste).
- **Infraestrutura** ([contrato](contracts/engineering-gateway.md)):
  `infrastructure/engineeringHttp.ts` (mapa de status e leitura de código refinado por operação),
  `infrastructure/specificationDto.ts` (R12), `infrastructure/httpSpecificationGateway.ts`.
- **Estado**: `state/specificationsSlice.ts`, `state/specificationReferencesSlice.ts`,
  `state/specificationSelectors.ts`.
- **UI** ([contrato de UI](contracts/ui-engineering.md)): `ui/SpecificationScreen.tsx`,
  `ui/SpecificationVersionScreen.tsx`, `ui/VersionTable.tsx`, `ui/CurrentVersionSummary.tsx`,
  `ui/SpecificationItemsTable.tsx`, `ui/SpecificationOperationsTable.tsx`, `ui/ItemDialog.tsx`,
  `ui/OperationDialog.tsx`, `ui/NotesDialog.tsx`, `ui/CreateVersionDialog.tsx`,
  `ui/CopyVersionDialog.tsx`, `ui/VersionActionDialog.tsx` (confirmações de aprovar, obsoletar,
  excluir, remover item/operação), `ui/VariantSpecificationCell.tsx`,
  `ui/specificationMessages.ts`, `ui/specificationRoute.ts`, `ui/engineeringStyles.ts`,
  `ui/testing/renderEngineering.tsx`.
- **Dependências entre domínios**: `engineering` importa de `catalog` `CatalogErrorKind`,
  `catalogThunkCreator`/`settle`, `COMMON_ERRORS`/`isRecord`/`StatusMap`, `parsePageParam`/
  `pageOffset`/`hasNextPage`, `loadProduct`/`locateVariant`, selectors e estilos de produto, e as
  portas `ProductGateway`/`VariantGateway`; de `materials` `MaterialGateway`, `Material`,
  `UnitCode`/`UNIT_LABELS`/`UNIT_SYMBOLS`, `formatDecimalText`; de `materialStock`
  `isDecimalText`; de `resources` `WorkCenterGateway`, `MachineGateway`, `WorkCenter`, `Machine`,
  `loadIndexPages`; de `shared` `parseDecimalInput`, `Dialog` e estilos; de `inventory`
  `formatOccurredAt`; de `identity` permissões, membership ativa, `AccessDenied`,
  `useConfirmDiscard`, `tenantContextReset`/`sessionEnded`, `selectIsSwitchingTenant`.

## Alterações em módulos existentes

| Arquivo                                                                                                   | Mudança                                                                                                              |
| --------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| `frontend/package.json`                                                                                   | `api:generate` gera também `src/api/generated/engineering.ts`                                                        |
| `frontend/src/api/generated/engineering.ts` (novo, gerado)                                                | tipos do contrato de engenharia                                                                                      |
| `.github/workflows/frontend.yml`                                                                          | `git ls-files --error-unmatch` inclui `engineering.ts`                                                               |
| `frontend/AGENTS.md`                                                                                      | lista de tipos gerados verificados inclui `engineering.ts`                                                           |
| `frontend/src/catalog/ui/VariantTable.tsx` (+ teste)                                                      | propriedade opcional `renderSpecification` (coluna "Ficha técnica"), sem mudar o comportamento sem ela (R9)          |
| `frontend/src/catalog/ui/ProductVariantsSection.tsx` (+ teste)                                            | passa `renderSpecification` com `VariantSpecificationCell` só com `engineering.read`                                 |
| `frontend/src/resources/application/indexPages.ts` (+ teste, se necessário)                               | tipo da página genérico para servir a materiais e produtos, sem mudar comportamento (R7)                             |
| `frontend/src/store/store.ts` (+ teste)                                                                   | registrar os dois slices e `EngineeringDeps` com o gateway HTTP padrão                                               |
| `frontend/src/app/(painel)/produtos/[produtoId]/variantes/[varianteId]/ficha-tecnica/**/page.tsx` (novos) | duas rotas (R8)                                                                                                      |
| `docs/frontend_admin_plano.md`                                                                            | "Evidências da etapa 11"; item 4 de "Pontos a resolver" resolvido pelo Ciclo 23; etapa não concluída antes do aceite |

## Project Structure

### Documentation (this feature)

```text
specs/009-ficha-tecnica-roteiro/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   ├── engineering-gateway.md
│   └── ui-engineering.md
├── checklists/requirements.md
├── decisoes-autonomas.md
└── tasks.md            # /speckit-tasks
```

### Source Code (repository root)

```text
frontend/src/
├── engineering/
│   ├── domain/          specification, specificationContent, specificationDraft, decimalRange,
│   │                    versionIntent, engineeringError, engineeringPermissions,
│   │                    specificationFormat (+ testes)
│   ├── application/     ports, engineeringThunk, specificationThunks, referenceThunks (+ testes),
│   │                    testing/
│   ├── infrastructure/  engineeringHttp, specificationDto, httpSpecificationGateway (+ testes)
│   ├── state/           specificationsSlice, specificationReferencesSlice,
│   │                    specificationSelectors (+ testes)
│   └── ui/              telas, tabelas, diálogos, célula da variante, mensagens, rotas, estilos,
│                        testing/ (+ testes por história: .test, .readonly, .tenantSwitch,
│                        .session, rolePermissions)
├── app/(painel)/produtos/[produtoId]/variantes/[varianteId]/ficha-tecnica/
│   ├── page.tsx
│   └── [versaoId]/page.tsx
├── catalog/ui/VariantTable.tsx, ProductVariantsSection.tsx   (alterados)
├── resources/application/indexPages.ts                        (genérico, se necessário)
├── api/generated/engineering.ts                               (gerado)
└── store/store.ts                                             (alterado)
```

**Structure Decision**: aplicação web única em `frontend/`; o domínio `engineering` segue o
layout de `resources` e `materialStock` (DDD por contexto, Clean Architecture por pasta), separado
de catálogo, materiais e recursos, como o ADR-017/021 separa o contexto Product Engineering.

## Estratégia de testes (TDD)

1. Domínio: `decimalRange` (zero, "0.000", "0.0001", "99.9999", "100", "0100"),
   `specificationDraft` (cada erro por campo, limites 200/100/9.999/100 caracteres/1.000,
   vírgula → ponto, `trim`, caracteres de controle, material repetido ignorando o próprio item na
   edição, sequência repetida idem, ambos os tempos zero, unidade não permitida),
   `specificationContent` (ordem preservada, campos derivados removidos, remoção por índice, sem
   mutar a entrada), `versionIntent`, `specificationFormat`, `isEditable`/`canCreateVersion`/
   `currentFirst`, permissões.
2. Gateway: cada linha de [engineering-gateway.md](contracts/engineering-gateway.md): caminho,
   corpo exato (nulos, `machine_id` nulo), cabeçalho `Idempotency-Key` só na criação, mapa de
   status, código refinado aceito só se documentado na operação (`422` e `409`), mensagem guardada
   só em `inactive_reference`, `429` → `unexpected`, resposta fora do formato e `variant_id`
   divergente → `unexpected`.
3. Thunks, slices e selectors: página com `hasNext`; vigente `null` vs não carregada; índices até o
   teto com `truncated`; respostas atrasadas descartadas após `tenantContextReset`; `requestId`
   obsoleto ignorado; escritas sem repetição e atualização da versão; reset em sessão encerrada;
   opções ativas + atual inativa; máquinas filtradas pelo centro.
4. UI: link na tabela de variantes (com/sem `engineering.read`, sem consulta extra); ficha
   (carregando, falha, sem vigente, vigente destacada, vazio, paginação, ações por permissão,
   variante arquivada, rascunho aberto); versão (somente leitura em aprovada/obsoleta,
   indisponível, id inválido sem consulta, versão de outra variante, referências inativas/não
   carregadas, aviso de teto); diálogos (validação sem envio, `PUT` com conteúdo inteiro e
   `revision`, recusas com mensagem própria e da API, `stale_revision` com recarregar, unidades
   das conversões, troca de material limpa unidade, troca de centro limpa máquina, confirmação de
   descarte); criação (mesma chave no "Tentar de novo", nova chave após mudar dados,
   `idempotency_key_reused`, duplo clique envia uma vez); cópia (três passos, própria variante
   excluída, vigente no topo); aprovar/obsoletar/excluir com confirmação; perfis
   (`rolePermissions`: owner, production_manager, auditor, catalog_manager); troca de loja com
   consulta lenta (`twoStores`); sessão encerrada.
5. Varredura: nenhum `console`, `Number(`, `parseFloat`, `parseInt`, `toFixed` ou
   `Intl.NumberFormat` em `frontend/src/engineering`.

## Complexity Tracking

Sem violações.
