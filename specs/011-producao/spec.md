# Feature Specification: Produção — ordens, execução e entregas

**Feature Branch**: `feat/producao`

**Created**: 2026-12-23

**Status**: Draft

**Input**: User description: "Etapa 13 do plano do Admin (docs/frontend_admin_plano.md, linha
'13. Produção'): ordens — rascunho, atualização da ficha, planejamento, disponibilidade de
materiais, liberação com reserva, cancelamento; iniciar, pausar e retomar ordem e operações;
apontamentos de consumo, perda, mão de obra, máquina e refugo com estorno; entregas de peças boas;
conclusão e encerramento. Aceite do plano: toda mutação usa chave de idempotência e não é repetida
automaticamente; transições inválidas e falta de material são exibidas conforme a API; a entrada
de acabado aparece no estoque da variante."

**Referências**: [plano do Admin](../../docs/frontend_admin_plano.md) (Etapa 13; "Regras
importantes" — apontamentos não são editados, correções usam estorno, mutações de produção usam
`Idempotency-Key`, dados de colaboradores só com `resources.employees.read`, quantidades de
material com até seis casas em texto exato; "Gate de entrega" jornada 2 — "criar, planejar e
liberar uma ordem → apontar consumo e mão de obra → entregar peças → encerrar → conferir a entrada
no estoque da variante"; "Pontos a resolver" 4 e 8 — respostas de produção trazem só
identificadores; não há consulta de variante por id),
[contrato de produção](../../docs/openapi-admin-production.yaml) v1.2.0 (todas as rotas de
`/admin/production/orders...`; a rota `GET /admin/production/reports/output` é da etapa 14 e fica
fora), [ADR-023](../../docs/decisions/ADR-023-producao.md) (estados, transições, snapshot,
reservas, disponibilidade, execução, apontamentos, estornos, entregas, conclusão, encerramento,
permissões `production.read`/`production.manage`, códigos de erro),
[ADR-003](../../docs/decisions/ADR-003-autorizacao-equipe-auditoria.md) (papéis),
[ADR-006](../../docs/decisions/ADR-006-estoque-produtos-acabados.md) (unidades inteiras),
[ADR-007](../../docs/decisions/ADR-007-materias-primas-e-unidades.md) (unidades, conversões e
seis casas), [ADR-019](../../docs/decisions/ADR-019-recursos-produtivos.md) (colaboradores, centros
e máquinas; dados pessoais), [ADR-021](../../docs/decisions/ADR-021-engenharia-do-produto.md)
(versão vigente da ficha), [ADR-022](../../docs/decisions/ADR-022-custeio.md) (custo padrão exigido
na liberação), [ADR-013](../../docs/decisions/ADR-013-estado-frontend-redux.md),
[ADR-024](../../docs/decisions/ADR-024-estilos-frontend-tailwind.md),
[constituição](../../.specify/memory/constitution.md) (v1.3.0, Princípios I a VIII), specs
anteriores de [estoque por variante](../005-estoque-variantes/spec.md) (histórico com
`production_output`), [estoque de materiais](../007-estoque-materiais/spec.md) (chave por intenção,
resultado incerto, decimais de seis casas, unidade escolhida),
[recursos produtivos](../008-recursos-produtivos/spec.md), [ficha técnica](../009-ficha-tecnica-roteiro/spec.md)
(índices de nomes de materiais e recursos) e [custos](../010-custos-valorizacao/spec.md).

## Clarifications

### Session 2026-12-23

