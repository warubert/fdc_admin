# Implementation Plan: Validação do gate de entrega

**Branch**: `main` (sem branch dedicada; nenhuma branch foi solicitada) | **Date**: 2026-12-23 |
**Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/013-validacao-gate-entrega/spec.md`

## Summary

Etapa 15 do plano do Admin: validar o painel de ponta a ponta nas duas jornadas do gate de entrega
(Venda e Fabricação) contra o backend local, numa base nova criada do zero, e repeti-las com um
perfil sem escrita (`auditor`), um sem custo (`catalog_manager`) e um usuário com duas lojas. O
agente executa as jornadas com Playwright/Chrome (scripts fora do repositório), confere cada valor
com a API, registra os problemas em `problemas.md`, corrige com TDD apenas os bloqueantes do
painel, roda os gates da CI e atualiza o plano com evidências e pendências para o aceite do
lojista. Nenhuma tela, rota ou capacidade nova.

## Technical Context

**Language/Version**: TypeScript (Next.js 16, React 19) em `frontend/`; Node 24.13.1 (`.nvmrc`).
Scripts de validação em Node (ESM) e Python 3, fora do repositório.

**Primary Dependencies**: as do lockfile (Redux Toolkit, openapi-fetch, Tailwind v4); para a
sessão, `playwright-core` instalado só em `VAL_DIR` (fora do repositório) com Google Chrome.

**Storage**: N/A no painel (estado em memória). Validação usa a base PostgreSQL dedicada nova
`fdc_admin_stage15` do backend.

**Testing**: Vitest + Testing Library (suíte existente, ~5.559 testes) para as correções;
roteiro Playwright contra o backend local para o aceite (Princípio VI: integração real).

**Target Platform**: navegador (Chrome) em `http://localhost:5173`; backend em
`127.0.0.1:3000/api/v1`.

**Project Type**: aplicação web (frontend administrativo); backend no repositório irmão.

**Performance Goals**: N/A (validação funcional).

**Constraints**: sem credenciais no repositório ou em logs; bootstrap só em base vazia; correções
mínimas, só de bloqueantes; sem dependência nova no repositório; sem commit, push ou branch sem
pedido; backend sem alterações.

**Scale/Scope**: 2 jornadas (8 + 14 passos), 3 repetições (Q, R, T), 3 contas, 2 lojas.

## Constitution Check

_GATE: Must pass before Phase 0 research. Re-check after Phase 1 design._

| Princípio | Situação | Como é atendido |
| --------- | -------- | --------------- |
| I. Backend como autoridade | ✅ | Valores conferidos com a API (R4); recusas da API são resultado definitivo; problemas do backend viram pendências, sem contorno no painel. |
| II. Contratos OpenAPI | ✅ | Nenhum contrato muda; `api:generate` sem diff é gate. Lacunas de contrato observadas são registradas, não presumidas. |
| III. Isolamento de tenant | ✅ | Repetição T (troca com tela carregada e com resposta atrasada); `catalog_manager` na Beta verifica mudança de permissões. |
| IV. Credenciais e dados | ✅ | Senhas aleatórias em `VAL_DIR` (600), fora do repositório; varredura de console/logs (R9); nome de colaborador só com `resources.employees.read` (Q4). |
| V. Integridade | ✅ | Conferência exata de BRL (2 casas) e custos (6 casas); `Idempotency-Key` nas mutações; custo ausente ≠ zero. |
| VI. Testes primeiro | ✅ | Toda correção começa por teste Vitest que falha (R7); integração real com backend local é o aceite; nenhum teste removido ou enfraquecido. |
| VII. Escopo incremental | ✅ | Sem telas novas; só bloqueantes corrigidos; não bloqueantes e capacidades futuras viram pendências. Dependência Playwright fica fora do repositório. |
| VIII. TDD/DDD/Clean/SOLID | ✅ | Correções seguem o domínio e a camada do defeito (função pura, slice, hook ou componente), com teste antes; sem camadas especulativas. |
| Gates da CI | ✅ | Executados antes e depois (R8). |
| Sem commit/push/branch | ✅ | Trabalho na árvore local de `main`; entrega ao usuário para revisão. |

Re-check pós-design: sem violações; Complexity Tracking vazio.

## Fronteiras e camadas envolvidas

Validação atravessa todos os domínios já entregues: identidade (login, sessão, troca de loja),
catálogo, preço, estoque de variantes, materiais e estoque de materiais, recursos produtivos,
engenharia (ficha e roteiro), custeio e valorização, produção e relatórios. Uma correção, se
houver, fica no domínio do defeito em `frontend/src/<domínio>/` e na camada responsável (domínio
puro, slice/hook, componente de UI ou rota em `src/app`), com o teste ao lado do módulo.

## Project Structure

### Documentation (this feature)

```text
specs/013-validacao-gate-entrega/
├── spec.md
├── plan.md                    # este arquivo
├── research.md                # decisões R1–R10
├── data-model.md              # perfis, passos, problema, evidência
├── quickstart.md              # preparação, execução e fechamento
├── contracts/
│   └── roteiro-jornadas.md    # passos V, F, Q, R, T e esperado
├── problemas.md               # criado na execução (registro de problemas)
├── decisoes-autonomas.md
├── checklists/requirements.md
└── tasks.md                   # /speckit-tasks
```

### Source Code (repository root)

```text
frontend/src/
├── identity/  catalog/  pricing/  inventory/       # domínios da jornada de Venda
├── materials/ materialStock/ resources/            # Fabricação: cadastros
├── engineering/ costing/ valuation/ production/    # Fabricação: ficha, custo, ordens
└── app/(painel)/…                                  # rotas (sem rotas novas)

docs/frontend_admin_plano.md                        # Etapas, Evidências da etapa 15, Pontos a resolver

/tmp/claude-1000/s/968810665376/scratchpad/val15/   # VAL_DIR (fora do repositório)
├── backend.env  contas.json (600)  api.py  setup.py
└── pw/ (playwright-core)  roteiro-*.mjs  logs e capturas
```

**Structure Decision**: nenhuma estrutura nova no repositório. Alterações previstas: documentos
desta spec, `docs/frontend_admin_plano.md` e, somente se houver bloqueantes do painel, arquivos do
domínio afetado com seus testes.

## Complexity Tracking

Sem violações da constituição.
