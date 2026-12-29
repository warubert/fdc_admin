# Decisões autônomas — Validação da Parte 2

Decisões tomadas sem consulta ao usuário depois do clarify, com fase, contexto, opções, escolha e justificativa.

## D1 — P é proprietário das duas lojas (plan)

- **Contexto**: o backend não cria uma segunda loja, e na etapa 15 P era só `catalog_manager` na Beta.
- **Opções**: (a) P `owner` da Beta por SQL na base nova; (b) repetir o arranjo da etapa 15.
- **Escolha**: (a). C fica com papel diferente em cada loja.
- **Justificativa**: com (b), a falta de permissão esconderia um vazamento de pedidos, frete ou
  indicadores na troca.

## D2 — Painel não é reiniciado; CI roda numa cópia (plan)

- **Contexto**: `npm ci` quebra o `next dev` que já estava no ar em 5173 e não foi iniciado aqui.
- **Opções**: (a) copiar a árvore para fora do repositório; (b) parar e subir o painel.
- **Escolha**: (a). O reinício do backend foi autorizado no clarify; o do painel, não.

## D3 — Cupom criado pela API (plan)

- **Contexto**: comparar desconto exige um cupom, e cupons estão fora do painel.
- **Opções**: (a) criá-lo pela API como preparação; (b) não validar desconto.
- **Escolha**: (a). Cobre o desconto no pedido e nos indicadores sem ampliar o escopo.

## D4 — Alcance da "regressão completa" (plan)

- **Contexto**: o clarify pede as duas jornadas em todos os papéis do gate e com duas lojas, mas
  nenhum papel restrito pode executar todos os passos.
- **Opções**: (a) cada papel executa o que pode e tem o resto conferido como negado; P repete as
  jornadas na Beta; (b) todos os papéis também nas duas lojas.
- **Escolha**: (a). Papéis do gate: auditor, gestor de catálogo, de estoque e de clientes.
- **Justificativa**: (b) repetiria as mesmas permissões sem cobrir regra nova.

## D5 — Áreas com formulário alterado na troca de loja (analyze)

- **Contexto**: a spec pedia a troca com formulário alterado em todas as áreas, mas várias não têm
  formulário que fique aberto durante a troca.
- **Opções**: (a) exigir em frete e conteúdo da vitrine; (b) exigir em todas.
- **Escolha**: (a). São os formulários de página inteira da Parte 2; os demais são cobertos pelos
  testes existentes.

## D6 — Bucket de fotos próprio (implement)

- **Contexto**: o `.env.example` usa o bucket `fdc-local`, compartilhado com as outras bases, e a
  sessão não pode alterar outro bucket.
- **Opções**: (a) criar o bucket `fdc-admin-stage24` só para a base nova; (b) enviar as fotos ao
  `fdc-local`.
- **Escolha**: (a).
- **Justificativa**: nenhum objeto existente é tocado; o bucket permanece junto da base nova.

## D7 — Jornadas da Alfa passo a passo (implement)

- **Contexto**: os seletores da interface só se confirmam com a tela aberta, e a loja nova só permite
  uma passagem pelos passos "vazio" e "fechada".
- **Opções**: (a) executar V e L na Alfa passo a passo no navegador automatizado, consolidar em
  `v.mjs` e `l.mjs` e rodá-los na Beta; (b) escrever os roteiros às cegas e recriar a base a cada
  erro.
- **Escolha**: (a). Na execução, os roteiros cobriam V2–V10, L0–L12, L17, B2 e B3; L13–L16 e B4–B6
  foram acrescentados a eles depois (T035), sem nova execução.
- **Justificativa**: o esperado continua o do roteiro, fixado antes; (b) exigiria várias bases.

## D8 — Material criado por engano do roteiro (implement)

- **Contexto**: em V8, o seletor do script escolheu "Centímetro" no lugar de "Metro", e a
  unidade-base não pode ser alterada.
- **Opções**: (a) renomear e inativar pela interface e criar "Malha S24" em metro; (b) recriar a
  base.
- **Escolha**: (a).
- **Justificativa**: não é defeito do painel e não afeta custos, vendas nem indicadores.