- Q: Como identificar a variante nas telas de produção, já que a ordem traz só `variant_id` e não há consulta de variante por id? → A: Criar pela variante. A ordem é criada a partir da variante (produto → variante → "Ordens de produção"), onde o SKU é conhecido; a lista de ordens da variante (filtrada por `variant_id`) mostra o SKU. A lista geral da área Produção mostra número, estado, quantidade, prazo e versão da ficha, sem SKU. Quando a ordem é aberta a partir da variante, produto e variante seguem na URL e a página da ordem mostra o SKU; aberta pela lista geral, mostra a variante sem SKU (rótulo neutro), sem varrer o catálogo.
- Q: O aceite diz "toda mutação usa chave de idempotência", mas o contrato só define `Idempotency-Key` em criação, apontamentos, entregas e estornos. Como tratar? → A: Seguir o contrato. Chave por intenção onde o contrato a define; as transições (editar, atualizar especificação, planejar, liberar, cancelar, iniciar, pausar, retomar, concluir, encerrar) vão sem chave, com proteção contra duplo envio e sem repetição automática. O plano registra essa leitura do aceite.
- Q: Entregar a etapa 13 inteira numa feature ou dividir? → A: Tudo numa feature/PR, em fases internas (US1–US6) testáveis separadamente.
- Q: Como organizar a página da ordem? → A: Página + subpáginas. A página da ordem tem resumo, ações de estado, disponibilidade, materiais/reservas e operações; apontamentos (por tipo), uso de materiais e entregas ficam em subpáginas próprias, com navegação entre elas no topo.

## User Scenarios & Testing _(mandatory)_

### User Story 1 - Criar, editar e planejar uma ordem de produção (Priority: P1)

O gestor de produção cria uma ordem em rascunho para uma variante ativa que tenha ficha técnica
vigente, informando quantidade inteira (1 a 1.000.000), prazo e observação opcionais. Enquanto a
ordem está em rascunho, ele altera quantidade, prazo e observação, atualiza a especificação para a
versão vigente da variante (ação "Atualizar ficha" na interface) e planeja a ordem, o que congela materiais (necessidade total por
material) e operações (tempo total planejado). Ele consulta a lista de ordens da loja, paginada e
filtrável por estado e por prazo, e a página da ordem com número, estado, quantidade, prazo,
versão da ficha, materiais e operações.

**Why this priority**: é a entrada de toda a produção e o primeiro passo da jornada 2 do gate de
entrega.

**Independent Test**: com uma variante com ficha aprovada, criar uma ordem, editar a quantidade,
planejar e conferir materiais e operações congelados; tentar planejar com a ficha desatualizada e
ver a mensagem correspondente.

**Acceptance Scenarios**:

1. **Given** variante ativa com ficha vigente, **When** o gestor cria a ordem com quantidade 10,
   **Then** a ordem aparece em rascunho com número sequencial, versão da ficha e as ações de
   edição, atualização da especificação, planejamento e cancelamento.
2. **Given** variante arquivada já conhecida pela página da variante, **When** o gestor abre a
   lista de ordens da variante, **Then** "Nova ordem" não aparece e o aviso "Variante arquivada não
   recebe novas ordens." é exibido; **Given** variante sem ficha vigente, ou arquivada enquanto o
   diálogo estava aberto, **When** o gestor envia, **Then** a recusa (`no_current_specification`
   ou `archived_variant`) é exibida em português e o formulário mantém os dados.
3. **Given** ordem em rascunho lida com a edição N, **When** outra pessoa a altera antes e o gestor
   salva, **Then** o conflito `stale_revision` é exibido, a ordem é recarregada e os dados digitados
   são preservados para nova tentativa consciente.
4. **Given** rascunho apontando versão que deixou de ser a vigente, **When** o gestor planeja,
   **Then** vê `specification_not_current` com a orientação de atualizar a especificação; após
   atualizar, o planejamento funciona e a ordem mostra materiais (quantidade-base, unidade, perda
   planejada, necessidade total com até seis casas) e operações (sequência, nome, centro, máquina,
   preparação, tempo por unidade, tempo total).
5. **Given** a lista de ordens, **When** o gestor filtra por estado ou por intervalo de prazo,
   **Then** a lista é paginada pela API, mais recentes primeiro, com estado de carregamento, erro e
   lista vazia; intervalo de prazo invertido é recusado antes do envio.

---

### User Story 2 - Disponibilidade, liberação com reserva e cancelamento (Priority: P1)

Com a ordem planejada, o gestor consulta a disponibilidade dos materiais (necessidade, disponível
para a ordem e falta por material, e se a ordem pode ser liberada) e libera a ordem, reservando
todos os materiais de uma vez. Ele pode cancelar uma ordem em rascunho, planejada ou liberada,
informando o motivo; o cancelamento de ordem liberada libera as reservas.

