# Implementation Plan: Validação da Parte 2 (jornada da venda)

**Branch**: `main` (sem branch dedicada; nenhuma foi solicitada) | **Date**: 2026-12-29 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/019-validacao-parte-2/spec.md`

## Summary

Etapa 24 do plano do Admin: validar o painel de ponta a ponta contra o backend local, numa base nova.
O proprietário executa a jornada da Parte 1 (entrar → fotos) e, com o mesmo produto, a da Parte 2
(abrir a loja → indicadores). As duas são repetidas em quatro papéis e na segunda loja, com troca de
loja em cada área. O navegador é automatizado por roteiros fora do repositório; a compra usa a API
pública, porque a loja pública ainda não existe. Só bloqueantes do painel são corrigidos, com TDD.
Nenhuma tela, rota ou capacidade nova.

## Technical Context

**Language/Version**: TypeScript (Next.js 16, React 19) em `frontend/`; Node conforme `.nvmrc`.
Roteiros em Node (ESM), fora do repositório.

**Primary Dependencies**: as do lockfile. Para o roteiro, `playwright-core@1.56.1` só em `VAL_DIR`,
com o Chromium já instalado em `~/.cache/ms-playwright/chromium-1194/chrome-linux/chrome`.

**Storage**: nada no painel. Base PostgreSQL nova `fdc_admin_stage24` no Compose do backend; fotos no
object storage local.

**Testing**: roteiro no navegador com o backend real (aceite); Vitest + Testing Library para a suíte
existente e para cada correção.

**Target Platform**: navegador em `http://localhost:5173`; API em `http://localhost:3000`.

**Project Type**: aplicação web (frontend administrativo); backend no repositório irmão.

**Performance Goals**: não se aplica (validação funcional).

**Constraints**: credenciais fora do repositório e dos logs; bases existentes intocadas; ambiente
devolvido à base anterior no final; correções mínimas; nenhuma dependência nova no repositório; sem
commit, push ou branch; backend e contratos sem alteração.

**Scale/Scope**: 2 jornadas, 4 papéis além do proprietário, 2 lojas, 5 contas.

## Constitution Check

_GATE: Must pass before Phase 0 research. Re-check after Phase 1 design._

| Princípio | Situação | Como é atendido |
| --- | --- | --- |
| I. Backend como autoridade | ✅ | Valores comparados com a API; defeitos do backend viram pendência, sem contorno. |
| II. Contratos | ✅ | Nenhum contrato muda; `api:generate` sem diferença é verificação obrigatória. |
| III. Tenant | ✅ | Troca de loja em cada área, com dados, consulta atrasada e formulário alterado. |
| IV. Credenciais e dados | ✅ | Segredos em `SEC_DIR` (700/600); compradores fictícios; varredura final. |
| V. Integridade | ✅ | Comparação de decimais como texto; `Idempotency-Key` e ausência de repetição conferidas. |
| VI. Testes primeiro | ✅ | Esperado definido antes da execução; correção começa por teste que falha. |
| VII. Escopo | ✅ | Sem telas novas; só bloqueantes corrigidos. |
| VIII. Práticas de design | ✅ | Correção no domínio e na camada do defeito, com o teste ao lado. |

Re-check pós-design: sem violações.

## Fronteiras e camadas envolvidas

A validação atravessa `identity`, `team`, `catalog`, `inventory`, `materials`, `storefront`,
`content`, `shipping`, `orders`, `notifications` e `salesMetrics` em `frontend/src/`. Uma correção,
se houver, fica no domínio do defeito e na camada responsável (função pura, slice/thunk, gateway ou
componente).

## Project Structure

### Documentation (this feature)

```text
specs/019-validacao-parte-2/
├── spec.md  plan.md  research.md  data-model.md  quickstart.md  tasks.md
├── contracts/roteiro-jornadas.md   # passos e resultados esperados
├── problemas.md                    # criado na execução
├── decisoes-autonomas.md  handover-implement.md
└── checklists/requirements.md
```

### Source Code (repository root)

```text
docs/frontend_admin_plano.md   # etapa 24, evidências, pontos a resolver, gate
frontend/src/<domínio>/        # só se houver bloqueante do painel, com teste ao lado

# Fora do repositório
VAL_DIR = /tmp/claude-1000/s/539182639104/scratchpad/val24        # roteiros, registros, capturas
SEC_DIR = /home/will/.local/share/fdc-validacao/etapa24           # contas.json, backend.env (600)
```

**Structure Decision**: nenhuma estrutura nova no repositório.

## Complexity Tracking

Sem violações da constituição.
