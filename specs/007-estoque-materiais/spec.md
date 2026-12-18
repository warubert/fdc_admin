# Feature Specification: Estoque de materiais — saldo, histórico, movimentos e disponibilidade

**Feature Branch**: `feat/estoque-materiais`

**Created**: 2026-12-18

**Status**: Draft

**Input**: User description: "Etapa 9 do plano do Admin (docs/frontend_admin_plano.md, linha
'9. Estoque de materiais'): saldo, histórico e movimentos manuais na unidade escolhida;
disponibilidade com as reservas ativas da produção. Aceite: movimento usa chave de idempotência;
motivos da produção aparecem no histórico, mas não no registro manual; disponibilidade negativa é
exibida sem erro."

**Referências**: [plano do Admin](../../docs/frontend_admin_plano.md) (Etapa 9, "Regras
importantes", "Pontos a resolver" 6, "Gate de entrega" jornada 2, "Evidências da etapa 8" — o
analisador `parseMaterialQuantityInput` ficou pronto para esta etapa),
[contrato de matérias-primas](../../docs/openapi-admin-materials.yaml) v1.2.0
(`GET /admin/inventory/materials/{material_id}/stock`, `GET`/`POST
/admin/inventory/materials/{material_id}/movements`, esquemas `MaterialStockBalance`,
`MaterialStockMovement`, `MaterialStockMovementRequest`, `MovementReason`, `UserMovementReason`),
[contrato de estoque](../../docs/openapi-admin-inventory.yaml) v1.3.0
(`GET /admin/inventory/materials/{material_id}/availability`, esquema `MaterialAvailability`),
[ADR-003](../../docs/decisions/ADR-003-autorizacao-equipe-auditoria.md) (papéis e permissões),
[ADR-007](../../docs/decisions/ADR-007-materias-primas-e-unidades.md) (unidade-base imutável,
conversões, seis casas sem arredondamento, saldo nunca negativo, material inativo não movimenta,
movimentos append-only e idempotentes),
[ADR-018](../../docs/decisions/ADR-018-valorizacao-estoque.md) (`unit_cost` opcional),
[ADR-023](../../docs/decisions/ADR-023-producao.md) (reservas e disponibilidade = saldo físico −
reservas ativas, podendo ser negativa),
[ADR-013](../../docs/decisions/ADR-013-estado-frontend-redux.md),
[ADR-024](../../docs/decisions/ADR-024-estilos-frontend-tailwind.md),
[constituição](../../.specify/memory/constitution.md) (v1.3.0, Princípios I a VIII),
[spec de estoque de variantes](../005-estoque-variantes/spec.md) (padrão de saldo, histórico,
diálogo de movimento, idempotência e resultado incerto) e
[spec de matérias-primas](../006-materias-primas/spec.md) (área "Materiais", página do material,
unidades e conversões, troca de loja).

## Clarifications

### Session 2026-12-18

- Q: Onde fica o estoque de um material (saldo, histórico, disponibilidade e registro)? → A: Numa
  página própria, `/materiais/[materialId]/estoque`, aberta pela ação "Estoque" da página do
  material (padrão da etapa 7); a página do material continua com cadastro e conversões.
- Q: Entradas e ajustes positivos de material têm o campo opcional de custo unitário
  (`unit_cost`)? → A: Sim, como na etapa 7: campo opcional "Custo unitário (R$)", por unidade
  escolhida, até seis casas, só para quem tem `inventory.costs.read` além de
  `inventory.stock.adjust`, só em entrada e ajuste positivo, enviado como texto decimal exato
  (resolve o ponto 6 do plano para materiais).
- Q: A lista `/materiais` ganha uma coluna de saldo? → A: Não; o saldo aparece só na página de
  estoque do material.
- Q: Em qual branch trabalhar? → A: `feat/estoque-materiais`, criada a partir da `main`; sem commit
  nem push sem pedido.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Consultar saldo e histórico de um material (Priority: P1)

O membro com leitura de materiais e de estoque abre um material e vê o saldo atual na
unidade-base e o histórico de movimentos, do mais recente ao mais antigo: data e hora no fuso da
loja, tipo (entrada, saída ou ajuste), quantidade informada na unidade escolhida pelo operador,
a quantidade correspondente na unidade-base quando a unidade for outra, motivo, observação e saldo
resultante. Movimentos de recebimento de compras e da produção aparecem com rótulos próprios.

