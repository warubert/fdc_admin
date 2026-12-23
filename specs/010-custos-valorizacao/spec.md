# Feature Specification: Custos e valorização do estoque

**Feature Branch**: `feat/custos-valorizacao`

**Created**: 2026-12-21

**Status**: Draft

**Input**: User description: "Etapa 12 do plano do Admin (docs/frontend_admin_plano.md, linha
'12. Custos e valorização'): estoque valorizado (total, por variante e por material), valorização
inicial e reavaliação; taxa de overhead por vigência; custo estimado com composição e pendências,
fixação e histórico do custo padrão; resumo por produto com menor/maior custo e margem. Aceite do
plano: custo e margem só aparecem com as permissões de custo; custo incompleto é exibido como tal,
nunca como zero; custos unitários com seis casas e valores em BRL com duas, sem arredondamento no
cliente."

**Referências**: [plano do Admin](../../docs/frontend_admin_plano.md) (Etapa 12, "Regras
importantes" — custo só com `inventory.costs.read`/`costing.read`, custo ausente ≠ zero, BRL com 2
casas e custos com até 6, `Idempotency-Key` nas mutações de valorização; "Gate de entrega" jornada
2 — "conferir o custo estimado e fixar o custo padrão"),
[contrato de estoque](../../docs/openapi-admin-inventory.yaml) v1.3.0 (`GET
/admin/inventory/valuation`, `GET .../{variants|materials}/{id}/valuation`, `GET
.../valuation/entries`, `POST .../opening-valuation`, `POST .../revaluations`; esquemas
`ItemValuation`, `ValuationList`, `ValuationEntry`, `VariantOpeningValuationRequest`,
`MaterialOpeningValuationRequest`, `RevaluationRequest`, `Money`, `UnitCost`),
[contrato de custeio](../../docs/openapi-admin-costing.yaml) v1.1.0 (`GET
/admin/costing/variants/{id}/cost`, `GET`/`POST .../variants/{id}/standard-costs`, `GET
/standard-costs/{id}`, `GET /products/{id}/cost-summary`, `GET`/`POST /overhead-rates`, `GET
/overhead-rates/effective`, `POST /overhead-rates/{id}/cancel`; as rotas de custo real e relatórios
do mesmo contrato são da etapa 14 e ficam fora),
[ADR-018](../../docs/decisions/ADR-018-valorizacao-estoque.md) (custo médio, "sem custo",
valorização manual e automática, reavaliação, material inativo, idempotência, permissões),
[ADR-022](../../docs/decisions/ADR-022-custeio.md) (estimado, padrão, overhead, pendências,
snapshots, margem, permissões, idempotência),
[ADR-003](../../docs/decisions/ADR-003-autorizacao-equipe-auditoria.md) (papéis e permissões de
custo), [ADR-005](../../docs/decisions/ADR-005-preco-e-ativacao-do-catalogo.md) (preço distinto de
custo), [ADR-007](../../docs/decisions/ADR-007-materias-primas-e-unidades.md) (unidades e seis
casas), [ADR-013](../../docs/decisions/ADR-013-estado-frontend-redux.md),
[ADR-024](../../docs/decisions/ADR-024-estilos-frontend-tailwind.md),
[constituição](../../.specify/memory/constitution.md) (v1.3.0, Princípios I a VIII),
[spec de estoque por variante](../005-estoque-variantes/spec.md) (custo unitário opcional nas
entradas), [spec de estoque de materiais](../007-estoque-materiais/spec.md) (chave por intenção,
resultado incerto, decimais de seis casas), [spec de recursos produtivos](../008-recursos-produtivos/spec.md)
(taxas por vigência, cancelamento de taxa futura) e
[spec da ficha técnica](../009-ficha-tecnica-roteiro/spec.md) (página própria por variante a partir
do produto, índices de nomes de materiais e recursos).

## Clarifications

### Session 2026-12-21

- Q: Em que branch a etapa é desenvolvida? → A: `feat/custos-valorizacao`, criada a partir da
  `main` (`e90dd7d`, igual à `origin/main`); sem commit nem push sem pedido do usuário.
- Q: Onde ficam na navegação a taxa de overhead e o estoque valorizado da loja? → A: Nova área
  "Custos" no menu, visível com `costing.read` ou com `inventory.costs.read` +
  `inventory.stock.read`, com duas páginas: `/custos/estoque` (estoque valorizado da loja) e
  `/custos/overhead` (taxa de overhead). Cada página exige suas próprias permissões. O custo da
  variante e o resumo do produto continuam na página do produto.