**Why this priority**: sem liberação não há execução; a falta de material é parte explícita do
aceite.

**Independent Test**: planejar uma ordem com material insuficiente, conferir a falta, tentar liberar
e ver a recusa; registrar entrada do material, liberar e conferir as reservas ativas; cancelar e
conferir as reservas liberadas.

**Acceptance Scenarios**:

1. **Given** ordem planejada, **When** o gestor abre a disponibilidade, **Then** vê, por material,
   necessidade, disponível (que pode ser negativo, exibido sem erro) e falta, e a indicação de que a
   ordem pode ou não ser liberada.
2. **Given** material com disponível menor que a necessidade, **When** o gestor libera, **Then** a
   recusa `insufficient_availability` é exibida como falta de material, nada é reservado e a
   disponibilidade é atualizada.
3. **Given** variante sem custo padrão vigente, material/centro/máquina inativo ou variante
   arquivada, **When** o gestor libera, **Then** a mensagem correspondente (`no_standard_cost`,
   `inactive_reference`, `archived_variant`) é exibida em português.
4. **Given** liberação bem-sucedida, **When** a ordem é recarregada, **Then** aparece como liberada,
   com as reservas ativas por material (quantidade e consumido).
5. **Given** ordem em rascunho, planejada ou liberada, **When** o gestor cancela informando motivo
   (1 a 500 caracteres) após confirmação, **Then** a ordem fica cancelada com o motivo exibido e,
   se estava liberada, as reservas aparecem como liberadas; ordens iniciadas não oferecem
   cancelamento.

---

### User Story 3 - Executar a ordem e as operações (Priority: P1)

O gestor inicia a ordem liberada, pausa com motivo e retoma; inicia, pausa, retoma e conclui cada
operação, em qualquer ordem, enquanto a ordem está em produção. A página mostra o estado da ordem,
as pausas registradas e o estado de cada operação.

**Why this priority**: os apontamentos dependem da ordem em produção e das operações iniciadas.

**Independent Test**: iniciar uma ordem liberada, iniciar e concluir operações, pausar e retomar a
ordem; tentar iniciar operação com a ordem pausada e ver a recusa.

**Acceptance Scenarios**:

1. **Given** ordem liberada, **When** o gestor a inicia, **Then** ela fica "Em produção" com o
   instante de início, e as ações de operação ficam disponíveis.
2. **Given** ordem em produção, **When** o gestor pausa informando motivo, **Then** ela fica
   "Pausada" com a pausa listada; ao retomar, volta a "Em produção" e a pausa aparece fechada.
3. **Given** ordem em produção, **When** o gestor inicia, pausa, retoma e conclui uma operação,
   **Then** o estado da operação é atualizado a cada passo.
4. **Given** ordem pausada, **When** uma ação de operação é enviada (por exemplo por outra aba),
   **Then** a recusa `order_not_in_progress` é exibida em português e a ordem é recarregada;
   transição inválida (`invalid_transition`) também é exibida e recarrega o estado.

---

### User Story 4 - Apontamentos e estornos (Priority: P1)

Com a ordem em produção, o gestor registra consumo de material (quantidade na unidade escolhida,
motivo obrigatório para o que exceder a reserva, marcação de retrabalho), perda de material (com
motivo), mão de obra (operação iniciada, colaborador, horas, data de trabalho, retrabalho),
máquina (operação iniciada, máquina do centro da operação, horas, data, retrabalho) e refugo
(quantidade inteira, motivo, operação opcional). Cada tipo tem sua lista. Apontamentos não são
editados: o gestor estorna um apontamento inteiro, uma única vez, com motivo. O gestor consulta o
uso de materiais da ordem (necessidade, reserva, consumido da reserva, reserva restante, consumo
acima do planejado e perda, por material).

**Why this priority**: é o registro do que aconteceu no chão de fábrica e base do custo real.

**Independent Test**: registrar consumo dentro da reserva, consumo acima do planejado sem motivo
(recusado) e com motivo (aceito), perda, mão de obra, máquina e refugo; estornar um consumo e
tentar estorná-lo de novo; conferir o uso de materiais.

**Acceptance Scenarios**:

