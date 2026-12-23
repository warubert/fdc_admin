# Research: Validação do gate de entrega (etapa 15)

Decisões de Phase 0. Não há `NEEDS CLARIFICATION` em aberto: o clarify de 23/12/2026 decidiu quem
executa, a base, o escopo dos testes automatizados, o perfil sem custo e o registro de problemas.

## R1 — Execução das jornadas

- **Decision**: o agente executa as jornadas com `playwright-core` e Google Chrome
  (`channel: 'chrome'`, headless), sobre `next dev` em `http://localhost:5173`, contra o backend da
  `main` de `../fdc_backend` em `127.0.0.1:3000`. Scripts, contas e logs ficam num diretório de
  trabalho fora do repositório (`VAL_DIR`, ver quickstart), nunca versionados.
- **Rationale**: decisão do clarify (FR-016); é o mesmo mecanismo das etapas 3 a 14, já provado
  neste ambiente; mantém o repositório sem dependência nova (Princípio VII) e sem credenciais
  (Princípio IV).
- **Alternatives considered**: lojista executando com roteiro guiado (recusado no clarify);
  Playwright versionado no repositório (recusado no clarify: dependência nova e fora da CI).

## R2 — Base de dados e contas

- **Decision**: base PostgreSQL nova e dedicada `fdc_admin_stage15`, no Postgres do Compose do
  backend, com `sqlx migrate run` e `cargo run -- bootstrap-owner` (lojista **P**, proprietário da
  "Loja Alfa"). Perfis restritos pelo fluxo real de convite na Alfa (token no MailCatcher):
  **Q** = `auditor` (sem escrita) e **R** = `catalog_manager` (sem custo). Segunda loja "Loja
  Beta" e a membership de P nela (`catalog_manager`) inseridas por SQL só na base dedicada, com as
  mesmas colunas do bootstrap.
- **Rationale**: clarify (base nova; R por convite). O backend só cria tenant pelo
  `bootstrap-owner`, que exige base vazia; a etapa 3 usou o mesmo recurso para a Beta (plano,
  "Evidências da etapa 3"). Ter P como `catalog_manager` na Beta verifica, na troca de loja, tanto o
  isolamento de dados quanto a mudança de permissões (Beta sem custo nem produção).
- **Alternatives considered**: reusar `fdc_admin_stage3` (recusado no clarify); P como `owner` da
  Beta (não verificaria a mudança de permissões na troca); criar a Beta por outro bootstrap (exige
  base vazia, impossível).
- **Segurança**: senhas aleatórias geradas fora do repositório; arquivo de contas com permissão
  600; nada de credenciais em comandos versionados, logs, capturas ou `problemas.md`.

## R3 — Pré-requisitos implícitos da jornada de Fabricação

- **Decision**: a jornada de Fabricação inclui, pela interface, os cadastros sem os quais ela não
  fecha: **função e colaborador** (o apontamento de mão de obra exige `employee_id`, contrato de
  produção) e **taxa de overhead vigente** (sem ela a estimativa fica incompleta com
  `overhead_rate_missing` e fixar o padrão responde `409 incomplete_estimate`, ADR-022). O preço da
  variante vem da jornada de Venda (margem no resumo do produto).
- **Rationale**: o gate lista os passos de alto nível; esses cadastros são passos necessários das
  etapas 10 e 12 e continuam sendo feitos pela interface (FR-003). Registrado em
  `decisoes-autonomas.md`.
- **Alternatives considered**: criar função/colaborador/overhead pela API (viola FR-003); omitir o
  apontamento de mão de obra (viola FR-002).

## R4 — Conferência com a API

- **Decision**: depois de cada passo com valor (preço, saldo, custo do material, estimativa,
  padrão, custo real, variação, saldo da variante), um helper consulta a mesma rota com a mesma
  conta e compara o texto exibido com o valor da API, formatado pelas regras do painel (BRL com duas
  casas, custos unitários com seis, sem arredondamento). Divergência é problema bloqueante
  (integridade de valores).
- **Rationale**: FR-004 e SC-002; a API é a autoridade (Princípio I).

## R5 — Repetições de permissão e troca de loja

- **Decision**:
  - Q (`auditor`): percorre as telas das duas jornadas; espera dados visíveis e nenhuma ação de
    escrita; uma tentativa direta de rota de escrita (navegação por URL de formulário, se houver)
    mostra a recusa da API sem revelar dados.
  - R (`catalog_manager`): percorre catálogo, preço e estoque da variante; registra-se que nenhuma
    requisição a `/admin/costing/*`, `/inventory/valuation*` ou campos de custo é feita e que custo,
    valor e margem não aparecem; áreas de Produção e Custos não são oferecidas.
  - P com duas lojas: troca Alfa → Beta com tela carregada e com consulta atrasada (interceptação
    no navegador que segura a resposta da Alfa); nenhum dado da Alfa aparece na Beta e as áreas da
    Beta seguem o papel `catalog_manager`.
- **Rationale**: FR-005 a FR-007 e SC-003; o atraso por interceptação foi o método das etapas 3 a
  14.

## R6 — Registro e triagem de problemas

- **Decision**: `problemas.md` no `FEATURE_DIR`, uma entrada por problema com os campos do
  [modelo](data-model.md). Bloqueante = impede concluir uma jornada **ou** viola segurança,
  isolamento, permissão ou integridade de valores (FR-010). Causa: painel, backend ou ambiente.
  Só bloqueantes do painel são corrigidos.
- **Rationale**: clarify (registro na spec + plano) e plano ("corrigir somente os que bloquearem").

## R7 — Correção de bloqueantes

- **Decision**: para cada bloqueante do painel: (1) teste Vitest perto do módulo reproduzindo o
  defeito, executado e falhando; (2) menor correção; (3) teste passando; (4) suíte e gates; (5)
  jornada afetada repetida a partir do passo do defeito até o fim. Sem refatorações, telas ou rotas
  novas. Correção que exigiria capacidade de etapa futura ou mudança do backend vira pendência.
- **Rationale**: Princípios VI, VII e VIII; FR-011.

## R8 — Gates e evidências

- **Decision**: gates da CI executados de `frontend/` antes da sessão (linha de base) e depois da
  última correção: `npm ci`, `npm run lint`, `npm run format:check`, `npm test`,
  `npm run api:generate`, `git ls-files --error-unmatch` dos oito tipos, `git diff --exit-code --
  src/api/generated`, `npm run build`. O diretório `frontend/.vitest/` que o RTK cria ao filtrar o
  vitest é apagado antes do `format:check`. Resultado em "Evidências da etapa 15" no plano.
- **Rationale**: constituição ("Fluxo de Desenvolvimento e Gates"); FR-013, FR-014.

## R9 — Higiene de dados sensíveis

- **Decision**: o roteiro coleta o console do navegador e as requisições; ao final procura por
  senha, e-mail das contas, token e `Authorization` no console e nos logs gerados; nenhuma captura
  de tela com dados pessoais é versionada (capturas ficam em `VAL_DIR`).
- **Rationale**: FR-015, Princípio IV.

## R10 — Versão do backend

- **Decision**: usar a `main` de `../fdc_backend` como está (último commit conhecido `e6e40c3`);
  registrar o commit usado nas evidências. Sem alterações no backend.
- **Rationale**: premissa da spec; problemas do backend viram pendências.