**Why this priority**: o saldo e o histórico são a base auditável do estoque de materiais e são
pré-requisito para registrar movimentos e para a jornada de fabricação do gate de entrega.

**Independent Test**: abrir o estoque de um material com movimentos em unidades diferentes (por
exemplo, entrada em cm num material em m) e conferir saldo, ordem, quantidades, motivos e saldos.

**Acceptance Scenarios**:

1. **Given** um material em metros com saldo "12.5", **When** o estoque do material é aberto,
   **Then** o saldo aparece como "12,5 m", sem arredondamento nem zeros acrescentados.
2. **Given** um movimento de entrada de 150 cm num material em metros, **When** o histórico é
   exibido, **Then** a linha mostra "+150 cm" e a equivalência "+1,5 m", o motivo e o saldo após o
   movimento em metros.
3. **Given** movimentos com motivos `purchase_receipt`, `production_consumption`,
   `production_loss` e `production_return`, **When** o histórico é exibido, **Then** eles aparecem
   como "Recebimento de compra", "Consumo da produção", "Perda da produção" e "Devolução da
   produção".
4. **Given** um material sem movimentos, **When** o estoque é aberto, **Then** o saldo "0" na
   unidade-base e a mensagem "Nenhum movimento registrado." são exibidos.
5. **Given** mais movimentos do que cabem numa página (25), **When** o membro pede os mais
   antigos, **Then** a próxima página é carregada, é possível voltar, e no fim do histórico a ação
   de avançar não é oferecida.
6. **Given** a consulta do saldo ou do histórico falha, **When** a resposta chega, **Then** a falha
   é informada com nova tentativa só daquela consulta, sem apagar o que já foi exibido.
7. **Given** um motivo, tipo ou unidade desconhecidos na resposta, **When** o histórico é exibido,
   **Then** o movimento aparece com um rótulo genérico ("Outro motivo") em vez de falhar a lista.
8. **Given** um membro sem `inventory.stock.read`, **When** abre o material, **Then** nenhuma
   informação nem consulta de estoque do material é feita, e o restante da página continua
   funcionando.

---

### User Story 2 - Registrar entrada, saída ou ajuste na unidade escolhida (Priority: P1)

O membro com `inventory.stock.adjust` registra um movimento manual: escolhe o tipo (entrada, saída
ou ajuste), a unidade (a unidade-base ou uma conversão habilitada do material), a quantidade com
até seis casas decimais (positiva em entrada e saída; diferença com sinal no ajuste), o motivo
(somente os sete motivos manuais) e a observação, obrigatória quando o motivo é "Outro". O
movimento é enviado com uma chave de idempotência gerada uma vez por intenção; saldo e histórico
são atualizados somente depois da confirmação do servidor.

**Why this priority**: é a entrega central da etapa e o passo "registrar entrada de material" da
jornada de fabricação do gate de entrega.

**Independent Test**: registrar uma entrada de 150 cm num material em metros e conferir o corpo
enviado (`quantity: "150"`, `unit_code: "cm"`), o cabeçalho `Idempotency-Key`, o novo saldo e a
nova linha do histórico.

**Acceptance Scenarios**:

1. **Given** um material ativo em metros com cm habilitado, **When** o membro registra entrada de
   "150" cm com motivo "Estoque inicial", **Then** um único envio sai com quantidade "150",
   unidade "cm", motivo `opening_stock` e chave UUID, e após a confirmação o saldo e o topo do
   histórico refletem o movimento.
2. **Given** o campo de quantidade, **When** o membro digita "1.234,5" ou "0,000001", **Then** o
   valor é aceito e enviado como texto exato ("1234.5", "0.000001"); "0", "1,1234567", "abc",
   vazio, "1.234" (ambíguo) e valor negativo em entrada/saída são recusados junto ao campo, sem
   envio.
3. **Given** o tipo "Ajuste", **When** o membro informa "-2,5" ou "+3", **Then** a diferença com
   sinal é aceita e o diálogo mostra o saldo atual e o saldo previsto quando a unidade for a
   unidade-base; zero é recusado.