1. **Given** ordem em produção, **When** o gestor registra consumo de um material da ficha numa
   unidade com conversão, **Then** o consumo aparece na lista (quantidade informada e na
   unidade-base, conforme a API) e o uso de materiais é atualizado.
2. **Given** consumo que excede a reserva restante sem motivo, **When** enviado, **Then** a recusa
   `reason_required` é exibida no campo de motivo; com motivo e sem disponibilidade livre, a recusa
   `insufficient_availability` aparece como falta de material.
3. **Given** operação ainda pendente, **When** o gestor aponta mão de obra ou máquina nela, **Then**
   a recusa `operation_not_started` é exibida; máquina fora do centro da operação mostra
   `machine_not_in_work_center`; data futura é recusada antes do envio.
4. **Given** um apontamento não estornado e a ordem em produção, **When** o gestor estorna com
   motivo após confirmação, **Then** o apontamento aparece como estornado (motivo e instante), sem
   ação de estorno; um segundo estorno vindo de outra aba mostra `already_reversed`.
5. **Given** quantidades decimais de material e horas, **When** o gestor digita mais de seis casas,
   separador inválido ou zero/negativo, **Then** o campo é recusado antes do envio e o valor nunca
   passa por número de ponto flutuante.
6. **Given** um envio sem resposta (falha de rede), **When** o gestor tenta de novo, **Then** a
   mesma chave de idempotência e os mesmos dados são reutilizados e um único apontamento é gravado;
   nenhum apontamento é reenviado automaticamente.

---

### User Story 5 - Entregas de peças boas, conclusão e encerramento (Priority: P1)

O gestor registra entregas parciais de peças boas (quantidade inteira) enquanto a ordem está em
produção, até a quantidade planejada; a entrega que atinge o total exige todas as operações
concluídas e conclui a ordem automaticamente. Ele estorna uma entrega com motivo, declara a
conclusão com quantidade menor (motivo obrigatório quando faltam peças) e encerra a ordem concluída
com nota opcional, o que libera as reservas remanescentes. A entrada do acabado aparece no
histórico de estoque da variante.

**Why this priority**: fecha a jornada 2 do gate de entrega e o aceite "a entrada de acabado aparece
no estoque da variante".

**Independent Test**: entregar parte das peças, conferir o saldo da variante, estornar uma entrega,
concluir com menos peças informando motivo, encerrar e conferir as reservas liberadas e o
histórico de estoque da variante.

**Acceptance Scenarios**:

1. **Given** ordem em produção com quantidade 10, **When** o gestor entrega 4 peças, **Then** a
   entrega aparece na lista, peças boas = 4 e o estoque da variante mostra a entrada
   `production_output`.
2. **Given** entrega que ultrapassaria a quantidade planejada, **When** enviada, **Then** a recusa
   `output_exceeds_planned` é exibida; entrega que completa o total com operações pendentes mostra
   `operations_not_completed`.
3. **Given** entrega não estornada, **When** o gestor a estorna com motivo, **Then** ela aparece
   estornada; sem saldo da variante, a recusa `insufficient_stock` é exibida.
4. **Given** ordem em produção com todas as operações concluídas e peças boas abaixo do planejado,
   **When** o gestor declara a conclusão, **Then** o motivo é exigido (1 a 500) e a ordem fica
   "Concluída" com peças boas, refugo e motivo.
5. **Given** ordem concluída, **When** o gestor encerra com nota opcional após confirmação, **Then**
   a ordem fica "Encerrada", as reservas remanescentes aparecem liberadas e nenhuma ação de escrita
   resta.

---

### User Story 6 - Perfis, sessão, troca de loja, contrato e documentação (Priority: P2)

O painel respeita os papéis do ADR-003/ADR-023: `owner`, `administrator` e `production_manager`
leem e gerem a produção; `auditor` só lê; os demais papéis não veem a área de produção. Dados de
colaboradores só aparecem com `resources.employees.read`. A troca de loja e o fim da sessão
descartam todos os dados de produção. Os tipos do contrato de produção são gerados e versionados, e
o plano registra as evidências da etapa.

**Why this priority**: garante as regras de permissão e isolamento de tenant da constituição.

