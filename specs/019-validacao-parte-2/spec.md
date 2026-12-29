# Feature Specification: Validação da Parte 2 (jornada da venda)

**Feature Branch**: `main` (sem branch dedicada; nenhuma branch foi solicitada)

**Created**: 2026-12-29

**Status**: Draft

**Input**: User description: "Etapa 24 do plano do Admin (docs/frontend_admin_plano.md, linha '24.
Validação da Parte 2'): roteiro no navegador com o backend local e a loja pública: publicar,
configurar frete, comprar na loja, operar o pedido no painel e conferir estoque, avisos e
indicadores, nos papéis e com troca de loja. Aceite: jornada completa da venda sem pagamento;
problemas que bloqueiam corrigidos."

**Referências**: [plano do Admin](../../docs/frontend_admin_plano.md) (etapa 24; "Parte 2: loja e
vendas"; "Gate de entrega"; "Preparação local"; evidências das etapas 19 a 23),
[constituição](../../.specify/memory/constitution.md) v1.3.0 (Princípios II, III, IV, VI e VII),
[relatório de saída da Parte 2](../../docs/saida-parte-2-loja.md),
[contrato da loja pública](../../docs/openapi-public-storefront.yaml),
[ADR-003](../../docs/decisions/ADR-003-autorizacao-equipe-auditoria.md) (papéis) e a validação
anterior, [013-validacao-gate-entrega](../013-validacao-gate-entrega/spec.md).

## Clarifications

### Session 2026-12-29

- Q: Como fazer a compra, se a loja pública ainda não existe? → A: Pela API pública do backend
  (carrinho, cotação e checkout), por um roteiro. A etapa 24 pode ser concluída no painel, e a
  compra pela tela da loja fica registrada como pendência para quando a loja existir.
- Q: Em qual base de dados local rodar? → A: Numa base nova, criada do zero: migrações, bootstrap do
  lojista, contas por convite e segunda loja, com o backend local reiniciado apontando para ela.
- Q: Repetir também a jornada da Parte 1? → A: Regressão completa: as duas jornadas inteiras, em
  todos os papéis do gate e com duas lojas.

## Contexto

As etapas 19 a 23 foram validadas uma a uma, cada uma com massa própria. Falta conferir a venda **de
ponta a ponta**: o mesmo produto publicado, vendido, expedido e contado nos indicadores, com os
efeitos de um passo conferidos no seguinte, e a mesma jornada vista por cada papel e com duas
lojas. Esta etapa não acrescenta telas nem capacidades: valida, registra o que foi observado e
corrige só o que bloquear a jornada.

A loja pública, prevista num repositório próprio, ainda não existe: há apenas a API pública do
backend, e é por ela que a validação compra (FR-003). A validação também repete a jornada de venda
da Parte 1, para conferir que as etapas 19 a 23 não a quebraram.

## User Scenarios & Testing _(mandatory)_

### User Story 1 - Jornada da venda de ponta a ponta (Priority: P1)

O lojista proprietário publica um produto com estoque, configura o frete e recebe uma compra.
Vê o aviso e o pedido, confirma, expede, confere a baixa do estoque, acrescenta um evento de
rastreio, cancela outro pedido com motivo e confere os indicadores do período.

**Why this priority**: é a jornada do gate de entrega da Parte 2 e o aceite da etapa.

**Independent Test**: com um produto criado para esta validação, executar a jornada do primeiro ao
último passo e comparar cada valor exibido com o que o backend devolve.

**Acceptance Scenarios**:

1. **Given** um produto ativo com preço e estoque, **When** o lojista o publica e salva uma região
   de frete, **Then** o produto aparece como publicado e visível e passa a poder ser comprado com
   entrega nessa região.
2. **Given** a loja aberta, **When** um comprador conclui uma compra, **Then** o painel mostra um
   aviso novo ligado ao pedido, e itens, totais, contato, endereço e frete são iguais aos da compra.
3. **Given** o pedido aguardando pagamento, **When** o lojista o confirma, **Then** o pedido fica
   confirmado, o pagamento continua pendente e nenhum texto diz que foi pago.
4. **Given** o pedido confirmado, **When** o lojista o expede, **Then** o saldo da variante cai na
   quantidade vendida e o histórico mostra uma única saída "Venda" ligada ao pedido.
5. **Given** o pedido expedido, **When** o lojista acrescenta um evento de rastreio, **Then** o
   evento aparece uma única vez e o atendimento reflete o novo estado.
6. **Given** um segundo pedido, **When** o lojista o cancela com motivo, **Then** o pedido fica
   cancelado com o motivo e o saldo físico da variante não muda.
7. **Given** os pedidos da jornada, **When** o lojista abre os indicadores do período, **Then**
   quantidade, total, ticket médio, estados e produtos vendidos refletem a jornada e coincidem com o
   backend.

---

### User Story 2 - Jornada de cadastro da Parte 1 de ponta a ponta (Priority: P1)

Numa base nova, o lojista proprietário entra, seleciona a loja, cria categoria, produto com
descrição e preço e variantes com e sem preço próprio, confere o preço efetivo, ativa o produto,
define o estoque e confere o histórico, cadastra um material com custo, monta a ficha de custos e
confere custo e margem, e envia, ordena e remove fotos. Esse produto é o vendido na User Story 1.

**Why this priority**: é a outra metade do gate de entrega e produz, só pela interface, o produto da
jornada da venda.

**Independent Test**: numa loja vazia, executar os passos pela interface e comparar cada valor com o
do backend.

**Acceptance Scenarios**:

1. **Given** uma loja vazia, **When** o lojista abre cada área, **Then** vê listas vazias ou
   configuração inicial, sem erro.
2. **Given** o produto com preço, **When** ele cria uma variante sem preço próprio e outra com,
   **Then** o preço efetivo de cada uma é o do backend.
3. **Given** o produto ativo, **When** ele define a quantidade contada, **Then** o saldo e o
   histórico mostram a mudança.
4. **Given** um material com custo unitário, **When** ele monta a ficha de custos da variante,
   **Then** custo total e margem são exibidos como o backend os calcula.
5. **Given** fotos enviadas, **When** ele as ordena e remove uma, **Then** a primeira é a principal e
   a removida não aparece mais.

---

### User Story 3 - As jornadas em cada papel (Priority: P2)

Cada papel do gate percorre as áreas das duas jornadas. Nas áreas da Parte 2: o gestor de clientes opera pedidos sem vitrine nem
frete; o gestor de catálogo cuida da vitrine sem pedidos nem frete; o auditor só lê; e o gestor de
estoque não vê nenhuma das áreas novas. Nas da Parte 1, o gestor de catálogo escreve no catálogo sem
estoque nem leitura de materiais, o gestor de estoque altera o estoque sem escrever no catálogo, o
gestor de clientes não vê nenhuma e o auditor só lê.

**Why this priority**: o gate exige a repetição e ela protege as regras de permissão.

**Independent Test**: com uma conta de cada papel, conferir menu, acesso pelo endereço, ações
disponíveis e consultas feitas em cada área.

**Acceptance Scenarios**:

1. **Given** um gestor de clientes, **When** ele percorre o painel, **Then** confirma, cancela e
   expede pedidos e vê os indicadores, e não tem "Vitrine" nem "Frete".
2. **Given** um gestor de catálogo, **When** ele percorre o painel, **Then** publica e retira
   produtos, e não tem "Pedidos", "Frete" nem "Indicadores".
3. **Given** um auditor, **When** ele abre todas as áreas da jornada, **Then** vê os dados e nenhuma
   ação de escrita.
4. **Given** um gestor de estoque, **When** ele percorre o painel, **Then** não tem "Vitrine",
   "Frete", "Pedidos" nem "Indicadores", e o histórico mostra a venda sem ligação para o pedido.
5. **Given** um papel sem acesso a uma área, **When** ele abre o endereço dela, **Then** vê a falta
   de permissão, sem dados e sem consulta à área.
6. **Given** um gestor de catálogo e um de estoque, **When** cada um percorre a jornada da Parte 1,
   **Then** conclui os passos que seu papel permite e não tem ações para os demais.

---

### User Story 4 - Troca de loja durante a jornada (Priority: P2)

Um usuário com duas lojas troca de loja com cada área da jornada aberta, e nada da loja anterior
aparece na nova.

**Why this priority**: isolamento entre lojas é requisito estrutural.

**Independent Test**: trocar da Loja Alfa para a Beta com dados carregados, com uma consulta em
andamento e com um formulário alterado.

**Acceptance Scenarios**:

1. **Given** uma área de qualquer das duas jornadas aberta na loja A, **When** o usuário troca para a loja B, **Then**
   nenhum dado da loja A aparece (catálogo, estoque, materiais, fotos, vitrine, frete, pedidos,
   avisos ou indicadores).
2. **Given** uma consulta da loja A em andamento, **When** a troca termina antes da resposta,
   **Then** a resposta atrasada é descartada.
3. **Given** um formulário com alteração não salva, **When** o usuário pede a troca, **Then** o
   descarte é confirmado antes.

---

### User Story 5 - Problemas, correções e aceite (Priority: P2)

Tudo o que for observado fica registrado e classificado. Só os bloqueantes do painel são
corrigidos, cada um com teste; os demais viram pendências para decisão. O lojista aprova a etapa
pelas evidências.

**Why this priority**: transforma a sessão em aceite verificável.

**Independent Test**: conferir o registro, os testes das correções e o resultado dos gates.

**Acceptance Scenarios**:

1. **Given** a sessão concluída, **When** o registro é revisado, **Then** cada problema tem passo,
   papel, evidência, gravidade, causa provável e decisão.
2. **Given** um bloqueante do painel, **When** ele é corrigido, **Then** há um teste que falhava
   antes e passa depois, e a parte afetada da jornada é repetida.
3. **Given** a última correção, **When** as verificações da CI são executadas, **Then** todas passam
   e o resultado fica registrado.

### Edge Cases

- A loja está fechada: nada pode ser comprado até o lojista abri-la nas configurações da vitrine.
- O estoque não cobre um pedido confirmado: a expedição é recusada com mensagem própria e nada é
  baixado.
- Um pedido é cancelado antes da expedição: a quantidade volta a ficar disponível para compra.
- O produto é retirado da vitrine depois da compra: o pedido continua legível e operável.
- O CEP do comprador está fora das regiões: não há entrega disponível e nenhum pedido é criado.
- Falha do backend ou do ambiente: registrada como bloqueio externo, separada de defeito do painel.
- Defeito do backend: registrado como pendência, sem contorno no painel (Princípio II).
- Correção que exigiria tela ou capacidade nova: registrada como pendência (Princípio VII).

## Requirements _(mandatory)_

### Functional Requirements

- **FR-001**: A validação MUST executar a jornada completa: abrir a loja (fechada numa base nova) →
  publicar o produto → configurar o frete → comprar → ver o aviso e o pedido → confirmar → expedir e conferir a baixa do estoque →
  acrescentar um evento de rastreio → cancelar outro pedido com motivo → conferir os indicadores.
- **FR-002**: Todos os passos do lojista MUST ser feitos pela interface do painel, num navegador
  real, contra o backend local. Chamadas diretas servem só para preparar o ambiente (aceite dos
  convites, segunda loja e um cupom, que não têm tela no painel), para a compra conforme o FR-003 e
  para conferir valores ou recusas.
- **FR-003**: A compra MUST usar o fluxo público de carrinho, cotação e checkout do backend,
  executado por um roteiro. A compra pela tela da loja pública MUST ficar registrada como pendência
  no plano, a cumprir quando a loja existir, e não impede a conclusão da etapa.
- **FR-004**: Cada valor exibido (preço, frete, desconto, total, saldo, indicadores) MUST ser
  comparado com o do backend, como decimal exato.
- **FR-005**: Os indicadores MUST ser comparados antes e depois da jornada, e a diferença MUST
  corresponder aos pedidos dela.
- **FR-006**: Nenhuma tela da jornada MUST afirmar que um pedido foi pago ou que houve dinheiro
  recebido.
- **FR-007**: As duas jornadas MUST ser repetidas com `customer_manager`, `catalog_manager`, `auditor` e
  `inventory_manager`, conferindo menu, acesso pelo endereço, ações e ausência de consultas às áreas
  sem permissão.
- **FR-008**: A troca de loja MUST ser exercitada em catálogo, estoque, materiais, custos, fotos,
  vitrine, frete, pedidos (lista e detalhe), avisos e indicadores,
  com dados carregados e com consulta em andamento; e, em frete e conteúdo da vitrine, com
  formulário alterado.
- **FR-009**: Expedir e acrescentar evento MUST levar chave de idempotência, e nenhuma mutação da
  jornada MUST ser repetida automaticamente.
- **FR-010**: O ambiente MUST seguir "Preparação local" do plano: base dedicada, nunca
  compartilhada, e credenciais fora do repositório e dos logs. A base MUST ser nova, criada do zero
  com migrações e bootstrap do proprietário; as contas dos papéis entram por convite. As bases
  existentes MUST NOT ser alteradas nem apagadas, e ao final o ambiente local MUST voltar à base
  usada antes.
- **FR-011**: A validação MUST executar também a jornada da Parte 1 completa (entrar → selecionar
  loja → categoria → produto com descrição e preço → variantes com e sem preço próprio → preço
  efetivo → ativação → estoque e histórico → material com unidade e custo → ficha de custos, custo e
  margem → enviar, ordenar e remover fotos), e o produto criado nela MUST ser o vendido na jornada
  da venda.
- **FR-012**: Todo problema MUST ser registrado em `problemas.md` desta feature com passo, papel,
  evidência, gravidade, causa provável (painel, backend ou ambiente) e decisão.
- **FR-013**: É bloqueante o problema que impede concluir a jornada ou viola segurança, isolamento
  de loja, permissão ou integridade de valores. Os demais são não bloqueantes.
- **FR-014**: Só os bloqueantes do painel MUST ser corrigidos, cada um com teste que falhe antes da
  correção, e a parte afetada da jornada MUST ser repetida. Os demais ficam como pendência com
  decisão proposta.
- **FR-015**: As verificações da CI MUST passar antes da sessão e depois da última correção.
- **FR-016**: O resultado MUST ser registrado em "Evidências da etapa 24" no plano do Admin, com as
  pendências em "Pontos a resolver". A etapa só é marcada como concluída após o aceite do lojista.
- **FR-017**: Nenhuma credencial, token ou dado pessoal MUST aparecer em registros, evidências ou
  arquivos versionados; os compradores da validação são fictícios.

### Key Entities

- **Jornada**: sequência de passos do gate, executada por um papel numa loja, com resultado
  esperado e observado.
- **Compra de validação**: pedido fictício criado pelo fluxo público para a jornada.
- **Problema**: observação com gravidade, causa provável, decisão e, se corrigido, teste.
- **Pendência**: problema não bloqueante, do backend ou da loja, com decisão proposta.
- **Evidência**: resultado registrado de um passo, verificação ou correção.

## Success Criteria _(mandatory)_

### Measurable Outcomes

- **SC-001**: O proprietário conclui 100% dos passos das duas jornadas, sem intervenção direta nos dados.
- **SC-002**: 100% dos valores comparados coincidem exatamente com os do backend, e a diferença nos
  indicadores corresponde aos pedidos da jornada.
- **SC-003**: Nos quatro papéis, há zero ações indevidas e zero consultas a áreas sem permissão.
- **SC-004**: Em todas as trocas de loja, há zero dados da loja anterior exibidos.
- **SC-005**: 100% dos problemas estão registrados e classificados, e nenhum bloqueante do painel
  fica sem correção e teste.
- **SC-006**: Todas as verificações da CI passam depois da última correção.
- **SC-007**: O lojista aprova a etapa pelas evidências registradas.

## Assumptions

- O agente executa o roteiro num navegador automatizado e o lojista aprova pelas evidências, como
  nas etapas 11 a 23. Os scripts do roteiro ficam fora do repositório, como na etapa 15.
- O backend é o da `main` do repositório irmão, sem alterações nesta etapa.
- A segunda loja e as contas dos papéis são preparação de ambiente, não dado de negócio.
- Não há pagamento na Parte 2: todo pedido não cancelado termina com pagamento pendente.
- Construir a loja pública está fora do escopo deste repositório.