4. **Given** a lista de motivos do registro, **When** o diálogo é aberto, **Then** só os sete
   motivos manuais aparecem (Estoque inicial, Contagem de inventário, Avaria, Perda, Uso interno,
   Devolução, Outro); motivos de compra e produção nunca aparecem.
5. **Given** o motivo "Outro" sem observação, **When** o membro tenta registrar, **Then** a falta
   da observação é indicada junto ao campo, sem envio; observações acima de 500 caracteres também
   são recusadas.
6. **Given** uma saída maior que o saldo, **When** o servidor responde `409`, **Then** a mensagem
   de conflito aparece no diálogo, os dados digitados são mantidos e saldo e histórico ficam
   inalterados.
7. **Given** a resposta do envio se perde (rede, `5xx` ou status não documentado), **When** o
   membro tenta de novo, **Then** a nova tentativa reutiliza a mesma chave e os mesmos dados; se
   ele mudar algum dado, uma nova chave é gerada; nada é reenviado automaticamente, nem depois de
   `401`.
8. **Given** um material inativo, **When** sua página é aberta, **Then** a ação de registrar
   movimento não é oferecida; se o servidor recusar um movimento (por exemplo, material inativado por
   outra pessoa), a recusa (`422` ou `409`, conforme o servidor) é exibida sem perda dos dados.
9. **Given** um membro sem `inventory.stock.adjust`, **When** abre o estoque do material, **Then**
   vê saldo e histórico, sem a ação de registrar movimento.
10. **Given** o diálogo aberto com dados digitados, **When** o membro tenta fechá-lo, **Then** é
    pedida confirmação de descarte, como nos demais diálogos do painel.
11. **Given** um membro com `inventory.costs.read` e `inventory.stock.adjust`, **When** escolhe
    entrada ou ajuste positivo, **Then** vê o campo opcional "Custo unitário (R$)" (por unidade
    escolhida, até seis casas, formato brasileiro, ponto ambíguo recusado), enviado como
    `unit_cost` em texto decimal exato; vazio não envia o campo. Em saída e ajuste negativo, ou sem
    `inventory.costs.read`, o campo não aparece e `unit_cost` nunca é enviado. O custo não é
    exibido no histórico (o servidor não o devolve).

---

### User Story 3 - Consultar a disponibilidade com as reservas da produção (Priority: P2)

O membro com leitura de estoque vê, para o material, o saldo físico, a quantidade reservada pelas
ordens de produção ativas e a disponibilidade (físico − reservado), na unidade-base, e a lista das
reservas ativas (origem, quantidade reservada, quantidade já consumida, restante e data). A
disponibilidade negativa é exibida como falta, sem erro.

**Why this priority**: orienta o planejamento antes das ordens de produção (etapa 13), mas não é
necessária para registrar movimentos.

**Independent Test**: abrir um material sem reservas (físico = disponível, lista vazia) e um com
disponibilidade negativa simulada, conferindo os três valores e o destaque da falta.

**Acceptance Scenarios**:

1. **Given** um material sem reservas com saldo 10 m, **When** a disponibilidade é exibida,
   **Then** mostra físico "10 m", reservado "0 m", disponível "10 m" e "Nenhuma reserva ativa.".
2. **Given** disponibilidade "-2.5", **When** exibida, **Then** aparece "−2,5 m" destacada como
   falta, sem mensagem de erro.