**Independent Test**: com cada papel, navegar pela produção e conferir ações e requisições; trocar
de loja com consultas de produção pendentes e conferir que nada da loja anterior aparece.

**Acceptance Scenarios**:

1. **Given** papel sem `production.read`, **When** navega pelo painel, **Then** não vê a área de
   produção e nenhuma requisição de produção é feita; acesso direto à rota mostra ausência de
   permissão.
2. **Given** `auditor`, **When** abre ordens e apontamentos, **Then** consulta tudo e não vê nenhuma
   ação de escrita.
3. **Given** membro sem `resources.employees.read`, **When** abre a lista de mão de obra, **Then**
   não vê nomes de colaboradores nem o formulário de mão de obra (com o motivo indicado), e nenhuma
   consulta de colaboradores é feita.
4. **Given** consultas pendentes, **When** o membro troca de loja, **Then** as respostas da loja
   anterior são descartadas, os dados de produção são limpos e as páginas de uma ordem voltam à
   lista de ordens.
5. **Given** `401` numa consulta, **When** a renovação funciona, **Then** só a consulta `GET` é
   repetida; mutações nunca são repetidas automaticamente.
6. **Given** o contrato de produção, **When** `npm run api:generate` roda, **Then** gera
   `src/api/generated/production.ts`, versionado com os demais tipos, e o gate da CI verifica o
   arquivo.

---

### Edge Cases

- Ordem respondida com estado diferente do esperado após uma ação (outra aba alterou): recarregar a
  ordem e exibir o estado real, sem presumir a transição.
- Repetir uma transição no estado de destino (liberar ordem já liberada, cancelar já cancelada,
  iniciar operação já iniciada): a API devolve o recurso sem nova gravação; a interface mostra o
  estado devolvido como sucesso.
- `404` em ordem, operação ou apontamento: mensagem genérica de "não encontrado" sem revelar se
  existe em outra loja.
- Material, centro ou máquina que não está mais no índice de nomes (inativo ou removido da
  consulta): exibir um rótulo neutro ("Material indisponível"), nunca o id.
- Material apontado fora da ficha aparece no uso de materiais como linha própria.
- Disponibilidade negativa e falta: exibidas como valores, sem erro.
- Ordem cancelada: a disponibilidade não é consultada (`not_planned`).
- Data de trabalho: o padrão é o dia atual da loja; a API recusa data futura em UTC ou anterior ao
  início da ordem, e a recusa é exibida no campo.
- Apontamento sem taxa vigente (`has_rate = false`): aceito; a interface não mostra custo nem taxa.
- Quantidade de refugo, entrega e ordem: inteiros positivos dentro dos limites do contrato.
- Lista de apontamentos maior que uma página: paginada conforme os limites do contrato.
- `429` e `503`: mensagem compreensível, sem perda dos dados do formulário e sem repetição
  automática de mutação.

## Requirements _(mandatory)_

### Functional Requirements

**Ordens e planejamento**

- **FR-001**: O painel MUST oferecer, na área Produção, uma lista geral de ordens da loja (sem SKU,
  conforme o clarify), paginada pela API (limite e
  deslocamento dentro do contrato), ordenada pela API, filtrável por estado e por intervalo de
  prazo, com número, estado, quantidade, prazo, versão da ficha e criação, e com estados de
  carregamento, erro, lista vazia e ausência de permissão.
- **FR-001a**: A página da variante MUST oferecer o acesso "Ordens de produção" a uma lista das
  ordens daquela variante (filtro `variant_id`), com o SKU, de onde as ordens são criadas e abertas
  levando produto e variante na URL.
- **FR-002**: O painel MUST permitir criar uma ordem em rascunho a partir da variante, com
  quantidade inteira de 1 a 1.000.000, prazo (data) e observação (1 a 1.000 caracteres) opcionais,
  usando uma `Idempotency-Key` por intenção.
- **FR-003**: O painel MUST permitir editar quantidade, prazo e observação de uma ordem em
  rascunho, enviando o número de edição lido, e atualizar a especificação para a versão vigente.
