# Contrato: roteiro das jornadas da etapa 24

Passos do lojista são feitos **pela interface**. Cada valor exibido é comparado com a API na mesma
conta. Os nomes levam o sufixo `S24`.

## V — Jornada da Parte 1 (P, Loja Alfa)

| Passo | Ação | Esperado |
| --- | --- | --- |
| V1 | Entrar com P e escolher a Loja Alfa | Todas as áreas no menu |
| V2 | Abrir cada área vazia (inclusive "Vitrine", "Frete", "Pedidos", "Indicadores" e o sino) | Vazio ou configuração inicial, sem erro; indicadores zerados |
| V3 | Criar a categoria "Camisetas S24" | Aparece na lista |
| V4 | Criar "Camiseta S24" com descrição, preço `89,90` e a categoria | Rascunho com os dados; a página do produto fica aberta |
| V5 | Criar variantes `CAM-S24-P` (sem preço próprio) e `CAM-S24-M` (preço `99,90`) | Preço efetivo R$ 89,90 e R$ 99,90 |
| V6 | Ativar o produto | "Ativo" |
| V7 | Definir estoque P = 10 e M = 5 | Saldos 10 e 5; histórico com cada mudança; `Idempotency-Key` enviada |
| V8 | Criar categoria de material e "Malha S24" (metro), custo `12,345678` | Custo exato, seis casas |
| V9 | Ficha de custos da variante P: 1,5 m de "Malha S24", mão de obra `10,00`, máquina `2,50`, perda `5` | Custo total e margem iguais aos da API |
| V10 | Enviar três fotos, reordenar e remover uma | Ordem mantida ao recarregar; a primeira é a principal |

## L — Jornada da Parte 2 (P, Loja Alfa)

| Passo | Ação | Esperado |
| --- | --- | --- |
| L0 | Pela API pública, antes de abrir | Loja fechada responde `404` |
| L1 | "Vitrine" → "Configurações": abrir a loja | "Aberta"; a API pública passa a responder |
| L2 | Publicar "Camiseta S24" | "Publicado e visível"; aparece na lista e na API pública |
| L3 | "Frete": preparo 1 dia; região "Capital S24" 01000-000 a 01999-999, "Padrão" R$ 10,00, 1 a 3 dias, grátis acima de R$ 500,00 | Um `PUT` com a configuração inteira; valores mantidos ao recarregar |
| L4 | Comprar o pedido 1: 2 × P, sem cupom | Criado `awaiting_payment`; total 189,80; saldo físico P continua 10 |
| L5 | Cotar com CEP 20000-000 | `422 shipping_not_available`; nenhum pedido criado |
| L6 | Abrir o sino | Aviso do pedido novo, não lido; leva ao detalhe e diminui o contador |
| L7 | Conferir o detalhe do pedido 1 | Itens, totais, contato, endereço e frete iguais aos da compra |
| L8 | Confirmar | "Confirmado"; pagamento "Pendente"; nenhum texto diz pago |
| L9 | Expedir | Um `POST …/shipment` com `Idempotency-Key`; saldo P = 8; uma saída "Venda" de 2 ligada ao pedido |
| L10 | Acrescentar "Em trânsito" e depois "Entregue" | Cada evento uma vez, com `Idempotency-Key`; atendimento "Entregue" |
| L11 | Comprar o pedido 2 (5 × M) e tentar comprar mais 1 × M | Nova compra indisponível: a reserva cobre o saldo |
| L12 | Cancelar o pedido 2 com motivo | "Cancelado" com o motivo; saldo M continua 5; M volta a poder ser comprada |
| L13 | Comprar o pedido 3 (1 × P) com o cupom de 10% e confirmar | Desconto R$ 8,99; total 90,91; detalhe igual à compra |
| L14 | Comprar o pedido 4 (5 × M), definir M = 2, confirmar e expedir | Recusa por falta de estoque; nada baixado; definir M = 6 (5 reservadas + 1 livre para L15) |
| L15 | Comprar o pedido 5 (1 × M) e deixá-lo aguardando | "Aguardando pagamento" |
| L16 | Retirar o produto da vitrine e abrir o pedido 3; publicar de novo | Pedido legível e com ações |
| L17 | "Indicadores" no período padrão (30 dias até hoje, na base nova) | Diferença desde V2 = pedidos confirmados (1, 3 e 4): 3 vendas, total 790,21 (frete grátis no 4 se o subtotal alcançar 500,00; não alcança: 499,50); estados, ticket médio e produtos iguais à API |