- Q: Como identificar as variantes na lista de estoque valorizado da loja, se a API devolve só o
  identificador e o catálogo não tem consulta de variante pelo identificador? → A: A página da loja
  mostra o total e as contagens gerais (todos os itens), mas lista só os materiais, com o nome vindo
  do índice de materiais. O valor por variante fica na página de estoque da variante e no resumo do
  produto. A lacuna (variante sem identificação na lista de valorização) é registrada para o backend.
- Q: Como mostrar o histórico valorizado nas páginas de estoque da variante e do material? → A:
  Seção separada: o histórico de movimentos atual não muda; para quem tem `inventory.stock.read` e
  `inventory.costs.read`, a seção "Valorização" (saldo valorizado e histórico valorizado) é
  acrescentada abaixo dele.
- Q: A página do produto ganha também uma coluna "Custo" na tabela de variantes, além do resumo? →
  A: Sim: coluna "Custo" com o link "Custo de {SKU}" em cada variante (só com `costing.read`, sem
  consulta extra) e, além dela, a seção "Custo do produto" com links nas linhas.

## User Scenarios & Testing _(mandatory)_

### User Story 1 - Consultar o custo estimado de uma variante (Priority: P1)

Um membro com leitura de custeio abre o custo de uma variante a partir da página do produto e vê o
custo estimado de uma unidade, calculado pelo servidor a partir da ficha vigente: a composição por
item (material, tipo, quantidade-base, perda planejada, necessidade bruta, custo médio e custo),
por operação (sequência, nome, centro, máquina, preparação informativa, tempo por unidade, taxas e
custos de mão de obra e máquina) e o overhead (minutos e horas de mão de obra direta, taxa e
custo), os totais por componente e o total, o preço vigente e a margem estimada. Quando faltar
algum custo ou taxa, a estimativa aparece como incompleta, com as pendências listadas e os totais
afetados mostrados como indisponíveis.

**Why this priority**: é o núcleo da etapa e o primeiro passo da jornada de fabricação do gate
("conferir o custo estimado"); sem ele não há padrão nem resumo.

**Independent Test**: com uma variante que tenha ficha aprovada, materiais com custo e taxas
vigentes, abrir o custo e conferir composição, totais e margem com os valores exatos devolvidos
pela API; remover a taxa de overhead e conferir a pendência e os totais indisponíveis; com uma
variante sem ficha vigente, conferir a mensagem própria.

**Acceptance Scenarios**:

1. **Given** um membro com `catalog.products.read` e `costing.read`, **When** abre a página do
   produto, **Then** a tabela de variantes ganha a coluna "Custo" e cada variante tem o link
   "Custo de {SKU}" que leva à página de custo da
   variante; sem `costing.read`, o link não aparece e nenhuma consulta de custeio é feita.
