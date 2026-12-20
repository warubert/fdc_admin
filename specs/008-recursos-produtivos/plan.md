# Implementation Plan: Recursos produtivos — funções, colaboradores, centros de trabalho, máquinas e taxas com vigência

**Branch**: `feat/recursos-produtivos` | **Date**: 2026-12-19 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/008-recursos-produtivos/spec.md`

## Summary

Criar a área "Recursos" do painel (`/recursos`) com quatro entradas: centros de trabalho e
máquinas (lista paginada + página própria com a seção de taxas) e funções e colaboradores (lista
paginada com diálogos). Todos os recursos têm criação, edição (substituição completa) e
ativação/inativação com confirmação. Na página do centro, a taxa de mão de obra; na da máquina, a
taxa de máquina (depreciação + energia + manutenção, total do servidor, prévia exata no
formulário). Cada seção de taxas mostra a taxa vigente hoje (UTC) pelo servidor e o histórico
completo com fim derivado e situação, inclui taxa com `Idempotency-Key` por intenção e cancela
taxa futura. Colaboradores só aparecem com `resources.employees.read`; valores de taxa só com
`resources.read` + `inventory.costs.read`. Novo domínio `frontend/src/resources/` com cinco
slices; tipos gerados do contrato de recursos passam a fazer parte do `api:generate` e da CI.

## Technical Context

**Language/Version**: TypeScript 5.9, Node conforme `.nvmrc`

**Primary Dependencies**: Next.js 16, React 19, Redux Toolkit 2 + react-redux 9, openapi-fetch
com tipos gerados por openapi-typescript (novo `src/api/generated/resources.ts` a partir de
`docs/openapi-admin-resources.yaml` v1.0.0, sem alterar o contrato), Tailwind CSS v4. Nenhuma
dependência nova.

**Storage**: N/A (estado só em memória; ADR-013)

**Testing**: Vitest + Testing Library (jsdom), testes ao lado dos módulos, gateways falsos em
`resources/application/testing/`, `renderResources`/`twoStores` para telas e troca de loja

**Target Platform**: navegador (Admin same-site com a API em `localhost`)

**Project Type**: aplicação web (frontend em `frontend/`)

**Performance Goals**: página do centro/máquina carrega recurso, histórico e taxa vigente em
paralelo; cadastro completo de centro com taxa, máquina com taxa, função e colaborador em < 5 min
(SC-001)

**Constraints**: valores de taxa só como texto decimal (Princípio V; nada de `Number(`,
`parseFloat`, `parseInt`, `toFixed`, `Intl.NumberFormat` em `frontend/src/resources`); datas
civis por texto e "hoje" em UTC pelo relógio injetado; nenhum código de erro não documentado
presumido (Princípio II); dados de colaborador fora de logs, endereços e mensagens técnicas
(Princípio IV); 320 px sem rolagem horizontal

**Scale/Scope**: 1 domínio novo (~35 módulos com testes), 7 rotas novas, alterações pontuais em
~8 módulos existentes

## Constitution Check

_GATE: Must pass before Phase 0 research. Re-check after Phase 1 design._

| Princípio                       | Como o plano cumpre                                                                                                                                                                                                                                 | Status |
| ------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ |
| I. Backend como autoridade      | Permissões só orientam a UI; taxa vigente vem de `GET .../effective`; total da taxa de máquina vem do servidor (a prévia é rotulada); data mínima é orientação; `409`/`422` decidem; o cliente nunca envia `hourly_rate` de máquina nem `tenant_id` | ✅     |
| II. Contratos OpenAPI           | Só operações do contrato de recursos v1.0.0, via cliente tipado gerado; códigos 409 aceitos só os documentados por operação (R2); tipos gerados versionados e verificados na CI (R14)                                                               | ✅     |
| III. Tenant e troca de contexto | Cinco slices limpos em `tenantContextReset`/`sessionEnded`; `settle` descarta respostas antigas; páginas de detalhe voltam à lista por `listRequired`; intenções de taxa descartadas na troca (R12)                                                 | ✅     |
| IV. Credenciais e dados         | Nada logado; colaboradores só com `resources.employees.read`, sem consulta sem a permissão; nome e matrícula fora de endereços e mensagens técnicas (R13)                                                                                           | ✅     |
| V. Integridade de dados         | Valores com até seis casas como texto exato (R4, R5); `Idempotency-Key` por intenção reutilizada na nova tentativa, nunca repetida sozinha (R8); zero distinto de "sem taxa"                                                                        | ✅     |
| VI. Testes primeiro             | Cada tarefa começa por teste que falha (domínio → gateway → thunks/slices → UI → rotas)                                                                                                                                                             | ✅     |
| VII. Escopo incremental         | Sem roteiro, custo estimado, overhead, apontamentos ou vínculo colaborador–usuário; nenhuma dependência; mudança mínima na navegação (R10) e no criador de thunks (R2)                                                                              | ✅     |
| VIII. TDD/DDD/Clean/SOLID       | Camadas domain/application/infrastructure/state/ui; regras puras (linha do tempo, rascunhos, intenção, formatação); um gateway por agregado; slices por agregado; extensões sem mudar comportamento existente                                       | ✅     |
| Restrições técnicas / UX mínima | Carregando, falha com nova tentativa, vazio, sem permissão, recurso inativo; 320 px; datas civis sem fuso; instantes no fuso da loja                                                                                                                | ✅     |

Re-check pós-design (Phase 1): sem violações; Complexity Tracking vazio.

## Fronteiras e camadas (Princípio VIII)

- **Domínio `resources`** (novo, sem React, Redux ou HTTP) — detalhes em
  [data-model.md](data-model.md):
  - `domain/resource.ts` (tipos `WorkCenter`, `Machine`, `JobFunction`, `Employee`,
    `ResourceStatus`, inputs), `domain/resourceError.ts` (R2), `domain/resourceDraft.ts`
    (validação e normalização dos formulários, `referenceOptions`),
    `domain/resourcePermissions.ts`, `domain/resourceAreas.ts` (R10),
    `domain/resourcesPagination.ts` (R11).
  - Taxas: `domain/rate.ts` (tipos), `domain/rateValue.ts` (R4), `domain/civilDate.ts` (R6),
    `domain/rateTimeline.ts` (R7), `domain/rateDraft.ts` (inclui `machineRatePreview`),
    `domain/rateIntent.ts` (R8), `domain/resourceFormat.ts` (R5).
- **Aplicação**: `application/ports.ts` (deps por agregado), `application/resourcesThunk.ts`
  (criadores de thunk), `application/workCenterThunks.ts`, `machineThunks.ts`,
  `jobFunctionThunks.ts`, `employeeThunks.ts`, `application/rateThunks.ts`,
  `application/testing/` (gateways falsos, `resourcesStore`).
- **Infraestrutura** ([contrato](contracts/resources-gateway.md)): `infrastructure/resourcesHttp.ts`,
  `infrastructure/resourceDto.ts`, `infrastructure/httpWorkCenterGateway.ts`,
  `httpMachineGateway.ts`, `httpJobFunctionGateway.ts`, `httpEmployeeGateway.ts`.
- **Estado**: `state/workCentersSlice.ts`, `machinesSlice.ts`, `jobFunctionsSlice.ts`,
  `employeesSlice.ts`, `resourceRatesSlice.ts`, `state/resourceSelectors.ts`,
  `state/rateSelectors.ts`.
- **UI** ([contrato de UI](contracts/ui-resources.md)): `ui/ResourcesNav.tsx`,
  `ui/ResourcesIndexScreen.tsx` (`/recursos`), `ui/WorkCentersScreen.tsx`,
  `ui/WorkCenterDetailScreen.tsx`, `ui/MachinesScreen.tsx`, `ui/MachineDetailScreen.tsx`,
  `ui/JobFunctionsScreen.tsx`, `ui/EmployeesScreen.tsx`, diálogos (`WorkCenterFormDialog`,
  `MachineFormDialog`, `JobFunctionFormDialog`, `EmployeeFormDialog`, `ResourceStatusDialog`,
  `LaborRateDialog`, `MachineRateDialog`, `CancelRateDialog`), seções (`RateSection`,
  `RateHistoryTable`, `EffectiveRateSummary`), `ui/ResourceStatusFilter.tsx`,
  `ui/resourceMessages.ts`, `ui/resourcesStyles.ts`, `ui/testing/renderResources.tsx`.
- **Dependências entre domínios**: `resources` importa de `catalog` só `CatalogErrorKind`,
  `Result`/`PageRequest`, `catalogThunkCreator`/`settle`/`DISCARDED`, `attempt`/`isRecord`/
  `COMMON_ERRORS`, `parsePageParam`/`pageOffset`/`hasNextPage`; de `shared` `parseDecimalInput`,
  `Dialog` e estilos; de `materials` `formatDecimalText`; de `materialStock` `addDecimalText`;
  de `inventory` `formatOccurredAt`; de `identity` permissões, membership ativa,
  `useUnsavedChanges`/`useConfirmDiscard`, `tenantContextReset`/`sessionEnded`.

## Alterações em módulos existentes

| Arquivo                                                      | Mudança                                                                                                                                   |
| ------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------- |
| `frontend/package.json`                                      | `api:generate` gera também `src/api/generated/resources.ts`                                                                               |
| `frontend/src/api/generated/resources.ts` (novo, gerado)     | tipos do contrato de recursos                                                                                                             |
| `.github/workflows/frontend.yml`                             | `git ls-files --error-unmatch` inclui `resources.ts`                                                                                      |
| `frontend/AGENTS.md`                                         | lista de tipos gerados verificados inclui `resources.ts`                                                                                  |
| `frontend/src/catalog/application/catalogThunk.ts` (+ teste) | parâmetro de tipo de erro opcional em `catalogThunkCreator` e `settle` (R2), sem mudar comportamento                                      |
| `frontend/src/identity/domain/navigation.ts` (+ teste)       | `anyOfPermissions` e área "Recursos" (R10)                                                                                                |
| `frontend/src/store/store.ts` (+ teste)                      | registrar os cinco slices e, por história, `WorkCenterDeps`, `MachineDeps`, `JobFunctionDeps`, `EmployeeDeps` com os gateways HTTP padrão |
| `frontend/src/app/(painel)/recursos/**/page.tsx` (novos)     | sete rotas (R11)                                                                                                                          |
| `docs/frontend_admin_plano.md`                               | "Evidências da etapa 10" (entregas e gates), sem marcar a etapa como concluída antes do aceite                                            |

## Project Structure

### Documentation (this feature)

```text
specs/008-recursos-produtivos/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   ├── resources-gateway.md
│   └── ui-resources.md
├── checklists/requirements.md
├── decisoes-autonomas.md
└── tasks.md            # /speckit-tasks
```

### Source Code (repository root)

```text
frontend/src/
├── resources/
│   ├── domain/          resource, resourceError, resourceDraft, resourcePermissions,
│   │                    resourceAreas, resourcesPagination, rate, rateValue, civilDate,
│   │                    rateTimeline, rateDraft, rateIntent, resourceFormat (+ testes)
│   ├── application/     ports, workCenterThunks, machineThunks, jobFunctionThunks,
│   │                    employeeThunks, rateThunks (+ testes), testing/
│   ├── infrastructure/  resourcesHttp, resourceDto, httpWorkCenterGateway,
│   │                    httpMachineGateway, httpJobFunctionGateway, httpEmployeeGateway (+ testes)
│   ├── state/           workCentersSlice, machinesSlice, jobFunctionsSlice, employeesSlice,
│   │                    resourceRatesSlice, resourceSelectors, rateSelectors (+ testes)
│   └── ui/              telas, diálogos, seções, mensagens, estilos, testing/ (+ testes por
│                        história: .test, .readonly, .tenantSwitch, .session, rolePermissions)
├── app/(painel)/recursos/
│   ├── page.tsx
│   ├── centros/page.tsx, centros/[centroId]/page.tsx
│   ├── maquinas/page.tsx, maquinas/[maquinaId]/page.tsx
│   ├── funcoes/page.tsx
│   └── colaboradores/page.tsx
├── catalog/application/catalogThunk.ts   (genérico no erro)
├── identity/domain/navigation.ts         (anyOfPermissions + "Recursos")
├── api/generated/resources.ts            (gerado)
└── store/store.ts                        (alterado)
```

**Structure Decision**: aplicação web única em `frontend/`; o domínio `resources` segue o layout
de `materials` e `materialStock` (DDD por contexto, Clean Architecture por pasta), separado de
catálogo, materiais e estoque (FR-028), como o ADR-017/019 separa o contexto Resources.

## Estratégia de testes (TDD)

1. Domínio: `rateValue` (zero, duas e seis casas, sete casas, 9 e 10 dígitos inteiros, negativo,
   letras, "1.234" ambíguo, milhar com vírgula), `civilDate` (`utcToday` perto da meia-noite UTC,
   datas inválidas como 2026-02-30, limites 2000-01-01/9999-12-31, `previousDay` em virada de mês
   e ano bissexto), `rateTimeline` (fim derivado ignorando canceladas, situações, cancelável só
   futura, `minimumStart` com e sem taxas), `rateDraft` (erros por campo, prévia exata ou nula),
   `rateIntent` (mesma chave para pedido igual, nova se mudar valor, data ou dono),
   `resourceDraft` (limites, `trim`, vazio → nulo, caracteres de controle, `referenceOptions` com
   atual inativa), `resourceFormat`, `resourcePermissions`, `resourceAreas`, paginação.
2. Gateways: cada linha de [resources-gateway.md](contracts/resources-gateway.md) — corpo exato
   (sem `hourly_rate` na máquina; nulos), cabeçalho `Idempotency-Key`, mapa de status por
   operação, código refinado aceito só se documentado na operação, resposta fora do formato →
   `unexpected`.
3. Thunks, slices e selectors: páginas com `hasNext`; índice até o teto com `truncated`;
   histórico completo em páginas de 100; respostas atrasadas descartadas após
   `tenantContextReset`; `requestId` obsoleto ignorado; escritas sem repetição; `listRequired`.
   `catalogThunk`: testes existentes continuam verdes e novo teste do parâmetro de erro.
4. Navegação: `anyOfPermissions` (qualquer das duas; nenhuma), áreas existentes inalteradas.
5. UI: listas (estados, filtros no endereço, vazio, sem permissão), páginas (indisponível, id
   inválido sem consulta, somente leitura, inativo), diálogos (validação, conflitos por campo,
   referência inativa e inexistente, opções ativas + atual inativa, descarte), seção de taxas
   (sem `inventory.costs.read` sem consulta, "Sem taxa vigente", histórico com fim e situação,
   cancelar só futura, chave reutilizada no "Tentar de novo" e nova após edição,
   `idempotency_key_reused` gera chave nova, prévia do total), colaboradores (sem
   `resources.employees.read` nenhuma chamada ao gateway; sem `resources.read` aviso no
   formulário), perfis (`rolePermissions`: owner, production_manager, auditor, catalog_manager),
   troca de loja com consulta lenta (`twoStores`), sessão encerrada.
6. Varredura: nenhum `console`, `Number(`, `parseFloat`, `parseInt`, `toFixed` ou
   `Intl.NumberFormat` em `frontend/src/resources`.

## Complexity Tracking

Nenhuma violação.