3. **Given** reservas ativas, **When** exibidas, **Then** cada uma mostra a origem ("Ordem de
   produção"), quantidade reservada, consumida e restante, e a data de criação no fuso da loja,
   das mais antigas para as mais recentes.
4. **Given** `reservations_truncated = true`, **When** a lista é exibida, **Then** informa que há
   mais reservas do que as listadas (até 100 exibidas), sem alterar os totais vindos do servidor.
5. **Given** um movimento registrado com sucesso, **When** o saldo muda, **Then** a
   disponibilidade é reconsultada.
6. **Given** a consulta de disponibilidade falha, **When** a resposta chega, **Then** a falha é
   informada com nova tentativa, sem afetar saldo e histórico.

---

### User Story 4 - Acesso, troca de loja e sessão (Priority: P1)

O estoque de materiais respeita as permissões da sessão e o isolamento entre lojas.

**Acceptance Scenarios**:

1. **Given** a página `/materiais/[materialId]/estoque`, aberta pela ação "Estoque" da página do
   material (oferecida só com `inventory.stock.read`), **When** o endereço é recarregado, **Then** mostra o mesmo material, saldo, histórico e disponibilidade;
   identificador inválido, material inexistente ou de outra loja mostra "Este material não está
   disponível.".
2. **Given** consultas de estoque em andamento, **When** o membro troca de loja, **Then** as
   respostas atrasadas da loja anterior são descartadas, nenhum saldo, movimento ou reserva da loja
   anterior aparece, e o painel volta a `/materiais`.
3. **Given** o diálogo de movimento aberto, **When** o membro tenta trocar de loja, **Then** a
   troca não é acionável enquanto o diálogo estiver aberto (como nas etapas anteriores).
4. **Given** sessão expirada (`401`) numa consulta, **When** a renovação falha, **Then** o painel
   volta ao login; consultas `GET` são repetidas uma vez após renovação bem-sucedida, mutações não.
5. **Given** `403` ou `404` numa consulta, **When** exibidos, **Then** a mensagem não revela a
   existência de dados de outra loja.
6. **Given** tela de 320 px, **When** saldo, histórico, disponibilidade e diálogo são exibidos,
   **Then** não há rolagem horizontal da página.

### Edge Cases

- Material cuja unidade-base é `unit`: só a própria unidade é oferecida; quantidades decimais
  continuam aceitas pelo contrato (ADR-007 não exige inteiros).
- Quantidade cuja conversão para a unidade-base ultrapassa seis casas (ex.: 1 g num material em
  kg com sete casas): a recusa `422` do servidor é exibida junto ao formulário, sem arredondar.
- Conversão removida por outra pessoa entre abrir o diálogo e enviar: a recusa do servidor é
  exibida e as conversões do material são reconsultadas.
- Movimento com unidade que não está mais habilitada no histórico: a unidade informada continua
  exibida conforme a resposta.
- Resposta `429` ou outro status não documentado no envio: tratado como resultado incerto, sem
  reenvio automático.
- Respostas fora do formato (quantidade com mais de seis casas, unidade fora do catálogo): a
  consulta é tratada como falha, sem exibir valores parciais.
- Datas chegam em UTC e são exibidas no fuso da loja.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: O sistema MUST exibir o saldo do material na unidade-base, como texto decimal exato
  no formato brasileiro, sem arredondamento, a quem tem `materials.read` e `inventory.stock.read`.
- **FR-002**: O sistema MUST exibir o histórico de movimentos do material, do mais recente ao mais
  antigo, paginado em 25, com data e hora no fuso da loja, tipo, quantidade informada com sinal e
  unidade, equivalência na unidade-base quando a unidade informada for outra, motivo, observação e
  saldo após o movimento.
- **FR-003**: O histórico MUST rotular todos os motivos de `MovementReason`, inclusive
  `purchase_receipt` e os três motivos da produção, e tratar valores desconhecidos com rótulo
  genérico.
- **FR-004**: Quem tem `inventory.stock.adjust` MUST poder registrar entrada, saída ou ajuste de
  material ativo, escolhendo a unidade entre a unidade-base e as conversões habilitadas.
- **FR-005**: O registro MUST oferecer somente os motivos de `UserMovementReason`.
- **FR-006**: A quantidade MUST ser validada no cliente (até seis casas, positiva em entrada e
  saída, com sinal e não nula no ajuste, formato brasileiro, ponto ambíguo recusado) e enviada como
  string decimal exata, sem ponto flutuante.
- **FR-007**: A observação MUST ser obrigatória com motivo `other` e limitada a 500 caracteres.
- **FR-008**: Cada intenção de movimento MUST gerar uma `Idempotency-Key` (UUID) uma única vez;
  nova tentativa com os mesmos dados MUST reutilizar a chave; qualquer alteração dos dados MUST
  gerar chave nova; o envio MUST NOT ser repetido automaticamente.
- **FR-009**: Saldo, histórico e disponibilidade MUST ser atualizados somente após a confirmação
  do servidor (`201` ou `200` idempotente), usando `balance_after` para o saldo.
- **FR-010**: `409` e `422` do registro MUST ser exibidos com mensagem compreensível, mantendo os
  dados do formulário; resultado ambíguo (rede, `5xx`, status não documentado) MUST ser
  apresentado como incerto.
- **FR-011**: O sistema MUST exibir a disponibilidade (físico, reservado, disponível) na
  unidade-base e as reservas ativas, inclusive quando a disponibilidade for negativa, sem tratá-la
  como erro, e informar quando a lista de reservas estiver truncada.
- **FR-012**: Sem `inventory.stock.read`, o sistema MUST NOT exibir nem consultar saldo, histórico
  ou disponibilidade; sem `inventory.stock.adjust`, MUST NOT oferecer o registro.
- **FR-013**: A troca de loja e o fim da sessão MUST limpar os dados de estoque de materiais e
  descartar respostas pendentes da loja anterior.
- **FR-014**: Toda consulta MUST tratar carregamento, erro com nova tentativa, lista vazia e
  ausência de permissão, sem transbordamento horizontal em 320 px.
- **FR-015**: Material inativo MUST NOT oferecer o registro de movimento; saldo, histórico e
  disponibilidade continuam visíveis.
- **FR-016**: O estoque do material MUST ficar na página `/materiais/[materialId]/estoque`,
  identificada pelo nome do material, sua unidade-base e estado, e acessível pela ação "Estoque"
  da página do material só para quem tem `inventory.stock.read`; a lista `/materiais` MUST NOT
  ganhar coluna de saldo.
- **FR-017**: Entrada e ajuste positivo MUST oferecer o custo unitário opcional (até seis casas,
  por unidade escolhida) somente a quem tem `inventory.costs.read` e `inventory.stock.adjust`;
  `unit_cost` MUST NOT ser enviado em saída, ajuste negativo, campo vazio ou sem a permissão.

### Key Entities

- **Saldo do material**: material, local ("Principal"), quantidade na unidade-base.
- **Movimento de material**: tipo, quantidade informada e unidade, diferença na unidade-base,
  motivo, observação, saldo após, autor, data. Append-only.
- **Disponibilidade do material**: físico, reservado, disponível (pode ser negativo), unidade-base,
  reservas ativas (origem, quantidade, consumido, data) e indicador de truncamento.
- **Intenção de movimento**: dados do formulário mais a chave de idempotência gerada para eles.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Um lojista registra a entrada de um material numa unidade convertida e confere o
  novo saldo e o histórico em menos de 1 minuto, sem recarregar a página.
- **SC-002**: 100% dos envios de movimento levam `Idempotency-Key`; numa nova tentativa com os
  mesmos dados, a chave é a mesma, e o servidor nunca recebe dois movimentos para a mesma intenção.
- **SC-003**: 100% das quantidades enviadas e exibidas correspondem exatamente ao texto decimal
  (até seis casas), sem arredondamento.
- **SC-004**: Nenhum motivo de compra ou produção aparece no registro manual, e todos aparecem
  rotulados no histórico.
- **SC-005**: Disponibilidade negativa é exibida em 100% dos casos sem mensagem de erro.
- **SC-006**: Depois de trocar de loja, nenhum dado de estoque de materiais da loja anterior é
  exibido.

## Assumptions

- O local de estoque é único ("Principal"), como no estoque de variantes.
- O fuso da loja continua a constante usada nas etapas anteriores (`America/Sao_Paulo`).
- As reservas mostram a origem por tipo ("Ordem de produção") e data; a ordem de produção não é
  aberta por link, porque a tela de ordens é da etapa 13.
- Limiar de estoque baixo, valorização, valorização inicial e reavaliação de materiais ficam fora
  desta etapa (etapa 12 para custos; limiar não está no plano).
- O saldo previsto do ajuste só é calculado quando a unidade escolhida é a unidade-base, por
  manipulação de texto decimal; em outra unidade, a conversão é do servidor e não é prevista no
  cliente.
- Nenhuma dependência nova; o contrato de estoque já é gerado (`inventory.ts`) e o de materiais
  (`materials.ts`) também.