2. **Given** a página de custo de uma variante com estimativa completa, **When** carregada,
   **Then** mostra o produto, o SKU e o estado da variante, a versão da ficha usada ("Ficha versão
   N"), a data de referência das taxas, as linhas de itens e de operações, a linha de overhead, os
   totais por componente (materiais diretos, embalagem, mão de obra, máquinas, overhead) e o total,
   todos com seis casas exatamente como vieram da API.
3. **Given** uma estimativa incompleta, **When** exibida, **Then** a página informa "Custo
   incompleto", lista cada pendência em português com a referência (por exemplo "Material Tecido
   azul sem custo médio", "Centro Costura sem taxa de mão de obra vigente", "Máquina Reta 01 sem taxa
   vigente", "Loja sem taxa de overhead vigente"), mostra "Indisponível" nas linhas, nos totais de
   componente e no total geral que a API devolveu nulos e mostra normalmente os demais.
4. **Given** uma variante sem ficha vigente, **When** a página é carregada, **Then** mostra "Esta
   variante não tem ficha técnica vigente; não há custo estimado." sem linhas nem totais.
5. **Given** a variante com preço vigente, **When** a estimativa é completa, **Then** a página
   mostra o preço em BRL e a margem estimada em valor (BRL, duas casas) e em percentual (duas
   casas), negativa quando negativa; sem preço, com estimativa incompleta ou com preço zero, a
   margem (ou só o percentual, no caso de preço zero) aparece como "Indisponível", nunca como zero.

---

### User Story 2 - Fixar o custo padrão e consultar o histórico (Priority: P1)

Um membro que gere custeio fixa a estimativa completa atual como custo padrão da variante. O
servidor recalcula e congela a estimativa; o painel não envia valores. A página mostra o padrão
vigente com sua margem, e o histórico de padrões (mais recente primeiro) indica qual é o vigente e
se a ficha usada ainda é a vigente; cada padrão abre com sua composição congelada.

**Why this priority**: segundo passo da jornada de fabricação ("fixar o custo padrão"), e o padrão
é a referência que a produção congela na liberação da ordem (etapa 13).

**Independent Test**: com estimativa completa, fixar o padrão, conferir que um único `POST` foi
enviado com `Idempotency-Key` e sem corpo, que o padrão vigente e o histórico foram atualizados, e
abrir o snapshot; com estimativa incompleta, conferir que a ação está indisponível e que a recusa
`409 incomplete_estimate` é explicada.

**Acceptance Scenarios**:

1. **Given** um membro com `costing.read` e `costing.manage` e uma estimativa completa, **When**
   confirma "Fixar custo padrão" no diálogo que mostra o total estimado, **Then** o painel envia um
   único `POST .../standard-costs` com uma `Idempotency-Key` UUID gerada para essa intenção e sem
   corpo, informa "Custo padrão fixado." e recarrega o custo e o histórico.
2. **Given** uma estimativa incompleta ou sem ficha vigente, **When** a página é exibida, **Then** a
   ação de fixar não está disponível e o motivo é informado ("Resolva as pendências para fixar o
   custo padrão." ou a mensagem de ausência de ficha).
3. **Given** que a estimativa mudou entre a consulta e a confirmação, **When** a API responde `409`
   com `incomplete_estimate`, `no_current_specification` ou `archived_variant`, **Then** o painel
   mostra mensagem própria em português para cada código e oferece "Recarregar custo"; nada é
   repetido sozinho.
4. **Given** o histórico de padrões, **When** exibido, **Then** cada linha mostra o instante de
   fixação, a versão da ficha (com "ficha não vigente" quando `specification_version_is_current` é
   falso), a data de referência, o total (seis casas) e a marca "Vigente" no padrão atual, paginado
   em 25 por página; cada linha leva ao snapshot com itens, operações, overhead e totais congelados.
5. **Given** uma variante com padrão vigente e preço, **When** a página é exibida, **Then** mostra o
   total do padrão vigente e a margem padrão (valor e percentual, duas casas), com as mesmas regras
   de indisponibilidade da margem estimada.

---

### User Story 3 - Resumo de custo do produto (Priority: P2)

Na página do produto, um membro com leitura de custeio vê o resumo de custo do produto: por
variante, o estado da estimativa, o custo estimado, o custo padrão, o preço e as margens estimada e
padrão; e, no topo, o menor e o maior custo estimado (só estimativas completas), o menor e o maior
custo padrão (só variantes com padrão) e a contagem de variantes com custo incompleto, sem ficha
vigente e sem padrão.

**Why this priority**: entrega o "resumo por produto com menor/maior custo e margem" do plano, mas
depende das histórias 1 e 2 para fazer sentido.

**Independent Test**: com um produto com três variantes (completa com padrão, incompleta e sem
ficha), conferir faixas, contagens e linhas; sem `costing.read`, conferir que a seção não existe e
que a consulta não é feita.

**Acceptance Scenarios**:

1. **Given** um membro com `catalog.products.read` e `costing.read`, **When** abre a página do
   produto, **Then** vê a seção "Custo do produto" com faixa estimada "de R$ X a R$ Y" e faixa padrão
   no mesmo formato, com custos em seis casas, ou "Indisponível" quando a API devolver nulo, e as
   três contagens.
2. **Given** a seção, **When** listada, **Then** cada variante mostra SKU, situação ("Completo",
   "Incompleto", "Sem ficha vigente"), custos estimado e padrão (ou "Indisponível"/"Sem padrão"),
   preço (ou "Sem preço") e margens no formato "R$ X · Y %" com duas casas (ou "Indisponível"), e leva à página de custo da
   variante.
3. **Given** um produto com mais de 100 variantes, **When** a API responde `truncated = true`,
   **Then** a seção avisa que o resumo considera só as 100 primeiras variantes.
4. **Given** um membro sem `costing.read`, **When** abre a página do produto, **Then** a seção não
   aparece, a página não faz a consulta de resumo e nenhum valor de custo ou margem é exibido.

---

### User Story 4 - Taxa de overhead por vigência (Priority: P2)

Um membro com leitura de custeio consulta a taxa de overhead vigente hoje (BRL por hora de mão de
obra direta) e o histórico de taxas, incluindo as canceladas. Quem gere custeio inclui uma taxa com
data de início e cancela uma taxa que ainda não começou a valer.

**Why this priority**: sem taxa de overhead toda estimativa fica incompleta; é pré-requisito
operacional do padrão, mas a regra é simples e espelha as taxas de recursos da etapa 10.

**Independent Test**: sem taxa, conferir "Nenhuma taxa vigente" (nunca zero); incluir a primeira
taxa com data passada; incluir uma futura; cancelar a futura; conferir as recusas de vigência.

**Acceptance Scenarios**:

1. **Given** um membro com `costing.read`, **When** abre a página de overhead, **Then** vê a taxa
   vigente hoje (valor com até seis casas, "R$ X por hora de mão de obra direta", e início da
   vigência) ou "Nenhuma taxa de overhead vigente." e o histórico em ordem de início, com início,
   fim derivado (início da próxima taxa não cancelada, ou "Sem fim"), valor, estado ("Vigente",
   "Futura", "Encerrada", "Cancelada") e instante de cancelamento, paginado em 25.
2. **Given** um membro com `costing.read` e `costing.manage`, **When** inclui uma taxa com valor e
   data de início, **Then** o valor é validado como decimal não negativo com até seis casas e no
   máximo 999.999.999,999999 (recusado, nunca arredondado), o painel envia um único `POST` com
   `Idempotency-Key` e o valor como texto exato, e o histórico é recarregado.
3. **Given** uma inclusão recusada com `409 rate_not_after_latest` ou `rate_before_today`, **When**
   a resposta chega, **Then** o diálogo mostra a mensagem em português e mantém os dados digitados.
4. **Given** uma taxa futura não cancelada, **When** o membro confirma "Cancelar taxa", **Then** o
   painel envia o cancelamento e atualiza o histórico; `409 rate_already_effective` é explicado.
5. **Given** um membro sem `costing.manage`, **When** abre a página, **Then** vê a consulta sem
   ações de inclusão ou cancelamento.
6. A página explica, em uma linha, que a taxa não deve incluir depreciação, energia e manutenção das
   máquinas cadastradas, que já estão nas taxas de máquina (ADR-022).

---

### User Story 5 - Valorização de estoque por item e da loja (Priority: P2)

Um membro com leitura de custo de estoque vê, na página de estoque da variante e na de estoque do
material, a valorização vigente (quantidade, valor em estoque em BRL e custo médio com seis casas,
ou "Sem custo") e o histórico valorizado (movimentos, valorizações iniciais e reavaliações, mais
recente primeiro). Também vê o estoque valorizado da loja: total em BRL, quantidade de itens
valorizados e sem custo, e a lista de materiais com filtro por custo.

**Why this priority**: entrega "estoque valorizado (total, por variante e por material)" do plano;
o custo médio dos materiais é a entrada do custo estimado.

**Independent Test**: com um material valorizado e uma variante sem custo, conferir as duas
seções e o histórico; conferir o total da loja e os filtros; sem `inventory.costs.read`, conferir
que nada disso aparece nem é consultado.

**Acceptance Scenarios**:

1. **Given** um membro com `inventory.stock.read` e `inventory.costs.read`, **When** abre o estoque
   de uma variante ou de um material, **Then** vê a seção "Valorização" com quantidade (inteira para
   variante; decimal na unidade-base para material), valor em estoque (BRL, duas casas) e custo
   médio (seis casas, "por unidade" ou "por {unidade-base}"); item sem custo mostra "Sem custo",
   nunca R$ 0,00.
2. **Given** a mesma seção, **When** o histórico valorizado é exibido, **Then** cada entrada mostra
   instante, tipo ("Movimento — {motivo}", "Valorização inicial manual", "Valorização inicial
   automática", "Reavaliação"), variação de quantidade, variação de valor, custo unitário, valor e
   custo médio após, e o motivo da reavaliação; valores nulos aparecem como "—"; paginado em 25.
3. **Given** um membro com essas permissões, **When** abre o estoque valorizado da loja (área
   "Custos"), **Then** vê o total em BRL e as contagens de itens valorizados e sem custo de todos os
   itens, e a lista de materiais (nome, quantidade e unidade-base, valor e custo médio ou "Sem
   custo"), filtrável por "com custo"/"sem custo", paginada em 25; cada material leva à sua página
   de estoque, e a página indica onde consultar o valor por variante.
4. **Given** um membro sem `inventory.costs.read` (por exemplo `catalog_manager` ou
   `materials_manager`), **When** abre o estoque da variante ou do material, **Then** a seção de
   valorização não aparece, nenhuma rota de valorização é consultada e o restante da página funciona
   como antes.

---

### User Story 6 - Valorização inicial e reavaliação (Priority: P3)

Um membro com permissão de ajuste e de custo de estoque informa uma vez o custo do saldo existente
sem custo de um item (valorização inicial) e altera o valor em estoque de um item valorizado sem
mudar a quantidade (reavaliação), com motivo.

**Why this priority**: necessário para dar custo ao saldo antigo sem compras no painel, mas é uma
operação pontual.

**Independent Test**: num item com saldo e sem custo, valorizar e conferir o novo custo médio e a
entrada no histórico; num item valorizado, reavaliar e conferir a diferença; conferir as recusas
`409` e a nova tentativa após resultado incerto.

**Acceptance Scenarios**:

1. **Given** um membro com `inventory.stock.adjust` e `inventory.costs.read` e um item com saldo
   positivo e sem custo, **When** abre "Valorizar saldo", **Then** informa o custo unitário (até seis
   casas, não negativo) — para material, numa unidade habilitada escolhida (padrão: unidade-base) —
   e, ao confirmar, o painel envia um único `POST .../opening-valuation` com `Idempotency-Key` e o
   custo como texto exato, mostra "Saldo valorizado." e recarrega valorização e histórico.
2. **Given** um item valorizado com saldo positivo, **When** o membro abre "Reavaliar", **Then**
   informa o novo valor em estoque (BRL, até duas casas, não negativo, diferente do atual) e o motivo
   (obrigatório, até 500 caracteres); o painel envia um único `POST .../revaluations` e mostra a
   diferença registrada.
3. **Given** item sem saldo, item já valorizado na valorização inicial, ou item sem custo na
   reavaliação, **When** a ação não se aplica, **Then** ela não é oferecida; se a API ainda assim
   responder `409`, a mensagem é exibida em português e os dados digitados permanecem.
4. **Given** material inativo, **When** o membro valoriza ou reavalia, **Then** a ação é oferecida
   normalmente (ADR-018 aceita material inativo nessas operações).
5. **Given** resposta perdida ou `5xx` depois do envio, **When** o membro tenta de novo, **Then** o
   painel reutiliza a mesma chave e os mesmos dados; mudar os dados gera nova chave; nada é repetido
   sozinho, nem após `401`.

---

### User Story 7 - Perfis, sessão, troca de loja, contrato e documentação (Priority: P2)

O painel respeita os papéis do ADR-003: `auditor` consulta custos e valorização sem nenhuma ação de
escrita; `production_manager` consulta e gere custeio; `inventory_manager` vê valorização e
valoriza/reavalia, sem custeio; `catalog_manager` e `materials_manager` não veem custo algum. A
troca de loja e o fim da sessão descartam todos os dados de custo. Os tipos do contrato de custeio
são gerados e versionados, e o plano registra as evidências da etapa.

**Why this priority**: é a garantia de segurança do aceite ("custo e margem só aparecem com as
permissões de custo") e da troca de contexto.

**Independent Test**: com cada papel, abrir produto, custo da variante, overhead e estoques e
conferir o que aparece e o que é consultado; trocar de loja com consultas de custo pendentes e
conferir que nenhum dado da loja anterior aparece.

**Acceptance Scenarios**:

1. **Given** cada papel do ADR-003, **When** navega pelas telas da etapa, **Then** vê somente o que
   suas permissões autorizam e nenhuma requisição de custeio ou valorização é feita sem a permissão
   correspondente.
2. **Given** consultas de custo pendentes, **When** o membro troca de loja, **Then** as respostas da
   loja anterior são descartadas, os dados de custo e valorização são limpos e as páginas de custo
   da variante e de snapshot voltam para `/produtos`.
3. **Given** `401` em consulta, **When** a renovação de sessão funciona, **Then** só a consulta
   `GET` é repetida; mutações nunca são repetidas automaticamente.
4. **Given** o contrato de custeio, **When** `npm run api:generate` roda, **Then** gera
   `src/api/generated/costing.ts`, versionado junto com os demais tipos, e o gate de CI verifica o
   arquivo.

---

### Edge Cases

- Estimativa com `totals` presentes mas `total` nulo e alguns componentes preenchidos: mostrar cada
  componente conforme veio; nunca somar no cliente.
- Pendência repetida para o mesmo material em dois itens: exibir como a API listou, sem deduplicar
  nem inventar.
- Operação sem máquina: custo de máquina "Sem máquina", distinto de "Indisponível" (máquina sem taxa).
- Operação com tempo por unidade zero: custos de mão de obra e máquina "0,000000"; não é pendência.
- Taxa ou custo médio zero explícito: exibido como zero (não é pendência).
- Margem negativa: exibida com sinal negativo, sem estilo que a esconda.
- Variante arquivada: o custo é consultável; fixar o padrão não é oferecido e `409
archived_variant` é explicado se ocorrer.
- Padrão vigente baseado em ficha não vigente: a página destaca "O custo padrão vigente foi
  calculado com a ficha versão N, que não é mais a vigente."
- Duplo clique em "Fixar custo padrão" ou em confirmar valorização: um único envio por intenção.
- `422 validation_error` em qualquer mutação: mensagem no diálogo, dados mantidos.
- `404` em custo, snapshot ou valorização (id inexistente, de outra loja ou malformado): "Esta
  variante não está disponível." / "Este custo padrão não está disponível." sem revelar existência;
  id malformado não é consultado.
- Snapshot de outra variante acessado pelo endereço da variante errada: tratado como indisponível.
- `503`/rede em consulta: mensagem com "Tentar de novo"; em mutação: resultado incerto com nova
  tentativa usando a mesma chave.
- Nomes de material, centro ou máquina indisponíveis (sem `materials.read`/`resources.read` ou item
  fora do índice): exibir o identificador abreviado, como na etapa 11.
- Loja com muitos materiais valorizados: a lista é paginada pela API (limite 100, offset até
  10.000); o painel usa 25 por página e não pede além do teto.
- Histórico valorizado com motivos da produção (`production_consumption`, `production_loss`,
  `production_return`, `production_output`, `production_output_reversal`): rótulos em português já
  usados nos históricos de estoque.
- Data da taxa de overhead: a API usa datas UTC; o painel exibe a data como dia (sem conversão de
  fuso que mude o dia) e calcula "Futura"/"Vigente" só a partir da resposta `effective` e do campo
  `status`, usando como "hoje" o campo `date` dessa resposta, sem decidir vigência pelo relógio
  local.

## Requirements _(mandatory)_

### Functional Requirements

**Custo da variante (custeio)**

- **FR-001**: O painel MUST oferecer o custo de uma variante somente a membros com
  `catalog.products.read` e `costing.read`, por um link "Custo de {SKU}" na coluna "Custo" da tabela de
  variantes da página do produto (sem consulta extra por variante) e pelas linhas da seção "Custo do
  produto", levando a
  `/produtos/{produtoId}/variantes/{varianteId}/custo`. Sem as permissões, o link não aparece, o
  endereço direto mostra a mensagem de permissão e nenhuma consulta de custeio é feita.
- **FR-002**: A página de custo MUST exibir, a partir de `GET /admin/costing/variants/{id}/cost`:
  estado da variante, estado da estimativa, versão da ficha usada, data de referência, linhas de
  itens (posição, nome do material, tipo, quantidade-base e unidade-base, perda planejada,
  necessidade bruta, custo médio e custo), linhas de operações (sequência, nome, centro, máquina,
  preparação marcada como "informativo, fora do custo", tempo por unidade, taxa e custo de mão de
  obra, taxa e custo de máquina), linha de overhead (minutos e horas de mão de obra direta, taxa e
  custo), totais por componente e total.
- **FR-003**: Custo incompleto MUST ser exibido como tal: o estado "Custo incompleto", a lista de
  pendências com rótulos em português e a referência nomeada, e "Indisponível" em cada linha, total
  de componente e total geral que vier nulo. O cliente MUST NOT somar, recalcular, completar com
  zero ou arredondar valores de custo.
- **FR-004**: Variante sem ficha vigente (`no_current_specification`) MUST mostrar mensagem própria,
  sem linhas, totais nem margem estimada.
- **FR-005**: A página MUST exibir o preço vigente (BRL) e as margens estimada e padrão (valor em
  BRL e percentual, duas casas) como vieram da API; margem nula MUST aparecer como "Indisponível",
  com o motivo quando derivável (sem preço, custo incompleto, sem padrão, preço zero).
- **FR-006**: A página MUST exibir o padrão vigente (total, instante, versão da ficha e aviso de
  ficha não vigente) ou "Sem custo padrão".

**Custo padrão**

- **FR-007**: Membros com `costing.read` e `costing.manage` MUST poder fixar o custo padrão quando a
  estimativa estiver completa e a variante ativa, por confirmação que mostra o total estimado; o
  painel MUST enviar `POST .../standard-costs` sem corpo, com uma `Idempotency-Key` UUID gerada uma
  vez por intenção e reutilizada em nova tentativa após resultado incerto.
- **FR-008**: Recusas `409` (`incomplete_estimate`, `no_current_specification`, `archived_variant`,
  `idempotency_key_reused`) MUST ter mensagens próprias em português e oferecer "Recarregar custo";
  a fixação nunca é repetida automaticamente.
- **FR-009**: O histórico de padrões MUST ser listado do mais recente ao mais antigo, 25 por página
  (`?pagina=N`), com instante, versão da ficha e indicação de ficha não vigente, data de referência,
  total e marca "Vigente"; cada padrão MUST abrir em
  `/produtos/{produtoId}/variantes/{varianteId}/custo/padroes/{padraoId}` com a composição
  congelada (itens, operações com taxas aplicadas, overhead, totais). O autor não é exibido.

**Resumo do produto**

- **FR-010**: A página do produto MUST exibir, só com `costing.read`, a seção "Custo do produto" a
  partir de `GET /admin/costing/products/{id}/cost-summary`: faixas de custo estimado e padrão,
  contagens de incompletas, sem ficha e sem padrão, aviso de truncamento e uma linha por variante
  (SKU, situação, custos, preço e margens) com link para o custo da variante. Sem a permissão, a
  consulta MUST NOT ser feita.

**Overhead**

- **FR-011**: O painel MUST oferecer a página de taxa de overhead a membros com `costing.read`, com
  a taxa vigente hoje (`GET /overhead-rates/effective`, sem data) ou a ausência explícita, e o
  histórico (`GET /overhead-rates`, 25 por página) com início, fim derivado, valor, estado e
  cancelamento, em `/custos/overhead`. A área "Custos" do menu MUST aparecer com `costing.read` ou
  com `inventory.costs.read` + `inventory.stock.read`, e a página inicial da área (`/custos`) MUST
  levar às páginas que o membro pode ver; cada página sem permissão mostra a mensagem de permissão
  sem consultar a API.
- **FR-012**: Membros com `costing.read` e `costing.manage` MUST poder incluir taxa (valor decimal
  não negativo com até seis casas, máximo 999.999.999,999999, recusado e nunca arredondado; data de
  início entre 2000-01-01 e 9999-12-31) com `Idempotency-Key` por intenção, e cancelar taxa futura
  com confirmação; as recusas `rate_not_after_latest`, `rate_before_today`,
  `rate_already_effective` e `idempotency_key_reused` MUST ter mensagens em português.

**Valorização de estoque**

- **FR-013**: Com `inventory.stock.read` e `inventory.costs.read`, as páginas de estoque da variante
  e do material MUST exibir, abaixo do histórico de movimentos atual (que não muda), a seção
  "Valorização" (`GET .../valuation`) e o histórico valorizado
  (`GET .../valuation/entries`, 25 por página). Sem essas permissões, MUST NOT consultar nem exibir.
- **FR-014**: O painel MUST exibir, em `/custos/estoque`, o estoque valorizado da loja (`GET
/admin/inventory/valuation`) com o total em BRL e as contagens de itens valorizados e sem custo de
  todos os itens (variantes e materiais), e a lista só de materiais (`item_kind=material`) com nome
  do índice de materiais, quantidade e unidade-base, valor e custo médio ou "Sem custo", filtro "com
  custo"/"sem custo" e 25 por página, cada material com link para seu estoque. A página MUST
  informar que o valor por variante está no estoque de cada variante e no resumo do produto.
- **FR-015**: Com `inventory.stock.adjust` e `inventory.costs.read`, o painel MUST oferecer
  "Valorizar saldo" a item com saldo positivo e sem custo (custo unitário; para material, unidade
  habilitada escolhida, padrão unidade-base) e "Reavaliar" a item com saldo positivo e custo (novo
  valor BRL até duas casas, diferente do atual, e motivo até 500 caracteres), ambos com
  `Idempotency-Key` por intenção, reutilizada só com os mesmos dados; material inativo é aceito.
- **FR-016**: Recusas `409` e `422` das mutações de valorização MUST ser exibidas em português, com
  os dados do formulário preservados; respostas `200` de repetição idempotente MUST ser tratadas
  como sucesso.

**Transversais**

- **FR-017**: Custos unitários, custos médios, taxas e custos de linha MUST ser exibidos com seis
  casas e valores em BRL (valor em estoque, variações de valor, preço, margem em valor) com duas,
  exatamente como os textos decimais da API, só trocando o separador para a vírgula e agrupando
  milhares; nenhum valor de custo passa por ponto flutuante.
- **FR-018**: Entradas de valores (custo unitário, valor em estoque, taxa de overhead) MUST ser
  validadas como texto decimal exato no cliente (vírgula ou ponto, sem sinal, limite de casas) e
  enviadas como texto com ponto, sem arredondar.
- **FR-019**: Os dados de custeio e de valorização MUST ficar em slices por domínio do store,
  limpos na troca de loja e no fim da sessão; respostas atrasadas da loja anterior MUST ser
  descartadas.
- **FR-020**: Toda tela da etapa MUST tratar carregamento, erro (com "Tentar de novo"), lista vazia,
  ausência de permissão e `404` sem revelar dados de outra loja, e funcionar em 320 px sem rolagem
  horizontal.
- **FR-021**: Nomes de materiais, centros e máquinas nas composições MUST vir dos índices já
  existentes dos domínios de materiais e recursos; sem nome disponível, exibir o identificador
  abreviado.
- **FR-022**: `npm run api:generate` MUST gerar os tipos de custeio em
  `src/api/generated/costing.ts`, versionados, e o gate do `AGENTS.md`/CI MUST verificar o novo
  arquivo; o plano do Admin MUST receber as evidências da etapa 12.
- **FR-023**: As rotas de custo real, variação e relatórios do contrato de custeio MUST NOT ser
  usadas nesta etapa (etapa 14), nem qualquer tela de produção (etapa 13).

### Key Entities

- **Valorização do item**: tipo (variante ou material), item, quantidade e unidade, se tem custo,
  valor em estoque (BRL) e custo médio (seis casas), ou "sem custo".
- **Entrada do histórico valorizado**: movimento, valorização inicial (manual ou automática) ou
  reavaliação; variação de quantidade e de valor, custo unitário, valor e custo médio após, motivo,
  instante.
- **Estoque valorizado da loja**: total em BRL, itens valorizados e sem custo, lista de itens.
- **Estimativa de custo**: estado (completa, incompleta, sem ficha vigente), versão da ficha, data
  de referência, linhas de itens, operações e overhead, totais por componente, pendências.
- **Custo padrão**: snapshot imutável de uma estimativa completa; vigente ou histórico; ficha usada
  e se ainda é vigente; total e composição congelada.
- **Margem**: valor e percentual contra o preço vigente, ou indisponível.
- **Resumo de custo do produto**: faixas, contagens, truncamento e linhas por variante.
- **Taxa de overhead**: valor por hora de mão de obra direta, início, estado (ativa ou cancelada),
  fim derivado; taxa vigente numa data ou ausência.
- Referências de outros domínios (somente leitura): produto, variante e preço (catálogo/preço),
  material e unidades (materiais), centro e máquina (recursos), versão da ficha (engenharia).

## Success Criteria _(mandatory)_

### Measurable Outcomes

- **SC-001**: Um lojista confere o custo estimado de uma variante e fixa o custo padrão em menos de
  2 minutos a partir da página do produto.
- **SC-002**: Em 100% das telas, nenhum custo, valor de estoque ou margem aparece para membros sem a
  permissão de custo correspondente, e nenhuma consulta de custo é feita para eles.
- **SC-003**: Em 100% dos casos de custo incompleto, margem nula ou item sem custo, a interface
  mostra "Indisponível", "Sem custo" ou a pendência, e nunca R$ 0,00 ou 0,000000.
- **SC-004**: Nenhum valor de custo exibido difere do texto devolvido pela API além da troca de
  separador e do agrupamento de milhares; nenhum valor enviado difere do digitado além da troca de
  vírgula por ponto.
- **SC-005**: Cada intenção de fixar padrão, incluir taxa, valorizar ou reavaliar gera exatamente um
  registro, mesmo com duplo clique ou nova tentativa após resultado incerto.
- **SC-006**: Após trocar de loja, nenhum dado de custo ou valorização da loja anterior aparece.
- **SC-007**: Testes, lint, formatação, geração de tipos e build passam.

## Assumptions

- O backend da `main` oferece os contratos de estoque v1.3.0 e de custeio v1.1.0 idênticos aos
  versionados neste repositório.
- Matriz de papéis (ADR-003, ADR-018, ADR-022): `inventory.costs.read` para `owner`,
  `administrator`, `auditor`, `inventory_manager` e `procurement_manager`; `costing.read` para
  `owner`, `administrator`, `production_manager` e `auditor`; `costing.manage` para `owner`,
  `administrator` e `production_manager`. Todo papel com `costing.read` tem `inventory.costs.read` e
  `resources.read`. `procurement_manager` não tem `inventory.stock.read` e, portanto, não vê
  valorização.
- O ponto de entrada do custo da variante é a página do produto (como estoque e ficha técnica), com
  um link por variante; o snapshot do padrão tem rota própria abaixo da página de custo.
- O campo opcional de custo unitário nas entradas manuais já existe (etapas 7 e 9) e não muda.
- Estimativa para data passada ou futura, estimativa de rascunho, markup e sugestão de preço ficam
  fora (ADR-022).
- Autores (`created_by_user_id`, `actor_user_id`, `cancelled_by_user_id`) não são exibidos (sem
  leitura de equipe no escopo do Admin), como na etapa 11.
- Sem commit nem push sem pedido do usuário.