- **FR-004**: O painel MUST permitir planejar uma ordem em rascunho com o número de edição lido e
  exibir o snapshot congelado: materiais (posição, material, tipo, quantidade-base, unidade, perda
  planejada, necessidade total) e operações (sequência, nome, centro, máquina, preparação, tempo
  por unidade, tempo total, estado).
- **FR-005**: O painel MUST exibir a página da ordem com número, estado, variante, quantidade,
  prazo, observação, versão da ficha (SKU só quando aberta a partir da variante; sem SKU, rótulo
  neutro), autores e instantes por etapa apresentados sem ids de
  usuário, pausas, peças boas, refugo, motivo de conclusão, nota de encerramento e reservas.

**Disponibilidade, liberação e cancelamento**

- **FR-006**: O painel MUST exibir a disponibilidade dos materiais de uma ordem planejada ou
  posterior (exceto cancelada): necessidade, disponível para a ordem (possivelmente negativo),
  falta e se a ordem é liberável.
- **FR-007**: O painel MUST permitir liberar uma ordem planejada e exibir as recusas
  `insufficient_availability` (como falta de material), `no_standard_cost`, `inactive_reference`,
  `archived_variant` e `invalid_transition` em português.
- **FR-008**: O painel MUST permitir cancelar uma ordem em rascunho, planejada ou liberada, com
  confirmação e motivo de 1 a 500 caracteres, e MUST NOT oferecer cancelamento para ordens
  iniciadas, concluídas, encerradas ou canceladas.

**Execução**

- **FR-009**: O painel MUST permitir iniciar a ordem liberada, pausá-la com motivo obrigatório e
  retomá-la, exibindo as pausas.
- **FR-010**: O painel MUST permitir iniciar, pausar, retomar e concluir operações, sem sequência
  obrigatória, só com a ordem em produção, e exibir `order_not_in_progress` e `invalid_transition`.

**Apontamentos**

- **FR-011**: O painel MUST permitir registrar consumo de material (material, quantidade decimal
  com até seis casas, unidade entre a unidade-base e as conversões do material, motivo opcional
  exigido pela API quando há excedente, retrabalho), e exibir `reason_required`,
  `insufficient_availability` e `inactive_reference`.
- **FR-012**: O painel MUST permitir registrar perda de material (material, quantidade, unidade,
  motivo obrigatório).
- **FR-013**: O painel MUST permitir registrar mão de obra (operação, colaborador, horas decimais,
  data de trabalho, retrabalho) e máquina (operação, máquina, horas, data, retrabalho), exibindo
  `operation_not_started` e `machine_not_in_work_center`.
- **FR-014**: O painel MUST permitir registrar refugo (quantidade inteira 1 a 1.000.000, motivo
  obrigatório, operação opcional).
- **FR-015**: O painel MUST listar os apontamentos de cada tipo, paginados conforme o contrato,
  indicando os estornados (motivo e instante) e marcação de retrabalho ou acima do planejado.
- **FR-016**: O painel MUST permitir estornar um apontamento não estornado, uma única vez, com
  confirmação e motivo, e exibir `already_reversed`; apontamentos MUST NOT ser editados.
- **FR-016a**: Apontamentos (uma subpágina com os cinco tipos), uso de materiais e entregas MUST
  ficar em subpáginas da ordem, com navegação entre resumo e subpáginas no topo.
- **FR-017**: O painel MUST exibir o uso de materiais da ordem conforme a API, sem recalcular.

**Entregas, conclusão e encerramento**

- **FR-018**: O painel MUST permitir registrar entregas de peças boas (inteiro positivo) com a
  ordem em produção, listar as entregas e estorná-las com motivo, exibindo
  `output_exceeds_planned`, `operations_not_completed` e `insufficient_stock`.
- **FR-019**: O painel MUST permitir declarar a conclusão de uma ordem em produção, exigindo motivo
  (1 a 500) quando as peças boas forem menos que as planejadas.
- **FR-020**: O painel MUST permitir encerrar uma ordem concluída com confirmação e nota opcional
  (até 500 caracteres) e exibir as reservas liberadas.
- **FR-021**: A entrada e o estorno de acabado MUST aparecer no estoque da variante pela tela de
  estoque existente (etapa 7), atualizada ao ser aberta depois da entrega.

**Regras transversais**

