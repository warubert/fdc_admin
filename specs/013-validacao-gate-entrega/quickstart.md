# Quickstart: Validação do gate de entrega (etapa 15)

Guia para preparar o ambiente, executar as jornadas e registrar o resultado. Os passos e os
resultados esperados estão no [roteiro](contracts/roteiro-jornadas.md); o formato do registro de
problemas, no [modelo](data-model.md).

## Pré-requisitos

- Node conforme `.nvmrc` (24.13.1); `npm ci` em `frontend/`.
- Repositório irmão `../fdc_backend` na `main`, Docker Compose do backend, `sqlx-cli` e `cargo`.
- Google Chrome instalado (Playwright usa `channel: 'chrome'`).
- `VAL_DIR=/tmp/claude-1000/s/968810665376/scratchpad/val15` (fora do repositório). Os scripts da
  etapa 14 em `/tmp/claude-1000/s/763984471885/scratchpad/val14/` (`api.py`, `reset.py`,
  `pw/lib.mjs`, `pw/package.json`) servem de ponto de partida; contas e base dela **não** são usadas.

## 1. Linha de base

Em `frontend/`: executar os gates da CI (ver [research R8](research.md#r8--gates-e-evidências)) e
registrar o resultado. Falha aqui é registrada antes da sessão.

## 2. Ambiente

1. `docker compose start` em `../fdc_backend` (sem remover volumes); conferir MailCatcher em
   `127.0.0.1:1080`.
2. Criar a base nova `fdc_admin_stage15` no Postgres do Compose; gerar `VAL_DIR/backend.env` a
   partir do `.env.example` do backend com `DATABASE_URL` para ela, `JWT_SECRET` e
   `RATE_LIMIT_SECRET` aleatórios e `CORS_ALLOWED_ORIGINS=http://localhost:5173`.
3. `sqlx migrate run`; confirmar que não há usuário nem tenant; `cargo run -- bootstrap-owner` com
   as quatro `FDC_BOOTSTRAP_*` (Loja Alfa; senha aleatória, sem histórico do shell).
4. `cargo run` (porta 3000) e `/api/v1/health/ready`; `npm run dev` em `frontend/` (porta 5173).
5. Convidar Q (`auditor`) e R (`catalog_manager`) na Alfa com P e aceitar pelos tokens do
   MailCatcher; inserir por SQL a Loja Beta e a membership `catalog_manager` de P nela.
6. Salvar `VAL_DIR/contas.json` (600) com P, Q e R. Nunca copiar valores para o repositório.

## 3. Jornadas

Executar, nesta ordem, V, F, Q, R e T do roteiro, conferindo os valores com a API a cada passo e
coletando requisições e console. Cada observação vai para `problemas.md`.

## 4. Correções

Para cada bloqueante do painel: teste que falha → correção mínima → teste passa → suíte → repetir
a jornada a partir do passo afetado ([research R7](research.md#r7--correção-de-bloqueantes)).

## 5. Fechamento

1. Gates da CI depois da última correção, com resultado real.
2. Varredura de console e logs por credenciais (R9).
3. Atualizar o plano do Admin: "Evidências da etapa 15" (resumo) e "Pontos a resolver"
   (pendências abertas); a etapa 15 só passa a "(concluída)" depois do aceite do lojista.

## Resultado esperado

- V e F concluídas do primeiro ao último passo com P; valores idênticos aos da API.
- Q, R e T sem ação de escrita indevida, sem custo sem permissão, sem dados de outra loja.
- `problemas.md` completo; bloqueantes do painel corrigidos com teste; gates verdes.
