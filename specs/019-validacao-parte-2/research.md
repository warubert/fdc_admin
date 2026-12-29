# Research: Validação da Parte 2

## R1 — Compra sem loja pública

- **Decision**: roteiro pela API pública (`/api/v1/public/stores/{slug}`): `POST /cart` (guarda o
  `cart_token`), `POST /cart/items`, `POST /cart/coupon` quando houver cupom,
  `POST /cart/shipping-quote`, `POST /checkout` com `Idempotency-Key`.
- **Rationale**: escolha do clarify; é o fluxo que a loja usará
  ([contrato](../../docs/openapi-public-storefront.yaml)).
- **Alternatives considered**: página descartável ou esperar a loja (recusadas no clarify).

## R2 — Base nova e segunda loja

- **Decision**: `fdc_admin_stage24`, com `sqlx migrate run` e `bootstrap-owner` (Loja Alfa,
  `loja-alfa`). A Loja Beta (`loja-beta`) e a membership `owner` de P nela entram por SQL só nessa
  base. As demais contas entram por convite feito na página "Equipe" e aceito pela API com o token
  do MailCatcher.
- **Rationale**: o backend só cria loja no bootstrap, que exige base vazia. P como dono das duas
  lojas abre todas as áreas em ambas, e a troca não fica mascarada por falta de permissão.
- **Alternatives considered**: P como `catalog_manager` na Beta (etapa 15): esconderia pedidos e
  frete. A mudança de papel na troca fica com C, que é `inventory_manager` na Beta.

## R3 — Backend e painel locais

- **Decision**: a porta 3000 é fixa no backend, então o processo atual (base `fdc_admin_stage15`) é
  encerrado pelo PID e outro sobe com o `backend.env` novo; ao final, o original volta com
  `/home/will/.local/share/fdc-validacao/backend.env`. O painel em 5173 já está no ar, fala com a
  mesma URL e **não** é parado nem reiniciado.
- **Rationale**: o usuário autorizou reiniciar o backend ao escolher a base nova; não autorizou parar
  o painel.

## R4 — Verificações da CI sem derrubar o painel

- **Decision**: rodar os comandos da CI numa cópia da árvore (`rsync` com `.git`, sem
  `node_modules`, `.next` nem `.vitest`) em `VAL_DIR/gates/`.
- **Rationale**: `npm ci` com o `next dev` no ar quebra o painel. Correções são desenvolvidas na
  árvore real, com `npx vitest run <arquivo>`, e a cópia é refeita antes de cada rodada.

## R5 — Comparação de valores

- **Decision**: em cada passo, ler o texto da tela e a resposta da API na mesma conta e comparar o
  decimal como texto (`"89.90"` ↔ `R$ 89,90`), sem ponto flutuante. Totais dos pedidos são somados
  em centavos inteiros e comparados com os indicadores.
- **Rationale**: Princípio V. Definições do contrato de pedidos: venda é pedido `confirmed`,
  expedido ou não; o dia é o da criação no fuso da loja; `by_status` lista quatro estados.

## R6 — Reserva e estoque

- **Decision**: conferir o saldo físico no painel e a disponibilidade pelo carrinho público
  (`purchase_state`). O pedido reserva; só a expedição baixa o saldo; o cancelamento libera a
  reserva.
- **Rationale**: `StockBalance` só traz `quantity`, sem reservas.

## R7 — Papéis e permissões esperadas

- **Decision**: o esperado vem de `/identity` e de `src/identity.rs` do backend, fixado em
  [roteiro-jornadas.md](contracts/roteiro-jornadas.md) antes da execução.

## R8 — Troca de loja com resposta atrasada

- **Decision**: interceptar a consulta da área no navegador, segurar a resposta, trocar de loja,
  liberar e conferir que nada da loja anterior aparece.

## R9 — Credenciais e dados pessoais

- **Decision**: segredos aleatórios só em `SEC_DIR` (700; arquivos 600); compradores com e-mail
  `@example.test`; roteiros não imprimem tokens; varredura do diff e dos registros no final.
