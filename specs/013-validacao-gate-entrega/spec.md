# Feature Specification: Validação do gate de entrega

**Feature Branch**: `main` (sem branch dedicada; nenhuma branch foi solicitada)

**Created**: 2026-12-23

**Status**: Draft

**Input**: User description: "Etapa 15 do plano do Admin (docs/frontend_admin_plano.md, linha
'15. Validação'): testes automatizados e sessão com lojista usando o backend local, nas duas
jornadas do gate de entrega. Registrar problemas e corrigir somente os que bloquearem o fluxo.
Aceite do plano: jornadas completas e critérios de entrega aprovados."

**Referências**: [plano do Admin](../../docs/frontend_admin_plano.md) (Etapa 15; "Gate de
entrega" — jornadas de Venda e de Fabricação, repetidas com perfil sem escrita, perfil sem
permissão de custo e duas lojas, registrando dificuldades e decidindo as correções antes da Parte
2; "Preparação local" e "Como repetir" — base dedicada, bootstrap só em base vazia, credenciais
fora do repositório; "Regras importantes"; "Pontos a resolver" 7 e 8), [constituição](../../.specify/memory/constitution.md)
(v1.3.0; Princípio VI — "testes com mocks não substituem integração real quando a integração é
parte do aceite"; Princípio VII — menor alteração coerente com o aceite; gates da CI),
[ADR-003](../../docs/decisions/ADR-003-autorizacao-equipe-auditoria.md) (papéis e permissões:
`auditor` só lê; `catalog_manager` não tem permissões de custo nem de produção),
[ADR-014](../../docs/decisions/ADR-014-sessao-renovavel-refresh-cookie.md) (sessão renovável),
[ADR-018](../../docs/decisions/ADR-018-valorizacao-estoque.md) a
[ADR-023](../../docs/decisions/ADR-023-producao.md) (escopo industrial), evidências das etapas 1 a
14 no plano e specs anteriores em `specs/001-*` a `specs/012-*` (roteiros `quickstart.md` de cada
etapa).

## Clarifications

### Session 2026-12-23

- Q: Quem executa as jornadas na interface? → A: O agente, de forma automatizada no navegador (Playwright com Chrome) contra o backend local, conferindo cada valor com a API; o lojista aprova a etapa pelas evidências registradas (como nas etapas 11 a 14).
- Q: Qual base de dados local usar? → A: Uma base dedicada nova, criada do zero: migrations e `bootstrap-owner` do lojista proprietário; as contas dos perfis restritos entram por convite (fluxo real, token no MailCatcher). A base `fdc_admin_stage3` não é usada.
- Q: A etapa deve acrescentar testes automatizados das jornadas versionados no repositório? → A: Não. A parte automatizada é a suíte Vitest existente e os gates da CI, mais os testes de cada correção de bloqueante; o roteiro de navegador fica fora do repositório.
- Q: Qual conta usar como perfil sem permissão de custo? → A: Uma conta nova com papel `catalog_manager` na loja das jornadas, convidada pela API de equipe.
- Q: Onde registrar problemas e pendências? → A: Registro completo em `specs/013-validacao-gate-entrega/problemas.md` (passo, perfil, gravidade, causa, decisão, teste); o plano do Admin recebe o resumo em "Evidências da etapa 15" e as pendências abertas em "Pontos a resolver".

## Contexto

As etapas 1 a 14 foram entregues e aceitas uma a uma, cada uma com seus testes e um roteiro manual
próprio. Falta conferir o painel **de ponta a ponta**, como o lojista o usaria: as duas jornadas
do gate de entrega encadeadas, sem dados preparados por fora da interface, e as mesmas jornadas
vistas por perfis com menos permissões e com duas lojas. Esta etapa não acrescenta telas nem
capacidades; ela valida, registra o que foi observado e corrige apenas o que impedir uma jornada
de chegar ao fim.

## User Scenarios & Testing _(mandatory)_

### User Story 1 - Jornada de Venda de ponta a ponta (Priority: P1)

O lojista entra no painel, seleciona sua loja, cria uma categoria, cria um produto nessa
categoria, cria uma variante, define o preço, registra uma entrada de estoque e confere o saldo e o
histórico — tudo pela interface, contra o backend local, sem cadastros feitos por fora.

**Why this priority**: é a primeira jornada do gate de entrega e o objetivo original do painel
(colocar um produto à venda); sem ela o painel não cumpre seu propósito.

**Independent Test**: numa loja sem o produto da jornada, executar os oito passos pela interface e
conferir, a cada passo, que o dado exibido é o mesmo que a API devolve.

**Acceptance Scenarios**:

1. **Given** um lojista com conta na loja e o backend local no ar, **When** ele entra e seleciona a
   loja, **Then** o painel mostra a loja ativa e as áreas que suas permissões permitem.
2. **Given** a loja selecionada, **When** ele cria a categoria, o produto (associado à categoria) e
   a variante com SKU, **Then** cada cadastro aparece na listagem correspondente sem recarregar a
   página e sem mensagens de erro.
3. **Given** a variante criada, **When** ele define o preço em BRL, **Then** o valor exibido é
   exatamente o digitado, com duas casas.
4. **Given** a variante com preço, **When** ele registra uma entrada de estoque, **Then** o saldo
   passa a refletir a quantidade e o histórico mostra o movimento com motivo e data.

---

### User Story 2 - Jornada de Fabricação de ponta a ponta (Priority: P1)

O lojista cadastra um material com unidade e conversão, registra uma entrada desse material com
custo, cadastra um centro de trabalho com taxa, uma função com um colaborador (para apontar a mão de
obra) e a taxa de overhead (para a estimativa ficar completa), monta e aprova a ficha técnica e o roteiro da
variante, confere o custo estimado e fixa o custo padrão, cria, planeja e libera uma ordem, aponta
consumo e mão de obra, entrega peças, encerra a ordem e confere o custo real, a variação e a
entrada de acabado no estoque da variante.

**Why this priority**: é a segunda jornada do gate de entrega e cobre todo o escopo industrial
(etapas 8 a 14); só ela mostra que as etapas se encaixam.

**Independent Test**: a partir da variante da jornada de Venda (ou de outra variante sem ficha),
executar os passos da jornada pela interface e conferir os valores finais (custo real, variação e
saldo da variante) com os que a API devolve.

**Acceptance Scenarios**:

1. **Given** a loja selecionada, **When** o lojista cadastra o material com unidade-base e uma
   conversão e registra uma entrada com custo unitário, **Then** o saldo e o valor do material
   aparecem como digitados, sem arredondamento.
2. **Given** o material com saldo, **When** ele cadastra um centro de trabalho com taxa vigente e
   monta e aprova a ficha e o roteiro da variante, **Then** a versão aprovada fica destacada como
   vigente e deixa de ser editável.
3. **Given** a ficha aprovada, **When** ele consulta o custo estimado e fixa o custo padrão,
   **Then** a composição aparece completa (sem pendências) e o padrão fica registrado no histórico.
4. **Given** o custo padrão, **When** ele cria, planeja e libera uma ordem, aponta consumo e mão de
   obra, entrega peças e encerra, **Then** cada transição é aceita na ordem certa e a ordem termina
   encerrada.
5. **Given** a ordem encerrada, **When** ele abre o custo real e a variação, **Then** o custo
   aparece congelado, com componentes e variação por componente, e o estoque da variante mostra a
   entrada de acabado com a quantidade entregue.

---

### User Story 3 - Permissões e troca de loja nas jornadas (Priority: P2)

As jornadas são repetidas por três ângulos: um perfil sem escrita vê os dados mas não tem ações de
cadastro, movimento nem produção; um perfil sem permissão de custo percorre o que lhe cabe sem ver
nem solicitar custo, valor de estoque ou margem; e um usuário com duas lojas troca de loja no meio
do fluxo sem que dados da loja anterior apareçam na nova.

**Why this priority**: o gate de entrega exige essas repetições, e elas protegem as regras de
isolamento e de permissão, que são estruturais; vêm depois porque dependem das jornadas completas.

**Independent Test**: com as contas de cada perfil, abrir as telas percorridas nas jornadas 1 e 2
e conferir ações, valores exibidos e requisições feitas; com a conta de duas lojas, trocar de loja
em telas com dados carregados e com consulta em andamento.

**Acceptance Scenarios**:

1. **Given** um perfil sem escrita na loja das jornadas, **When** ele abre as telas das jornadas,
   **Then** vê os dados permitidos e nenhuma ação de criar, editar, movimentar, aprovar, liberar,
   apontar, entregar ou encerrar.
2. **Given** um perfil sem permissão de custo, **When** ele abre as telas que mostram custo para
   o lojista, **Then** não vê custo, valor de estoque nem margem e nenhuma requisição de custo é
   feita.
3. **Given** um usuário com duas lojas e uma tela da loja A carregada (ou carregando), **When** ele
   troca para a loja B, **Then** nenhum dado da loja A aparece e a tela mostra apenas o que a loja B
   e o papel dele na loja B permitem.

---

### User Story 4 - Gates automatizados, registro de problemas e aceite (Priority: P2)

Antes e depois da sessão, a suíte automatizada e os gates da CI passam. Tudo o que for observado
nas jornadas fica registrado como problema, classificado como bloqueante (impede concluir uma
jornada ou viola uma regra de segurança, isolamento ou integridade) ou não bloqueante. Só os
bloqueantes são corrigidos nesta etapa, cada um com um teste que falhava antes da correção; os
demais ficam registrados como pendências para decisão antes da Parte 2. O lojista aprova o
resultado.

**Why this priority**: é o que transforma a sessão em aceite verificável e alimenta a decisão sobre
a Parte 2; depende das jornadas terem sido executadas.

**Independent Test**: conferir que o registro de problemas existe, que cada bloqueante tem teste e
correção e que os gates foram executados com resultado registrado depois da última correção.

**Acceptance Scenarios**:

1. **Given** a sessão concluída, **When** o registro é revisado, **Then** cada problema tem
   descrição, passo da jornada, perfil, gravidade (bloqueante ou não), decisão e, se corrigido, o
   teste que o cobre.
2. **Given** um problema bloqueante, **When** ele é corrigido, **Then** existe um teste que falhava
   antes da correção e passa depois, e a jornada afetada é repetida até o fim.
3. **Given** todas as correções feitas, **When** os gates da CI são executados, **Then** todos
   passam e os resultados ficam registrados nas evidências da etapa.

---

### Edge Cases

- A jornada para no meio por falha do backend (indisponível, erro inesperado): registrar como
  bloqueio externo, distinguindo de defeito do painel, e retomar do último passo concluído.
- Um problema observado está no backend, não no painel: registrar como pendência do backend, sem
  contornar no painel o que o contrato não oferece (Princípio II).
- A correção de um bloqueante exigiria tela ou capacidade nova de etapa futura: registrar e
  decidir como pendência, sem antecipar escopo (Princípio VII).
- Um problema não impede a jornada, mas viola regra de segurança, isolamento de loja, permissão ou
  integridade de valores: tratado como bloqueante.
- O acesso ao estoque ou ao custo exige identificar a variante e a lista da loja só traz o id
  (Ponto a resolver 8): o caminho da jornada usa a página do produto/variante; a lacuna não é
  problema novo.
- A renovação da sessão acontece durante uma jornada longa: a jornada continua sem novo login. Não
  é provocada nesta etapa (coberta pela etapa 3.1 e pelos testes de sessão); se a jornada
  ultrapassar a validade do token, a renovação observada é registrada.
- A sessão expira ou é revogada no meio da jornada: o painel volta ao login sem perder a
  integridade dos dados já gravados. Não é provocada nesta etapa; se ocorrer, é registrada como
  problema.
- Uma mutação de resultado ambíguo (rede cai após enviar): nova tentativa reutiliza a mesma chave
  de idempotência e não duplica o movimento. Não é provocada nesta etapa (coberta pelas etapas 7,
  9 e 13); a validação confere que cada mutação leva `Idempotency-Key` e que nenhuma é repetida
  automaticamente.

## Requirements _(mandatory)_

### Functional Requirements

- **FR-001**: A validação MUST executar a jornada de Venda completa (entrar → selecionar loja →
  criar categoria → criar produto → criar variante → definir preço → registrar estoque → conferir
  saldo e histórico) pela interface, contra o backend local.
- **FR-002**: A validação MUST executar a jornada de Fabricação completa (material com unidade e
  conversão → entrada de material com custo → centro de trabalho com taxa → função e colaborador
  (exigidos pelo apontamento de mão de obra) → taxa de overhead vigente (exigida para fixar o custo
  padrão) → ficha técnica e
  roteiro aprovados → custo estimado e custo padrão fixado → ordem criada, planejada e liberada →
  apontamento de consumo e de mão de obra → entrega de peças → encerramento → custo real, variação
  e entrada no estoque da variante) pela interface, contra o backend local.
- **FR-003**: Os dados de negócio das jornadas MUST ser criados pela interface do painel; chamadas
  diretas à API ou ao banco são permitidas apenas para preparar o ambiente (contas, lojas,
  memberships, papéis) e para conferir valores ou recusas.
- **FR-004**: A cada passo, os valores exibidos MUST ser conferidos com os que a API devolve
  (decimais exatos, sem arredondamento; custo ausente nunca exibido como zero).
- **FR-005**: As jornadas MUST ser repetidas com um perfil sem escrita, verificando a ausência de
  ações de escrita e a recusa conforme a API.
- **FR-006**: As jornadas MUST ser repetidas com um perfil sem permissão de custo, verificando que
  custo, valor de estoque e margem não são exibidos nem solicitados.
- **FR-007**: A validação MUST incluir um usuário com duas lojas, trocando de loja com dados
  carregados e com consulta em andamento, sem exibir dados da loja anterior.
- **FR-008**: O ambiente de validação MUST seguir "Preparação local" do plano: base dedicada,
  bootstrap só em base vazia, credenciais fora do repositório e fora dos logs. A base é nova e
  dedicada, criada do zero com migrations e `bootstrap-owner` do lojista proprietário; os perfis
  restritos entram por convite (fluxo real). A base `fdc_admin_stage3` não é usada.
- **FR-009**: Todo problema observado MUST ser registrado com descrição, passo, perfil, evidência,
  gravidade (bloqueante ou não bloqueante), causa provável (painel, backend ou ambiente) e decisão.
- **FR-010**: É bloqueante o problema que impede concluir uma jornada ou que viola regra de
  segurança, isolamento de loja, permissão ou integridade de valores; os demais são não
  bloqueantes.
- **FR-011**: Somente problemas bloqueantes do painel MUST ser corrigidos nesta etapa, cada um com
  um teste que falhe antes da correção (Princípio VI); a jornada afetada MUST ser repetida após a
  correção.
- **FR-012**: Problemas não bloqueantes e problemas do backend MUST ficar registrados como
  pendências, com a decisão proposta, para o lojista decidir antes da Parte 2.
- **FR-013**: A suíte automatizada e todos os gates da CI MUST passar antes da sessão e depois da
  última correção, com os resultados registrados. A parte automatizada da etapa é a suíte Vitest
  existente, os gates da CI e os testes das correções de bloqueantes; não são acrescentados testes
  de jornada versionados, e o roteiro de navegador fica fora do repositório.
- **FR-014**: O resultado (roteiro executado, problemas, correções, pendências e gates) MUST ser
  registrado em "Evidências da etapa 15" no plano do Admin, e a etapa só é marcada concluída após o
  aceite do lojista.
- **FR-015**: Nenhum token, senha, cabeçalho de autorização ou dado pessoal MUST aparecer nos
  registros, evidências, capturas versionadas ou logs da validação.
- **FR-016**: As jornadas MUST ser executadas pelo agente, de forma automatizada num navegador real
  contra o backend local, conferindo cada valor com a API; o lojista aprova a etapa pelas
  evidências registradas.
- **FR-017**: O perfil sem permissão de custo MUST ser uma conta nova com papel `catalog_manager`
  na loja das jornadas, convidada pelo fluxo real de convite; o perfil sem escrita, uma conta nova
  com papel `auditor` convidada da mesma forma.
- **FR-018**: O registro completo de problemas MUST ficar em
  `specs/013-validacao-gate-entrega/problemas.md`; o plano do Admin MUST receber o resumo em
  "Evidências da etapa 15" e as pendências abertas em "Pontos a resolver".

### Key Entities

- **Jornada**: sequência de passos do gate de entrega (Venda ou Fabricação), executada com um
  perfil numa loja; cada passo tem resultado esperado e resultado observado.
- **Perfil de validação**: conta e papel usados numa repetição (lojista proprietário, sem escrita,
  sem permissão de custo, usuário com duas lojas).
- **Problema**: observação registrada durante a validação, com gravidade, causa provável, decisão
  e, quando corrigido, o teste que o cobre.
- **Pendência para a Parte 2**: problema não bloqueante ou do backend, com a decisão proposta.
- **Evidência**: resultado registrado de um passo, de um gate ou de uma correção.

## Success Criteria _(mandatory)_

### Measurable Outcomes

- **SC-001**: As duas jornadas do gate de entrega são concluídas do primeiro ao último passo com o
  lojista proprietário, sem nenhum dado de negócio criado fora da interface.
- **SC-002**: 100% dos valores conferidos nas jornadas (preço, saldo, custo de material, custo
  estimado, custo padrão, custo real, variação) coincidem exatamente com os da API.
- **SC-003**: As três repetições (sem escrita, sem custo, duas lojas) são concluídas com zero ações
  de escrita indevidas, zero valores de custo exibidos ou solicitados sem permissão e zero dados de
  outra loja exibidos.
- **SC-004**: 100% dos problemas observados estão registrados e classificados; 100% dos bloqueantes
  do painel estão corrigidos, cada um com teste, e nenhum bloqueante fica aberto sem decisão.
- **SC-005**: Todos os gates da CI passam depois da última correção.
- **SC-006**: O lojista aprova a etapa com base nas evidências registradas.

## Assumptions

- O backend local é o da `main` do repositório irmão `../fdc_backend`, sem alterações nesta etapa;
  problemas do backend são registrados, não corrigidos aqui.
- As contas e memberships dos perfis restritos são preparadas pela API de equipe (convite e papel);
  isso é preparação de ambiente, não dado de negócio.
- O perfil sem escrita é o `auditor`; o perfil sem permissão de custo é um papel sem
  `inventory.costs.read` nem `costing.read` (`catalog_manager`), conforme o ADR-003.
- Os scripts de apoio da etapa 14 (scratchpad, fora do repositório) podem ser reaproveitados como
  ponto de partida, sem versionar credenciais; as contas e a base dela não são usadas.
- Esta etapa não cria telas, rotas nem capacidades novas; as únicas mudanças de código são as
  correções de bloqueantes.
- Recuperação de senha por e-mail fora do ambiente local continua fora de escopo (Ponto a resolver
  7).