Conta de L17: pedido 1 = 179,80 + 10,00 = 189,80; pedido 3 = 89,90 − 8,99 + 10,00 = 90,91; pedido 4
= 499,50 + 10,00 = 509,50. Soma 790,21.

## Papéis (Loja Alfa)

Para cada conta, repetir V e L no que o papel permite, com dados próprios (sufixo `S24-<conta>`).
Conferir o menu, abrir pelo endereço cada área ausente (falta de permissão, sem consulta à área) e
tentar uma escrita proibida direto na API (`403`, sem efeito). P completa o que outro papel precisa.

| Conta | Menu | Faz | Não faz |
| --- | --- | --- | --- |
| A (`auditor`) | Visão geral, Categorias, Produtos, Materiais, Vitrine, Frete, Pedidos, Indicadores, Equipe | Lê todas, inclusive custos, fotos, estoque e sino | Nenhuma ação de escrita visível |
| C (`catalog_manager`) | Visão geral, Categorias, Produtos, Vitrine | V3 a V6, custos sem oferecer materiais, V10, L2; conteúdo da vitrine | Estoque, materiais, configurações da vitrine (só leitura), frete, pedidos, indicadores |
| I (`inventory_manager`) | Visão geral, Categorias, Produtos, Materiais | V7; vê catálogo e materiais; histórico com "Venda" sem ligação ao pedido | Escrita de catálogo e de cadastro de materiais; vitrine, frete, pedidos, indicadores |
| K (`customer_manager`) | Visão geral, Pedidos, Indicadores | Em dois pedidos próprios de 1 × P, comprados pela API pública: L6 a L10 no primeiro e L6, L7 e o cancelamento de L12 no segundo; depois L17 | Catálogo, estoque, materiais, vitrine, frete |

Se `/identity` divergir da tabela, vale `/identity`; a divergência é registrada.

## B — Loja Beta e troca de loja

| Passo | Ação | Esperado |
| --- | --- | --- |
| B1 | Com P, trocar para a Beta e repetir V2 a V10, L0 a L12 e L17, com sufixo `S24-B` e valores próprios | Jornada completa; numeração de pedidos e indicadores próprios da Beta |
| B2 | Com cada área da Alfa carregada, trocar para a Beta: categorias, produtos, detalhe do produto, estoque, materiais, custos, fotos, vitrine, frete, pedidos (lista e detalhe), sino e indicadores | Nenhum dado da Alfa aparece; detalhe da Alfa não é exibido na Beta |
| B3 | Em cada área de B2, segurar uma consulta da Alfa, trocar e liberar a resposta | Resposta descartada |
| B4 | Alterar o frete e um conteúdo da vitrine sem salvar e pedir a troca | Pede o descarte; cancelar mantém o digitado |
| B5 | Com C, trocar para a Beta | Menu e ações passam a ser os de `inventory_manager` |
| B6 | Voltar para a Alfa com P | Dados da Alfa recarregados; nada `S24-B` |

## X — Verificações transversais

- X1: nenhuma mutação repetida automaticamente; chave de idempotência em estoque, expedição e eventos.
- X2: nenhum texto de "Pedidos", "Indicadores", sino ou "Vitrine" afirma pagamento ou dinheiro recebido.
- X3: sem erro no console do navegador além das recusas provocadas.
- X4: a 360 px, sem rolagem horizontal em cada área das duas jornadas.
- X5: registros sem senha, token, `Authorization` ou e-mail das contas.
