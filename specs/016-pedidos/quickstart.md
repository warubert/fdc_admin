# Quickstart: validar os pedidos (etapa 21)

## Automatizado (a partir de `frontend/`)

```bash
npm ci
npm run lint
npm run format:check
npm test
npm run api:generate
git ls-files --error-unmatch src/api/generated/identity.ts src/api/generated/catalog.ts src/api/generated/inventory.ts src/api/generated/materials.ts src/api/generated/storefront.ts src/api/generated/shipping.ts src/api/generated/orders.ts src/api/generated/notifications.ts
git diff --exit-code -- src/api/generated
npm run build
```

`src/api/generated/notifications.ts` é novo nesta etapa: depois do primeiro `api:generate` ele
precisa ser adicionado ao índice (`git add`) para o `ls-files` passar; o agente não faz commit.

Testes focados: `npx vitest run src/orders src/notifications src/inventory src/identity
src/team/domain src/shared`. Se o filtro do vitest criar `frontend/.vitest/`, apague-o antes do
`format:check`.

## Manual com backend local (aceite, FR-030)

Pré-requisitos: backend em `http://localhost:3000` em `main` com as migrações da Parte 2 aplicadas
(`sqlx migrate run`), painel em `http://localhost:5173` (`npm run dev`; limpar `.next/dev` após
`npm ci`). Usar a base dedicada e as contas de validação mantidas fora do repositório (ver
"Preparação local" no [plano do Admin](../../docs/frontend_admin_plano.md)): proprietário, auditor
e gestor de catálogo da Loja Alfa, a Loja Beta para a troca, e uma conta com papel
`customer_manager` na Loja Alfa (criar por convite na página "Equipe" ou na base dedicada, se não
existir). Nunca rodar bootstrap em base compartilhada. Não registrar credenciais, tokens, contato
nem endereço de compradores.

Massa: criar pela API pública da Loja Alfa (carrinho de convidado, item de produto publicado,
cotação por CEP da região de frete, checkout com `Idempotency-Key`) ao menos quatro pedidos (A, B,
C, D), um deles com cupom se houver, e deixar uma variante com saldo menor que a quantidade de um
pedido (E) para a falta de estoque.

1. **Menu e lista**: como proprietário, "Pedidos" aparece no menu; a lista mostra os pedidos do mais
   novo ao mais antigo com Pedido "Aguardando pagamento", Pagamento "Pendente" e Atendimento "Não
   expedido". Nenhum texto diz "pago".
2. **Filtros**: filtrar por "Aguardando pagamento" e pelo período de hoje; filtrar pelo número de B.
   Esperado: só os pedidos correspondentes; recarregar mantém os filtros e a página; data final
   anterior à inicial mostra erro no campo sem consultar.
3. **Detalhe**: abrir A. Esperado: itens, totais, cupom, contato, endereço, frete com a previsão,
   prazo de pagamento; valores iguais aos da compra.
4. **Confirmar**: confirmar A. Esperado: diálogo dizendo que não registra pagamento; depois
   "Confirmado", data de confirmação, sem prazo; Pagamento continua "Pendente".
5. **Cancelar**: cancelar B com "Outro" sem observação (erro no campo, nada enviado), depois com
   observação. Esperado: "Cancelado", motivo "Outro" e a observação; Pagamento "Cancelado".
6. **Transição recusada**: com C aberto em duas abas, cancelar numa e confirmar na outra.
   Esperado: mensagem de estado que não permite a operação e o detalhe atualizado como cancelado.
7. **Expedir**: confirmar D e expedir com transportadora e código. Esperado: Atendimento
   "Expedido", expedição com o primeiro evento; um único `POST …/shipment` com `Idempotency-Key`
   na aba de rede.
8. **Reenvio**: com o DevTools em "Offline" no momento do envio, acrescentar o evento "Em trânsito";
   voltar a "Online" e "Tentar de novo". Esperado: o reenvio usa a mesma `Idempotency-Key` e só há
   um evento "Em trânsito".
9. **Encerramento**: acrescentar "Entregue". Esperado: Atendimento "Entregue" e "Acrescentar
   evento" some. Evento com instante futuro é recusado no campo antes do envio.
10. **Falta de estoque**: confirmar E e expedir. Esperado: "Falta estoque para expedir todos os
    itens. Nada foi baixado."; o pedido continua confirmado e não expedido.
11. **Estoque**: abrir o estoque da variante expedida em 7. Esperado: movimento "Venda" com link
    para o pedido D.
12. **Sino**: criar mais um pedido pela API pública e recarregar o painel. Esperado: o sino mostra 1
    não lido; abrir o sino e o aviso "Pedido novo nº N" leva ao detalhe e o contador diminui.
13. **Cliente**: num pedido com cliente (comprador com conta), "Ver pedidos deste cliente" abre a
    lista filtrada com "Cliente selecionado"; remover o filtro volta à lista completa.
14. **Gestor de clientes**: entrar como `customer_manager`. Esperado: "Pedidos" no menu e todas as
    ações disponíveis.
15. **Auditor**: entrar como auditor. Esperado: lista e detalhe sem botões de ação; sino visível.
16. **Gestor de catálogo**: entrar como gestor de catálogo. Esperado: sem "Pedidos" no menu;
    `/pedidos` com acesso negado; no estoque, "Venda" sem link.
17. **Troca de loja**: com a lista ou o detalhe abertos, trocar para a Loja Beta. Esperado: nada da
    Loja Alfa permanece (lista recarregada na página 1; detalhe aberto mostra "Pedido não
    encontrado"); o sino é recarregado para a Loja Beta.
18. **Tela pequena**: em 360 px, lista e detalhe sem rolagem horizontal.

Registrar o resultado de cada passo nas evidências da etapa 21 no plano do Admin.
