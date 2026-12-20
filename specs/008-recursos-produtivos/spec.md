# Feature Specification: Recursos produtivos — funções, colaboradores, centros de trabalho, máquinas e taxas com vigência

**Feature Branch**: `feat/recursos-produtivos`

**Created**: 2026-12-19

**Status**: Draft

**Input**: User description: "Etapa 10 do plano do Admin (docs/frontend_admin_plano.md, linha
'10. Recursos produtivos'): funções, colaboradores, centros de trabalho e máquinas, com ativação e
inativação; histórico de taxas, inclusão de taxa com vigência e cancelamento de taxa futura. Aceite
do plano: dados de colaboradores só aparecem com `resources.employees.read`; taxas sobrepostas e
recursos estrangeiros são tratados conforme a API."

**Referências**: [plano do Admin](../../docs/frontend_admin_plano.md) (Etapa 10, "Regras
importantes", "Gate de entrega" jornada 2),
[contrato de recursos produtivos](../../docs/openapi-admin-resources.yaml) v1.0.0
(`GET`/`POST /admin/resources/work-centers`, `GET`/`PUT .../work-centers/{id}`,
`PUT .../work-centers/{id}/status`, `GET`/`POST .../work-centers/{id}/labor-rates`,
`GET .../labor-rates/effective`, `POST .../labor-rates/{rate_id}/cancel`; as mesmas operações para
`machines` com `.../rates`; `job-functions` e `employees` sem taxas; esquemas `WorkCenter`,
`Machine`, `JobFunction`, `Employee`, `LaborRate`, `MachineRate`, `CivilDate`),
[ADR-019](../../docs/decisions/ADR-019-recursos-produtivos.md) (conceitos, taxas com vigência,
imutabilidade, cancelamento, permissões e papéis),
[ADR-003](../../docs/decisions/ADR-003-autorizacao-equipe-auditoria.md) (papéis e
`inventory.costs.read`),
[ADR-013](../../docs/decisions/ADR-013-estado-frontend-redux.md),
[ADR-024](../../docs/decisions/ADR-024-estilos-frontend-tailwind.md),
[constituição](../../.specify/memory/constitution.md) (v1.3.0, Princípios I a VIII),
[spec de matérias-primas](../006-materias-primas/spec.md) (área com listas paginadas, filtro de
estado, página de detalhe, mudança de estado com confirmação, índice de opções, troca de loja) e
[spec de estoque de materiais](../007-estoque-materiais/spec.md) (chave de idempotência por
intenção, decimais de até seis casas, resultado incerto).

## Clarifications

### Session 2026-12-19

- Q: Como organizar na navegação os quatro cadastros (centros de trabalho, máquinas, funções e
  colaboradores)? → A: Área única "Recursos" na navegação, com links internos para
  `/recursos/centros`, `/recursos/maquinas`, `/recursos/funcoes` e `/recursos/colaboradores`, cada
  um mostrado só com a permissão de leitura correspondente.
- Q: Funções e colaboradores devem ter página de detalhe própria? → A: Não; são criados, editados,
  inativados e reativados por diálogos a partir da lista. Só centros e máquinas têm página própria
  (`/recursos/centros/[id]`, `/recursos/maquinas/[id]`), por causa das taxas.
- Q: O formulário de taxa de máquina mostra uma prévia do total antes de enviar? → A: Sim, "Total
  previsto: R$ X por hora", soma decimal exata dos três componentes enquanto o membro digita; após
  salvar, vale o total devolvido pelo servidor.
- Q: Como o formulário de taxa lida com a vigência em UTC? → A: O painel calcula "hoje" em UTC
  (situação das taxas, data mínima e consulta da taxa vigente) e mostra no formulário a nota "As
  datas de vigência seguem o calendário UTC.".
- Q: Em que branch a etapa é desenvolvida? → A: `feat/recursos-produtivos`, criada a partir da
  `origin/main` atual (`bf4b0ba`); sem commit nem push sem pedido do usuário.

## User Scenarios & Testing _(mandatory)_

### User Story 1 - Manter os centros de trabalho (Priority: P1)

O gestor de produção cadastra os setores da fábrica onde as operações acontecem (por exemplo
"Corte", "Costura", "Acabamento"), com nome, código e descrição opcional; edita esses dados e
inativa o centro que deixou de ser usado, ou o reativa.

**Why this priority**: o centro de trabalho é a base das máquinas, da taxa de mão de obra e do
roteiro da ficha técnica (etapa 11); é um passo da jornada de fabricação do gate de entrega
("cadastrar centro de trabalho com taxa").

**Independent Test**: com uma loja sem centros, criar "Costura" com código "COST", conferir que
aparece na lista com código e estado "Ativo", tentar criar outro com código "cost" (recusa por
código repetido), editar a descrição, inativar e reativar.

**Acceptance Scenarios**:

1. **Given** um membro com `resources.read`, **When** abre os centros de trabalho, **Then** vê a
   lista paginada (25 por página) com nome, código e estado de cada centro, com filtro por estado
   (Todos, Ativos, Inativos) e página e filtro no endereço, ou "Nenhum centro de trabalho
   cadastrado." quando não houver nenhum.
2. **Given** um membro com `resources.manage`, **When** cria "Costura" com código "COST", **Then**
   o servidor recebe nome e código sem espaços nas pontas e a descrição (ou nulo, se vazia); após a
   confirmação, o painel leva à página do centro.
3. **Given** já existe um centro com código "COST", **When** o membro cria ou edita outro com
   código "cost", **Then** o formulário informa, junto ao campo do código, que já existe um centro
   com esse código e mantém os dados.
4. **Given** nome vazio ou acima de 100 caracteres, código vazio, acima de 30 caracteres ou com
   caracteres de controle, ou descrição acima de 500 caracteres, **When** o membro tenta salvar,
   **Then** o envio é bloqueado com mensagem junto ao campo.
5. **Given** a página de um centro, **When** o membro edita nome, código ou descrição, **Then** o
   servidor recebe os três campos (substituição completa) e a página mostra os dados devolvidos.
6. **Given** um centro ativo e um membro com `resources.manage`, **When** escolhe "Inativar",
   **Then** o painel pede confirmação explicando que o centro continua consultável com seu
   histórico de taxas, que suas máquinas não são alteradas e que ele não poderá receber máquinas
   novas nem taxas novas; após a confirmação, o estado passa a "Inativo". "Reativar" faz o inverso.
7. **Given** um membro sem `resources.manage`, **When** abre a lista ou a página do centro,
   **Then** não vê as ações de criar, editar, inativar nem reativar.

---

### User Story 2 - Registrar e cancelar a taxa de mão de obra do centro (Priority: P1)

Na página do centro de trabalho, quem pode ver custos consulta a taxa de mão de obra vigente hoje
e o histórico completo de taxas (em BRL por hora, com a data de início, o fim derivado e as
canceladas), inclui uma taxa nova a partir de uma data e cancela uma taxa que ainda não começou a
valer.

**Why this priority**: a taxa de mão de obra por centro é a que o custo estimado (etapa 12) e os
apontamentos (etapa 13) usam; faz parte do aceite da etapa ("taxas sobrepostas tratadas conforme
a API").

**Independent Test**: num centro sem taxas, conferir "Sem taxa vigente"; incluir R$ 25,50 por hora
desde uma data passada; incluir R$ 27,00 a partir de uma data futura; conferir o histórico com a
primeira taxa terminando na véspera da segunda; cancelar a futura e conferir que ela continua no
histórico como cancelada e que a primeira volta a valer sem fim.

**Acceptance Scenarios**:

1. **Given** um membro com `resources.read` e `inventory.costs.read`, **When** abre a página do
   centro, **Then** vê a taxa vigente na data de hoje (valor por hora e data de início) ou "Sem
   taxa vigente" quando o servidor não devolve taxa (nunca R$ 0,00 implícito).
2. **Given** o mesmo membro, **When** a página carrega, **Then** vê o histórico paginado (25 por
   página, do início mais antigo ao mais recente) com valor por hora, início, fim derivado ("até
   DD/MM/AAAA" ou "sem fim"), situação ("Vigente", "Futura", "Encerrada" ou "Cancelada") e, nas
   canceladas, a data do cancelamento.
3. **Given** um membro com `resources.manage` e `inventory.costs.read` e um centro ativo, **When**
   inclui uma taxa com valor "25,50" e início "01/12/2026", **Then** o servidor recebe o valor como
   texto decimal exato ("25.50") e a data civil ("2026-12-01") com uma chave de idempotência; após
   a confirmação, a taxa vigente e o histórico são recarregados e um aviso de sucesso é anunciado.
4. **Given** valor vazio, negativo, com letras, com mais de seis casas decimais, acima de
   999.999.999,999999 ou ambíguo, ou data vazia, inválida ou fora de 01/01/2000 a 31/12/9999,
   **When** o membro tenta salvar, **Then** o envio é bloqueado com mensagem junto ao campo; zero
   ("0" ou "0,00") é aceito como taxa explícita.
5. **Given** o centro já tem taxa não cancelada, **When** o membro escolhe um início igual ou
   anterior ao da última taxa, ou anterior a hoje, **Then** o servidor recusa e o painel informa o
   motivo próprio ("a nova taxa precisa começar depois do início da última taxa" ou "a nova taxa
   não pode começar antes de hoje"), mantendo os dados; o formulário também avisa antes do envio
   qual é a data mínima permitida, sem substituir a decisão do servidor.
6. **Given** o resultado da inclusão é incerto (rede, indisponibilidade, resposta inesperada),
   **When** o membro tenta de novo sem alterar os dados, **Then** o painel reenvia com a mesma
   chave e os mesmos dados; se alterar os dados, uma chave nova é gerada; o envio nunca é repetido
   sozinho.
7. **Given** o servidor responde que a chave já foi usada com outros dados, **When** a resposta
   chega, **Then** o painel informa o conflito, gera uma chave nova para a próxima tentativa e
   recarrega o histórico.
8. **Given** uma taxa futura (início depois de hoje) não cancelada e um membro com
   `resources.manage` e `inventory.costs.read`, **When** escolhe "Cancelar taxa" e confirma,
   **Then** a taxa passa a "Cancelada" no histórico, a taxa vigente e os fins derivados são
   recarregados e um aviso de sucesso é anunciado.
9. **Given** uma taxa vigente, encerrada ou cancelada, **When** o histórico é exibido, **Then** ela
   não tem ação de cancelar; se o servidor recusar o cancelamento porque a taxa já começou a valer
   (data virou no meio do caminho), o painel informa o motivo e recarrega o histórico.
10. **Given** um centro inativo, **When** a página é exibida, **Then** o histórico e a taxa vigente
    continuam visíveis, a inclusão de taxa não é oferecida e o painel explica que centros inativos
    não recebem taxas novas; se o servidor recusar por recurso inativo, a mensagem é a mesma.
11. **Given** um membro sem `inventory.costs.read`, **When** abre a página do centro, **Then** não
    vê nenhum valor de taxa nem a seção de taxas, e nenhuma consulta de taxas é feita.

---

### User Story 3 - Manter as máquinas e suas taxas (Priority: P2)

O gestor de produção cadastra as máquinas de cada centro de trabalho (nome, código e centro), muda
a máquina de centro, inativa e reativa; e registra a taxa de máquina por vigência, composta por
depreciação, energia e manutenção por hora, cujo total é calculado pelo servidor.

**Why this priority**: máquinas e suas taxas alimentam o roteiro (etapa 11) e o custo estimado
(etapa 12); dependem dos centros.

**Independent Test**: criar a máquina "Reta 1" com código "RT1" no centro "Costura"; conferir na
lista o código do centro; incluir uma taxa com depreciação "1,20", energia "0,35" e manutenção
"0,45" e conferir o total "R$ 2,00 por hora" devolvido pelo servidor; mudar a máquina para outro
centro ativo; tentar escolher um centro inativo (não oferecido).

**Acceptance Scenarios**:

1. **Given** um membro com `resources.read`, **When** abre as máquinas, **Then** vê a lista
   paginada (25 por página) com nome, código, código do centro de trabalho e estado, filtrável por
   estado e por centro de trabalho, com página e filtros no endereço, ou "Nenhuma máquina
   cadastrada." quando não houver nenhuma.
2. **Given** um membro com `resources.manage` e ao menos um centro de trabalho ativo, **When** cria
   "Reta 1" com código "RT1" no centro "Costura", **Then** o servidor recebe nome, código e o
   identificador do centro; após a confirmação, o painel leva à página da máquina.
3. **Given** o formulário de máquina, **When** o membro escolhe o centro de trabalho, **Then** só
   centros ativos da loja são oferecidos; na edição, se o centro atual estiver inativo, ele aparece
   como opção atual marcada "(inativo)" e pode ser mantido, mas não escolhido de novo depois de
   trocado.
4. **Given** a loja não tem centros de trabalho ativos, **When** o membro tenta criar uma máquina,
   **Then** o painel informa que é preciso ter um centro de trabalho ativo e oferece o caminho para
   os centros.
5. **Given** código repetido (sem distinção de caixa), centro inativo ou centro inexistente,
   **When** o servidor recusa, **Then** o painel informa o motivo junto ao campo correspondente,
   mantém os dados e, para centro inativo ou inexistente, recarrega as opções de centro.
6. **Given** a página de uma máquina e um membro com `resources.manage`, **When** inativa ou
   reativa com confirmação, **Then** o estado passa ao devolvido pelo servidor; a confirmação de
   inativação explica que a máquina continua consultável com o histórico de taxas e não recebe
   taxas novas.
7. **Given** um membro com `resources.read` e `inventory.costs.read`, **When** abre a página da
   máquina, **Then** vê a taxa vigente hoje (total por hora e os três componentes) ou "Sem taxa
   vigente", e o histórico paginado com os três componentes, o total devolvido pelo servidor,
   início, fim derivado, situação e data de cancelamento.
8. **Given** um membro com `resources.manage` e `inventory.costs.read` e uma máquina ativa, **When**
   inclui uma taxa com os três componentes e a data de início, **Then** o servidor recebe os três
   valores como texto decimal exato e a data, com chave de idempotência, e nunca recebe o total; o
   formulário mostra "Total previsto: R$ X por hora", soma exata dos três valores válidos (sem
   prévia enquanto algum for inválido ou vazio), e após a confirmação o total exibido é o
   devolvido pelo servidor.
9. **Given** as mesmas regras de validação, vigência, idempotência, resultado incerto, recurso
   inativo e cancelamento de taxa futura da história 2, **When** se aplicam à taxa de máquina,
   **Then** o comportamento é o mesmo, com cada componente validado no seu campo.
10. **Given** um membro sem `inventory.costs.read`, **When** abre a página da máquina, **Then** não
    vê valores de taxa nem a seção de taxas, e nenhuma consulta de taxas é feita.

---

### User Story 4 - Manter as funções (Priority: P2)

O gestor de produção cadastra as funções produtivas (por exemplo "Costureira", "Cortador"),
renomeia, inativa e reativa. Toda pessoa da produção tem uma função.

**Why this priority**: é pré-requisito do cadastro de colaboradores.

**Independent Test**: criar "Costureira", tentar criar "costureira" (recusa por nome repetido),
renomear para "Costureira reta", inativar e reativar.

**Acceptance Scenarios**:

1. **Given** um membro com `resources.read`, **When** abre as funções, **Then** vê a lista paginada
   (25 por página) com nome e estado, filtrável por estado, com página e filtro no endereço, ou
   "Nenhuma função cadastrada." quando não houver nenhuma.
2. **Given** um membro com `resources.manage`, **When** cria ou renomeia uma função, **Then** o
   servidor recebe o nome sem espaços nas pontas (1 a 100 caracteres) e a lista mostra o nome
   devolvido; nome repetido sem distinção de caixa é informado junto ao campo, com os dados
   mantidos.
3. **Given** uma função ativa, **When** o membro a inativa com confirmação, **Then** o estado passa
   a "Inativo"; a confirmação explica que os colaboradores com essa função não são alterados e que
   ela não poderá ser escolhida para colaboradores novos ou trocas de função.
4. **Given** um membro sem `resources.manage`, **When** abre as funções, **Then** não vê ações de
   escrita.

---

### User Story 5 - Manter os colaboradores, com proteção dos dados pessoais (Priority: P2)

Quem tem permissão sobre colaboradores cadastra cada pessoa da produção com nome, função e
matrícula interna opcional, edita esses dados, inativa e reativa. Os dados de colaboradores são
pessoais: só aparecem para quem tem `resources.employees.read`, mesmo que o membro tenha as demais
permissões de recursos.

**Why this priority**: os colaboradores serão usados nos apontamentos de mão de obra (etapa 13);
a proteção dos dados é parte do aceite da etapa.

**Independent Test**: com o gestor de produção, criar "Maria Souza" com a função "Costureira" e
matrícula "M-001"; tentar outra com matrícula "m-001" (recusa); com o auditor (que tem
`resources.read` mas não `resources.employees.read`), conferir que a área de colaboradores não
aparece e que o endereço direto não consulta nem mostra nenhum colaborador.

**Acceptance Scenarios**:

1. **Given** um membro com `resources.employees.read`, **When** abre os colaboradores, **Then** vê a
   lista paginada (25 por página) com nome, função, matrícula (ou "—" quando ausente) e estado,
   filtrável por estado, com página e filtro no endereço, ou "Nenhum colaborador cadastrado."
   quando não houver nenhum.
2. **Given** um membro sem `resources.employees.read` (mesmo com `resources.read` ou
   `resources.manage`), **When** usa o painel, **Then** a entrada de colaboradores não aparece e,
   ao abrir o endereço diretamente, vê "Você não tem permissão para acessar esta área." sem
   nenhuma consulta de colaboradores.
3. **Given** um membro com `resources.employees.manage`, **When** cria um colaborador com nome
   (1 a 200 caracteres), função ativa e matrícula opcional (até 30 caracteres), **Then** o servidor
   recebe nome e matrícula sem espaços nas pontas, matrícula vazia como ausente (nula) e o
   identificador da função; após a confirmação, a lista mostra os dados devolvidos.
4. **Given** o formulário de colaborador, **When** o membro escolhe a função, **Then** só funções
   ativas são oferecidas, com a mesma regra da máquina para a função atual inativa na edição; sem
   funções ativas, o painel orienta a criar ou reativar uma função e oferece o caminho, se o membro
   puder ler funções.
5. **Given** matrícula repetida (sem distinção de caixa), função inativa ou função inexistente,
   **When** o servidor recusa, **Then** o painel informa o motivo junto ao campo, mantém os dados e,
   para função inativa ou inexistente, recarrega as opções.
6. **Given** um colaborador e um membro com `resources.employees.manage`, **When** edita, inativa
   ou reativa com confirmação, **Then** o servidor recebe a substituição completa (nome, função e
   matrícula) ou o novo estado e a tela mostra o devolvido.
7. **Given** um membro com `resources.employees.read` sem `resources.read`, **When** cria ou edita
   um colaborador, **Then** o painel não consegue listar funções e informa que é preciso permissão
   para consultar funções; o colaborador existente continua visível com o nome da função devolvido
   pelo servidor.
8. **Given** qualquer falha, aviso ou registro técnico, **When** envolve um colaborador, **Then**
   nome e matrícula não aparecem em logs, mensagens de erro técnicas nem no endereço.

---

### User Story 6 - Área, perfis, sessão e troca de loja (Priority: P2)

O painel ganha uma área de recursos produtivos com entradas para centros de trabalho, máquinas,
funções e colaboradores, cada uma mostrada só a quem tem a permissão de leitura correspondente.
Ao trocar de loja ou encerrar a sessão, recursos, taxas, opções e consultas pendentes da loja
anterior são descartados.

**Why this priority**: isolamento de loja, dados pessoais e permissões são requisitos da
constituição.

**Independent Test**: com o auditor, ver centros, máquinas, funções e taxas sem ações de escrita
e sem colaboradores; com um membro sem nenhuma permissão de recursos, não ver a área; trocar de
loja com uma consulta lenta pendente e confirmar que nada da loja anterior aparece.

**Acceptance Scenarios**:

1. **Given** um membro sem `resources.read` e sem `resources.employees.read`, **When** usa o
   painel, **Then** a área de recursos não aparece na navegação e, ao abrir qualquer endereço dela
   diretamente, vê a mensagem de permissão, sem nenhuma consulta de recursos.
2. **Given** um membro com só uma das duas leituras, **When** abre a área, **Then** vê apenas as
   entradas que pode ler (centros, máquinas e funções com `resources.read`; colaboradores com
   `resources.employees.read`).
3. **Given** um recurso de outra loja, inexistente ou com identificador inválido, **When** o
   membro abre sua página pelo endereço, **Then** vê "Este recurso não está disponível." sem
   revelar dados, e um identificador inválido não gera consulta.
4. **Given** o servidor responde "acesso negado" a uma escrita (permissão revogada), **When** a
   resposta chega, **Then** a mensagem de acesso negado é exibida e os dados do formulário são
   mantidos.
5. **Given** uma consulta pendente da área de recursos, **When** o membro troca de loja, **Then** a
   resposta atrasada é descartada, a nova loja não mostra dados da anterior e a página de detalhe
   de um centro ou máquina volta à lista correspondente.
6. **Given** a sessão expirou, **When** uma consulta ou escrita recebe "não autenticado" e a
   renovação é recusada, **Then** o painel volta ao login; escritas nunca são repetidas sozinhas
   após a renovação.
7. **Given** um formulário com dados não salvos, **When** o membro tenta fechá-lo, sair da página
   ou trocar de loja, **Then** o painel pede confirmação de descarte.

---

### User Story 7 - Contrato, tipos gerados e documentação (Priority: P3)

Os tipos do contrato de recursos produtivos passam a ser gerados e verificados junto com os
demais, e o plano do Admin registra as evidências da etapa 10.

**Why this priority**: higiene exigida pelo Princípio II e pelo gate de entrega; não muda o
comportamento do painel.

**Independent Test**: rodar a geração de tipos e conferir que o arquivo de recursos existe, está
versionado e não muda; ler a seção de evidências da etapa 10 no plano.

**Acceptance Scenarios**:

1. **Given** a geração de tipos, **When** executada, **Then** gera também os tipos do contrato de
   recursos produtivos, e as verificações da CI e das instruções do frontend incluem esse arquivo.
2. **Given** o plano do Admin, **When** a etapa 10 for implementada, **Then** a seção "Evidências
   da etapa 10" registra o que foi entregue e as verificações, sem marcar a etapa como concluída
   antes do aceite do lojista.

---

### Edge Cases

- O contrato não devolve o total de itens: a existência de mais páginas é inferida por uma página
  cheia; uma página seguinte vazia mostra o fim, sem erro. O deslocamento máximo é 10.000.
- O índice de opções (centros ativos no formulário de máquina, funções ativas no de colaborador,
  centros no filtro de máquinas) é carregado em páginas de 100 até a última, com teto de 1.000;
  acima do teto, o painel avisa que nem todas as opções foram carregadas.
- "Hoje" para vigência é a data em UTC, como no servidor. Perto da meia-noite UTC a data local do
  navegador pode divergir; o painel usa a data UTC para a consulta da taxa vigente, para a situação
  das taxas e para a data mínima sugerida, e mostra no formulário a nota "As datas de vigência
  seguem o calendário UTC." (clarify). A recusa do servidor prevalece.
- O fim derivado de cada taxa é calculado no painel a partir do histórico completo (véspera do
  início da próxima taxa não cancelada); como o histórico é paginado, o painel carrega o histórico
  inteiro em páginas de 100 (até o teto de 1.000 taxas) antes de exibir fins e situações, e avisa
  se o teto for atingido.
- Datas civis (`AAAA-MM-DD`) são exibidas como DD/MM/AAAA sem conversão de fuso; instantes
  (`cancelled_at`) são exibidos no fuso da loja (America/Sao_Paulo), como os instantes das etapas anteriores.
- Valores de taxa vêm como texto decimal exato e são exibidos em BRL no formato brasileiro sem
  arredondar nem remover casas significativas (por exemplo "25.5" → "R$ 25,50", "1.234567" →
  "R$ 1,234567"): no mínimo duas casas e até seis.
- A prévia do total da taxa de máquina é a soma exata dos três textos decimais, sem ponto
  flutuante; o total que vale é o do servidor.
- Inativar ou reativar um recurso que já está nesse estado é aceito pelo servidor sem mudança; o
  painel mostra o estado devolvido.
- Cancelar uma taxa já cancelada (por outra aba) é aceito pelo servidor sem mudança; o painel
  recarrega o histórico.
- Duas inclusões simultâneas (outra aba): o servidor serializa; a segunda pode ser recusada por
  início não posterior ao da última, e o painel informa e recarrega.
- Máquina em centro que foi inativado: a página da máquina mostra o código do centro com a
  indicação de centro inativo (a página carrega o índice de centros para isso);
  editar outros dados mantendo o centro é permitido.
- Resposta fora do formato (estado desconhecido, valor não decimal, data inválida, recurso
  diferente do pedido): tratada como falha da consulta, nunca exibida parcialmente.
- Duplo clique ou Enter repetido no salvar envia uma única vez; enquanto salva, o formulário fica
  bloqueado e indica ocupado.
- Criação, edição e mudança de estado sem chave de idempotência no contrato: resultado incerto é
  informado e não repetido sozinho; o membro pode recarregar para conferir.
- Tela de 320 px: listas, páginas de detalhe, históricos de taxa e diálogos cabem sem rolagem
  horizontal.

## Requirements _(mandatory)_

### Functional Requirements

- **FR-001**: O painel MUST oferecer a área de recursos produtivos somente a membros cuja loja
  ativa tenha `resources.read` ou `resources.employees.read`, como um único item "Recursos" na
  navegação com links internos para `/recursos/centros`, `/recursos/maquinas`, `/recursos/funcoes`
  e `/recursos/colaboradores` (o endereço `/recursos` leva à primeira entrada permitida); dentro
  dela, centros de trabalho,
  máquinas e funções MUST exigir `resources.read`, e colaboradores MUST exigir
  `resources.employees.read`. Sem a permissão, a entrada não aparece, o endereço direto mostra a
  mensagem de permissão e nenhuma consulta é feita.
- **FR-002**: O painel MUST listar centros de trabalho, máquinas, funções e colaboradores em
  páginas de 25, com filtro por estado (Todos, Ativos, Inativos) e, nas máquinas, também por centro
  de trabalho; página e filtros MUST constar no endereço; carregamento, lista vazia e falha (com
  nova tentativa) MUST ter estados distintos.
- **FR-003**: Membros com `resources.manage` MUST poder criar e editar centros de trabalho (nome
  1–100, código 1–30 sem caracteres de controle, descrição opcional até 500; textos sem espaços nas
  pontas; descrição vazia enviada como nula) com substituição completa na edição.
- **FR-004**: Membros com `resources.manage` MUST poder criar e editar máquinas (nome 1–100, código
  1–30, centro de trabalho escolhido entre os ativos da loja), inclusive trocando de centro.
- **FR-005**: Membros com `resources.manage` MUST poder criar e renomear funções (nome 1–100).
- **FR-006**: Membros com `resources.employees.manage` MUST poder criar e editar colaboradores
  (nome 1–200, função escolhida entre as ativas, matrícula opcional até 30, vazia enviada como
  nula), com substituição completa na edição.
- **FR-007**: Membros com a permissão de escrita do recurso (`resources.manage` ou
  `resources.employees.manage`) MUST poder inativar e reativar cada recurso, com confirmação que
  explica as consequências (continua consultável, não é referenciado em criações ou trocas novas,
  não recebe taxas novas, dependentes não mudam); a tela MUST refletir o estado devolvido.
- **FR-008**: Cada centro de trabalho e cada máquina MUST ter uma página própria, alcançável pela
  lista e pelo endereço (`/recursos/centros/[id]`, `/recursos/maquinas/[id]`), com dados, estado,
  ações permitidas e a seção de taxas; funções e colaboradores MUST NOT ter página própria e são
  criados, editados, inativados e reativados por diálogos a partir de suas listas. Recurso inexistente, de outra loja ou
  com identificador inválido MUST mostrar "Este recurso não está disponível." sem consulta quando
  o identificador for inválido.
- **FR-009**: Conflitos MUST ser exibidos junto ao campo e com mensagem própria: código repetido
  (centro, máquina), nome repetido (função), matrícula repetida (colaborador) e referência inativa
  (centro da máquina, função do colaborador); referência inexistente (`404` com o recurso ainda
  existente) MUST ser informada como opção indisponível, recarregando as opções. Como o contrato
  não distingue no `404` a referência do próprio recurso, a edição MUST consultar o recurso de novo
  e, se ele não existir, mostrar "Este recurso não está disponível.".
- **FR-010**: Valores de taxa (taxa vigente, histórico e componentes) MUST aparecer e ser
  consultados somente com `resources.read` e `inventory.costs.read`; a inclusão e o cancelamento
  de taxa MUST exigir `resources.manage` e `inventory.costs.read`. Sem a permissão, a seção de
  taxas não aparece e nenhuma consulta de taxas é feita.
- **FR-011**: A seção de taxas MUST mostrar a taxa vigente na data UTC de hoje, conforme o servidor,
  ou "Sem taxa vigente" quando a resposta não trouxer taxa, nunca zero implícito.
- **FR-012**: O histórico de taxas MUST listar todas as taxas do recurso, inclusive canceladas, em
  ordem de início, com valor por hora (e, na máquina, depreciação, energia e manutenção), início,
  fim derivado, situação (Vigente, Futura, Encerrada, Cancelada) e data do cancelamento; o fim e a
  situação MUST ser derivados do histórico completo conforme o ADR-019, e a lista MUST ser
  paginada na tela em 25 itens.
- **FR-013**: A inclusão de taxa MUST aceitar valores no formato brasileiro (vírgula decimal, ponto
  de milhar), não negativos, com até seis casas e até 999.999.999,999999, produzindo o texto
  decimal exato do contrato (`^[0-9]{1,9}(\.[0-9]{1,6})?$`) sem ponto flutuante nem arredondamento;
  zero MUST ser aceito; entradas vazias, negativas, com letras, ambíguas, com mais casas ou acima
  do máximo MUST ser recusadas com motivo próprio junto ao campo.
- **FR-014**: A inclusão de taxa MUST exigir uma data de início civil entre 01/01/2000 e
  31/12/9999, enviada como `AAAA-MM-DD`; o formulário MUST informar a data mínima permitida pelas
  regras de vigência (depois do início da última taxa não cancelada e, havendo taxa, não antes de
  hoje em UTC), sem substituir a decisão do servidor, e MUST mostrar a nota "As datas de vigência
  seguem o calendário UTC.". "Hoje" MUST ser a data UTC em toda a seção de taxas (taxa vigente,
  situação e data mínima).
- **FR-015**: A taxa de máquina MUST ser enviada com depreciação, energia e manutenção, cada uma
  validada como em FR-013; o painel MUST NOT enviar o total, MUST mostrar no formulário "Total
  previsto: R$ X por hora" como soma decimal exata dos três valores quando todos forem válidos, e
  MUST exibir como total da taxa salva o valor devolvido pelo servidor.
- **FR-016**: Cada intenção de inclusão de taxa MUST gerar uma chave de idempotência uma única vez;
  uma nova tentativa com os mesmos dados normalizados MUST reutilizar a chave e os dados; alterar
  os dados MUST gerar chave nova; a inclusão MUST NOT ser repetida automaticamente, nem após
  "não autenticado".
- **FR-017**: As recusas de inclusão de taxa MUST ter mensagens próprias: início não posterior ao
  da última taxa, início antes de hoje, recurso inativo e chave reutilizada com outros dados (que
  gera chave nova para a próxima tentativa); em todas, os dados são mantidos e o histórico é
  recarregado.
- **FR-018**: Membros com `resources.manage` e `inventory.costs.read` MUST poder cancelar, com
  confirmação, uma taxa não cancelada cujo início seja posterior a hoje (UTC); taxas vigentes,
  encerradas ou canceladas MUST NOT ter a ação; a recusa por taxa já vigente MUST ser informada e
  o histórico recarregado; após o cancelamento, taxa vigente e histórico MUST ser recarregados.
- **FR-019**: Recurso inativo MUST continuar exibindo taxa vigente e histórico, sem oferecer a
  inclusão de taxa, e explicar o motivo; o cancelamento de taxa futura de recurso inativo segue a
  decisão do servidor.
- **FR-020**: Os formulários de máquina e de colaborador MUST oferecer somente centros e funções
  ativos; na edição, a referência atual inativa MUST aparecer identificada e poder ser mantida.
  Sem opções ativas, o painel MUST orientar a criar ou reativar e oferecer o caminho quando o
  membro puder ler o recurso referenciado; sem permissão para listar funções, o formulário de
  colaborador MUST informar isso.
- **FR-021**: Dados de colaboradores (nome, matrícula) MUST NOT aparecer em logs, mensagens de erro
  técnicas, endereços ou estado persistido; nenhuma tela fora da área de colaboradores MUST
  exibi-los nesta etapa.
- **FR-022**: Validação, acesso negado, não encontrado, indisponibilidade, rede e resposta
  inesperada (inclusive status não documentado) MUST ter mensagens próprias em português por
  situação, sem exibir o texto do servidor nem dados de outra loja; formulários MUST manter os
  dados.
- **FR-023**: Toda escrita MUST ocorrer uma única vez por confirmação, sem repetição automática;
  durante o envio, o formulário ou a confirmação fica bloqueado e indica ocupado; resultados
  incertos MUST ser informados como tal.
- **FR-024**: Formulários com dados alterados MUST participar da proteção de alterações não salvas
  existente (fechar, navegar, trocar de loja).
- **FR-025**: Ao trocar de loja ou encerrar a sessão, o painel MUST descartar recursos, taxas,
  opções, chaves de idempotência pendentes e respostas pendentes da loja anterior; respostas
  atrasadas MUST NOT alterar a tela; a página de um centro ou máquina MUST voltar à lista
  correspondente após a troca.
- **FR-026**: Respostas "não autenticado" MUST seguir o fluxo de renovação de sessão existente:
  consultas podem ser repetidas uma vez após a renovação; escritas MUST NOT ser repetidas
  automaticamente; recusa da renovação volta ao login.
- **FR-027**: Respostas do servidor fora do formato do contrato MUST ser tratadas como falha da
  consulta, sem exibição parcial.
- **FR-028**: Recursos produtivos MUST permanecer um domínio separado de catálogo, materiais e
  estoque no estado e na interface; a etapa MUST NOT exibir ficha técnica, roteiro, custo de
  produto, overhead nem apontamentos.
- **FR-029**: Listas, páginas de detalhe, históricos de taxa e diálogos MUST funcionar em tela de
  320 px sem rolagem horizontal e ser acessíveis por teclado e leitor de tela (rótulos, estado
  ocupado, erros associados aos campos, avisos de sucesso numa região de status).
- **FR-030**: A geração de tipos MUST incluir o contrato de recursos produtivos, e o arquivo gerado
  MUST ser versionado e verificado na CI e nas instruções do frontend junto com os demais.
- **FR-031**: O plano do Admin MUST registrar as evidências da etapa 10 ao final, sem marcá-la como
  concluída antes do aceite do lojista.

### Key Entities _(include if feature involves data)_

- **Centro de trabalho**: setor da fábrica com nome, código único na loja (sem distinção de caixa),
  descrição opcional e estado; tem um histórico de taxas de mão de obra.
- **Máquina**: equipamento de um centro de trabalho, com nome, código único na loja, centro (com
  seu código exibido) e estado; tem um histórico de taxas de máquina.
- **Função**: papel produtivo com nome único na loja e estado.
- **Colaborador**: pessoa da produção com nome, função (com o nome exibido), matrícula opcional
  única e estado; dado pessoal protegido por permissão própria.
- **Taxa de mão de obra**: valor em BRL por hora de um centro, com data de início, situação (ativa
  ou cancelada) e data de cancelamento; imutável.
- **Taxa de máquina**: depreciação, energia e manutenção em BRL por hora, total calculado pelo
  servidor, data de início, situação e data de cancelamento; imutável.
- **Taxa vigente**: a taxa não cancelada de maior início até a data consultada, ou ausência
  explícita de taxa.

## Success Criteria _(mandatory)_

### Measurable Outcomes

- **SC-001**: Um lojista cadastra um centro de trabalho com taxa de mão de obra, uma máquina com
  taxa, uma função e um colaborador em menos de 5 minutos, na sessão de validação com o backend
  local.
- **SC-002**: Em 100% das inclusões de taxa testadas, os valores chegam ao servidor como texto
  decimal exato igual ao digitado (normalizado), com data civil e chave de idempotência, e nenhuma
  taxa de máquina envia o total.
- **SC-003**: Em 100% dos valores de taxa testados (inteiros, duas casas, seis casas, zero), o valor
  exibido corresponde exatamente ao texto recebido, no formato brasileiro.
- **SC-004**: 100% das recusas (código, nome ou matrícula repetidos, referência inativa ou
  inexistente, início não posterior, início antes de hoje, recurso inativo, chave reutilizada, taxa
  já vigente) e falhas levam a mensagem compreensível e preservam os dados; nenhuma escrita é
  repetida automaticamente.
- **SC-005**: Em nenhum cenário testado um membro sem `resources.employees.read` vê, ou dispara
  consulta de, dados de colaboradores; em nenhum cenário um membro sem `inventory.costs.read` vê
  ou consulta valores de taxa.
- **SC-006**: Em nenhum cenário de troca de loja (inclusive com consulta lenta pendente) um dado de
  recursos da loja anterior aparece na nova loja.
- **SC-007**: Perfis somente leitura não encontram ações de escrita de recursos nem de taxas.
- **SC-008**: O roteiro de validação contra o backend local passa por completo e os gates da CI
  (lint, formatação, testes, geração de tipos sem diferenças e build) passam.

## Assumptions

- **Contrato estável**: o contrato de recursos produtivos v1.0.0 em `docs/` está em dia com o
  backend (etapa 5.1); a etapa só passa a gerar seus tipos, sem alterar o contrato.
- **Papéis**: conforme o ADR-019 e o ADR-003, `owner`, `administrator` e `production_manager` têm
  as quatro permissões de recursos e `inventory.costs.read`; `auditor` tem `resources.read` e
  `inventory.costs.read` (vê centros, máquinas, funções e taxas, sem escrita e sem colaboradores);
  os demais papéis não têm permissões de recursos. O painel decide pelas permissões da sessão, não
  pelo papel.
- **Navegação**: conforme o clarify, área única "Recursos" com quatro entradas; páginas próprias
  só para centros e máquinas.
- **Datas**: a vigência usa datas civis e "hoje" em UTC, como o servidor; a loja não tem fuso
  próprio.
- **Sem uso dos recursos**: roteiro, custo estimado, overhead e apontamentos que usam os recursos
  são das etapas 11 a 13.
- **Validação local**: o roteiro usa o backend local e as contas A e B da etapa 3, como nas etapas
  anteriores; a conta com `production_manager` ou `owner` cobre a escrita.