- **FR-022**: Toda mutação com `Idempotency-Key` no contrato (criação da ordem, apontamentos,
  entregas e estornos) MUST gerar a chave uma vez por
  intenção e reutilizá-la, com os mesmos dados, só numa nova tentativa consciente; nenhuma mutação
  MUST ser repetida automaticamente, nem após `401`. Um resultado ambíguo MUST ser apresentado como
  incerto, com opção de "Tentar de novo" e de recarregar a ordem.
- **FR-023**: Quantidades de material e horas MUST trafegar como strings decimais exatas validadas
  no cliente (positivas, até seis casas), sem ponto flutuante nem arredondamento; quantidades de
  peças MUST ser inteiras.
- **FR-024**: Ações de escrita MUST aparecer só com `production.manage` (com `production.read`), e
  a área de produção só com `production.read`; sem permissão, nada de produção é consultado.
- **FR-025**: Nomes de materiais, centros, máquinas e colaboradores MUST vir dos índices existentes
  das etapas 8 a 11, consultados só com as respectivas permissões; colaboradores só com
  `resources.employees.read`. Ids MUST NOT ser exibidos como rótulo.
- **FR-026**: A troca de loja e o fim da sessão MUST descartar dados e respostas pendentes de
  produção e levar as páginas de ordem de volta à lista.
- **FR-027**: As respostas `401`, `403`, `404`, `409`, `422`, `429` e `503` MUST ser tratadas como
  resultado definitivo, com mensagens em português sem expor mensagens cruas da API, e sem perda
  dos dados do formulário.
- **FR-028**: Todas as telas MUST funcionar em 320 px sem rolagem horizontal.
- **FR-029**: Os tipos do contrato de produção MUST ser gerados por `npm run api:generate` e
  versionados, com a verificação da CI incluindo o novo arquivo.
- **FR-030**: O plano do Admin MUST registrar as evidências e o aceite da etapa 13.

### Key Entities

- **Ordem de produção**: número sequencial, variante, quantidade, prazo, observação, estado (oito
  estados), edição, versão da ficha, snapshot, reservas, pausas, peças boas, refugo, conclusão e
  encerramento.
- **Material planejado / operação da ordem**: linhas congeladas no planejamento; a operação tem
  estado próprio.
- **Reserva**: material, quantidade, consumido, estado ativo/liberado (pertence ao estoque).
- **Disponibilidade da ordem**: por material, necessidade, disponível e falta; liberável.
- **Apontamento**: consumo, perda, mão de obra, máquina ou refugo; imutável, estornável uma vez.
- **Entrega**: peças boas que geram entrada de acabado; estornável uma vez.
- **Uso de materiais**: agregado por material, líquido de estornos.

## Success Criteria _(mandatory)_

### Measurable Outcomes

- **SC-001**: Um gestor completa a parte de produção da jornada 2 (criar, planejar, liberar,
  iniciar, apontar consumo e mão de obra, entregar peças, encerrar) sem sair do painel.
- **SC-002**: Em 100% das tentativas repetidas após falha de rede, um único registro é gravado (uma
  chave por intenção).
- **SC-003**: 100% dos códigos de recusa de produção do contrato têm mensagem em português.
- **SC-004**: Nenhuma requisição de produção é feita por papéis sem `production.read`, e nenhuma
  ação de escrita aparece para o `auditor`.
- **SC-005**: Após trocar de loja, nenhum dado de produção da loja anterior aparece.
- **SC-006**: A entrada de acabado de uma entrega aparece no histórico de estoque da variante.
- **SC-007**: Todas as telas da etapa funcionam em 320 px sem rolagem horizontal.

## Assumptions

- O relatório de produção (`GET /reports/output`), o custo real e a variação ficam para a etapa 14.
- Transições sem `Idempotency-Key` no contrato (editar, atualizar especificação, planejar, liberar,
  cancelar, iniciar, pausar, retomar, concluir, encerrar) são idempotentes pelo estado no backend;
  a interface não as repete automaticamente e bloqueia duplo envio (clarify de 2026-12-23).
- O backend local da `main` implementa o contrato de produção v1.2.0.
- As respostas de produção não trazem custo; a etapa não mostra custo algum.
