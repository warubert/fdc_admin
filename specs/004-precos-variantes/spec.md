# Feature Specification: Preços — consultar e definir o preço em BRL de cada variante

**Feature Branch**: `feat/precos-variantes`

**Created**: 2026-12-18

**Status**: Draft

**Input**: User description: "Etapa 6 do plano do Admin (docs/frontend_admin_plano.md, linha
'6. Preços'): consultar e definir o preço em BRL de cada variante, sem usar ponto flutuante para
transporte ou cálculo. Aceite: o valor em BRL chega à API como string exata, com até duas casas
decimais. Incluir na mesma branch as mudanças locais (commit de aceite da etapa 5) e criar um
.gitignore adequado para o projeto."

**Referências**: [plano do Admin](../../docs/frontend_admin_plano.md) (Etapa 6, "Regras
importantes"), [contrato de catálogo](../../docs/openapi-admin-catalog.yaml)
(`GET`/`PUT /admin/catalog/variants/{variant_id}/price`, esquema `Price`),
[ADR-003](../../docs/decisions/ADR-003-autorizacao-equipe-auditoria.md) (papéis e permissões),
[ADR-004](../../docs/decisions/ADR-004-politicas-catalogo.md) (arquivar variante preserva o
preço), [ADR-005](../../docs/decisions/ADR-005-preco-e-ativacao-do-catalogo.md) (BRL, até duas
casas, não negativo, sem arredondamento, um preço vigente por variante),
[ADR-013](../../docs/decisions/ADR-013-estado-frontend-redux.md),
[ADR-024](../../docs/decisions/ADR-024-estilos-frontend-tailwind.md),
[constituição](../../.specify/memory/constitution.md) (v1.3.0, Princípios I, II, III, V, VI, VII
e VIII), [spec de produtos e variantes](../003-produtos-variantes/spec.md) (página do produto,
seção de variantes, padrões de diálogo, mensagens e troca de loja).

## Clarifications

### Session 2026-12-18

- Q: Onde o lojista define ou altera o preço de uma variante na página do produto? → A: Numa
  coluna "Preço" da tabela de variantes, com a ação "Definir preço"/"Alterar preço" abrindo um
  diálogo próprio só com o valor (separado do formulário de SKU e opções).
- Q: Quais formatos o campo de preço aceita? → A: Formato brasileiro completo: "129,90",
  "129.90", "1.234,56" e prefixo "R$"; ponto seguido de exatamente três dígitos ("1.234") é lido
  como separador de milhar.
- Q: Como tratar o preço zero, aceito pelo servidor? → A: Aceitar com confirmação explícita
  ("A variante ficará com preço R$ 0,00") antes do envio.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Consultar o preço das variantes (Priority: P1)

Na página de um produto, o membro com leitura de catálogo vê, para cada variante listada, o preço
vigente em reais (ex.: "R$ 129,90") ou a indicação de que a variante ainda não tem preço. Isso
permite conferir rapidamente o que já está pronto para venda.

**Why this priority**: sem ver o preço atual, ninguém consegue decidir o que precificar; é a base
da etapa e funciona também para perfis somente leitura.

**Independent Test**: abrir a página de um produto com variantes com e sem preço e conferir que
cada linha mostra o valor exato em BRL ou "Sem preço", sem alterar nada.

**Acceptance Scenarios**:

1. **Given** uma variante com preço "129.90", **When** a página do produto é aberta, **Then** a
   linha da variante mostra "R$ 129,90".
2. **Given** uma variante sem preço definido, **When** a página é aberta, **Then** a linha mostra
   "Sem preço" (nunca "R$ 0,00").
3. **Given** preços como "1234567.5", "0" e "0.05", **When** exibidos, **Then** aparecem como
   "R$ 1.234.567,50", "R$ 0,00" e "R$ 0,05", sem perda de dígitos nem arredondamento.
4. **Given** a consulta de preço ainda em andamento, **When** a linha é exibida, **Then** ela
   indica carregamento sem bloquear o restante da página.
5. **Given** a consulta de preço de uma variante falha (indisponibilidade, rede ou resposta fora
   do formato), **When** a linha é exibida, **Then** ela informa que o preço não pôde ser
   carregado e oferece nova tentativa só daquela consulta, sem afetar as demais linhas.
6. **Given** uma variante arquivada, **When** a página é aberta, **Then** seu preço preservado é
   exibido, sem ação de alteração.

---

### User Story 2 - Definir ou alterar o preço de uma variante (Priority: P1)

O membro com escrita de catálogo escolhe "Definir preço" (sem preço) ou "Alterar preço" (com
preço) numa variante ativa, digita o valor em reais e salva. O valor enviado é exatamente o
digitado, normalizado para o formato do contrato, com até duas casas decimais; o servidor confirma
e a linha passa a mostrar o novo preço.

**Why this priority**: é o objetivo da etapa e o passo "definir preço" da jornada de venda do gate
de entrega.

**Independent Test**: definir o preço de uma variante sem preço, recarregar a página e ver o mesmo
valor; alterar para outro valor e confirmar.

**Acceptance Scenarios**:

1. **Given** uma variante ativa sem preço, **When** o membro digita "129,90" e salva, **Then** o
   servidor recebe o valor "129.90" (texto exato), a linha mostra "R$ 129,90" e um aviso de
   sucesso é anunciado.
2. **Given** o campo preenchido com "129", "129,9", "129.90" ou "0,5", **When** salvo, **Then** o
   valor enviado é respectivamente "129", "129.9", "129.90" e "0.5" — o mesmo número, sem
   arredondamento nem conversão por ponto flutuante.
3. **Given** um valor com mais de duas casas ("10,999"), negativo ("-5"), vazio, com letras, com
   mais de um separador decimal ou acima do limite de dígitos, **When** o membro tenta salvar,
   **Then** o envio é bloqueado com mensagem junto ao campo e nada é enviado.
4. **Given** uma variante com preço "129.90", **When** o diálogo de alteração abre, **Then** o
   campo já vem com "129,90" e salvar sem mudar nada não é oferecido como alteração.
5. **Given** o servidor recusa o valor (validação), **When** a resposta chega, **Then** a mensagem
   aparece junto ao campo e o valor digitado é mantido.
6. **Given** a variante deixou de existir ou não é acessível (não encontrada), **When** o membro
   salva, **Then** o diálogo fecha, a página informa que a variante não está mais disponível e a
   lista de variantes é recarregada.
7. **Given** a gravação falha por indisponibilidade, rede ou resposta inesperada, **When** a
   resposta chega, **Then** o diálogo informa que o resultado é incerto ou que o serviço está
   indisponível, mantém o valor digitado e só reenvia quando o membro pedir.
8. **Given** o membro digitou "0" ou "0,00", **When** salva, **Then** o painel pede confirmação
   de que a variante ficará com preço R$ 0,00; só ao confirmar o valor "0" ou "0.00" é enviado, e
   cancelar volta ao campo com o valor mantido, sem envio.
9. **Given** o diálogo com valor alterado e não salvo, **When** o membro tenta fechá-lo, sair da
   página ou trocar de loja, **Then** o painel pede confirmação de descarte, como nos demais
   formulários.

---

### User Story 3 - Perfil somente leitura, sessão e troca de loja (Priority: P2)

Quem só tem leitura de catálogo vê os preços, mas nenhuma ação de defini-los. Ao trocar de loja ou
encerrar a sessão, preços e consultas pendentes da loja anterior são descartados.

**Why this priority**: isolamento de loja e permissões são requisitos de segurança da
constituição; a etapa não está pronta sem eles.

**Independent Test**: entrar com a conta somente leitura e não encontrar "Definir preço" nem
"Alterar preço"; trocar de loja com uma consulta de preço atrasada e confirmar que nenhum preço da
loja anterior aparece.

**Acceptance Scenarios**:

1. **Given** um membro sem `catalog.products.write`, **When** abre a página do produto, **Then**
   vê os preços e não vê ações de definir ou alterar preço.
2. **Given** o servidor responde "acesso negado" ao salvar (permissão revogada), **When** a
   resposta chega, **Then** a mensagem de acesso negado é exibida sem revelar dados e o valor
   digitado é mantido.
3. **Given** uma consulta de preço pendente, **When** o membro troca de loja, **Then** a resposta
   atrasada é descartada e a nova loja não mostra preços da anterior.
4. **Given** a sessão expirou, **When** uma consulta ou gravação de preço recebe "não
   autenticado" e a renovação é recusada, **Then** o painel volta ao login.

---

### User Story 4 - Arquivo de exclusões do repositório (Priority: P3)

O repositório passa a ter um arquivo de exclusões na raiz, de modo que dependências, caches,
saídas de build, variáveis de ambiente e configurações locais não apareçam como arquivos novos nem
sejam versionados por engano, sem afetar nenhum arquivo já versionado.

**Why this priority**: higiene do repositório pedida pelo usuário; não muda o comportamento do
painel.

**Independent Test**: com dependências instaladas e os testes executados a partir da raiz e de
`frontend/`, o estado do repositório não mostra arquivos gerados como novos; nenhum arquivo
versionado passa a ser ignorado.

**Acceptance Scenarios**:

1. **Given** uma pasta `node_modules/` na raiz criada pela execução de ferramentas, **When** o
   estado do repositório é consultado, **Then** ela não aparece como arquivo novo.
2. **Given** os arquivos hoje versionados, **When** as regras são aplicadas, **Then** nenhum deles
   é considerado ignorado (exemplos de ambiente, como `.env.example`, continuam versionáveis).

---

### Edge Cases

- Variante sem preço: a API responde "não encontrado" tanto para variante sem preço quanto para
  variante inexistente ou de outra loja. Como a variante acabou de ser listada na loja ativa, a
  consulta de preço com "não encontrado" é exibida como "Sem preço".
- Página com até 25 variantes: cada variante tem sua própria consulta de preço; uma falha isolada
  não impede a exibição das demais nem da lista.
- Trocar de página de variantes ou recarregar a lista descarta as consultas de preço da página
  anterior e não mistura preços entre páginas ou produtos.
- Valor zero ("0", "0,00") é válido para o servidor (não negativo) e é aceito como preço, mas só
  depois de confirmação explícita no diálogo (Clarifications 2026-12-18).
- Valores muito grandes: o campo limita a parte inteira a 12 dígitos para evitar entradas
  acidentais; não há conversão numérica em nenhum ponto.
- Espaços nas extremidades e o prefixo "R$" digitado são ignorados; separador de milhar com ponto
  ("1.234,56") é aceito quando o separador decimal é vírgula.
- Valor digitado com ponto como decimal ("129.90") é aceito; quando há só um ponto seguido de três
  dígitos ("1.234"), o valor é tratado como milhar (1234), coerente com o formato brasileiro.
- Resposta do servidor com valor fora do formato (não texto, mais de duas casas, moeda diferente
  de BRL ou variante diferente da pedida): tratada como falha da consulta, nunca exibida.
- Duplo clique ou Enter repetido no salvar envia uma única vez; enquanto salva, o campo e o botão
  ficam bloqueados.
- Status não documentado no contrato de preço (por exemplo `429`, que hoje só existe nas rotas de
  autenticação, ADR-012): tratado como resposta inesperada, com o aviso de resultado incerto e sem
  reenvio automático.
- Variante arquivada (em outra aba) enquanto o diálogo estava aberto: o servidor ainda aceita o
  preço; o painel mostra o sucesso, e o novo estado da variante só aparece na próxima carga da
  lista (recarga da página, troca de página ou outra ação que recarregue as variantes).
- Tela de 320 px: a coluna de preço e o diálogo cabem sem rolagem horizontal.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: A página do produto MUST exibir, na tabela de variantes, o preço vigente de cada
  variante listada, em reais no formato brasileiro (prefixo "R$", milhar com ponto, duas casas com
  vírgula), ou "Sem preço" quando a variante não tiver preço.
- **FR-002**: O preço MUST ser consultado por variante, somente para as variantes da página
  exibida, depois que a lista de variantes for carregada, e somente quando o membro tiver
  `catalog.products.read`.
- **FR-003**: A resposta "não encontrado" da consulta de preço de uma variante listada MUST ser
  exibida como "Sem preço", nunca como zero nem como erro.
- **FR-004**: Falhas da consulta de preço (indisponível, rede, acesso negado, resposta fora do
  formato) MUST ser exibidas por linha, com nova tentativa daquela consulta, sem afetar a lista de
  variantes nem as outras linhas.
- **FR-005**: Valores monetários MUST ser mantidos, transportados, comparados e formatados como
  texto decimal exato, sem conversão para número de ponto flutuante em nenhuma camada.
- **FR-006**: A exibição MUST preservar todos os dígitos do valor recebido; valores com uma casa
  ou sem casas são exibidos com duas casas acrescentando zeros, nunca arredondando.
- **FR-007**: Membros com `catalog.products.write` MUST ver, em cada variante ativa, a ação
  "Definir preço" (sem preço) ou "Alterar preço" (com preço), que abre um diálogo com o SKU da
  variante e um campo de valor em reais.
- **FR-008**: Variantes arquivadas MUST exibir o preço preservado sem ação de alteração; a ação de
  preço também MUST NOT aparecer enquanto o preço da linha estiver carregando ou tiver falhado.
- **FR-009**: O campo de valor MUST aceitar vírgula ou ponto como separador decimal, separador de
  milhar com ponto (quando o decimal é vírgula), espaços nas extremidades e o prefixo "R$"
  opcional, e MUST normalizar o valor para o formato do contrato (dígitos, ponto decimal opcional
  e no máximo duas casas), preservando exatamente os dígitos digitados.
- **FR-010**: O painel MUST bloquear o envio, com mensagem junto ao campo, quando o valor estiver
  vazio, for negativo, tiver mais de duas casas, tiver caracteres inválidos ou separadores
  ambíguos, ou ultrapassar 12 dígitos na parte inteira; nada é enviado nesses casos.
- **FR-010a**: Quando o valor normalizado for zero, o painel MUST pedir confirmação explícita
  ("A variante ficará com preço R$ 0,00") antes do envio; sem confirmação, nada é enviado e o
  valor digitado é mantido.
- **FR-011**: O valor enviado à API MUST corresponder ao padrão do contrato
  (`^[0-9]+(\.[0-9]{1,2})?$`) e MUST ser o texto normalizado do valor digitado, sem
  arredondamento.
- **FR-012**: Após a confirmação da gravação, o painel MUST fechar o diálogo, anunciar o sucesso
  na região de status da página e exibir na linha o valor enviado (o `204` confirma a
  substituição), sem nova consulta e sem recarregar a página inteira.
- **FR-013**: Em recusa de validação, acesso negado, indisponibilidade, rede ou resposta
  inesperada (inclusive status não documentado), o diálogo MUST permanecer aberto com o valor digitado e uma mensagem
  compreensível; resultados incertos (rede, resposta inesperada) MUST ser informados como tal e a
  gravação MUST NOT ser repetida automaticamente.
- **FR-014**: Em "não encontrado" na gravação, o painel MUST fechar o diálogo, informar que a
  variante não está mais disponível e recarregar a lista de variantes.
- **FR-015**: O envio MUST ocorrer uma única vez por confirmação; durante o envio o campo e as
  ações do diálogo ficam bloqueados e indicam ocupado.
- **FR-016**: O diálogo com valor alterado MUST participar da proteção de alterações não salvas
  existente (fechar, navegar, trocar de loja), e o valor inicial de "Alterar preço" MUST ser o
  preço vigente no formato brasileiro sem prefixo (ex.: "129,90").
- **FR-017**: Ao trocar de loja ou encerrar a sessão, o painel MUST descartar preços carregados e
  respostas pendentes de consultas e gravações da loja anterior; respostas que cheguem depois MUST
  NOT alterar a tela.
- **FR-018**: Trocar de produto, de página de variantes ou recarregar a lista MUST descartar os
  preços e consultas pendentes da lista anterior.
- **FR-019**: Respostas "não autenticado" MUST seguir o fluxo de renovação de sessão existente:
  consultas podem ser repetidas uma vez após a renovação; a gravação MUST NOT ser repetida
  automaticamente; recusa da renovação volta ao login.
- **FR-020**: Preço MUST permanecer um conceito separado de produto e variante no estado da
  aplicação e na interface; o painel MUST NOT exibir custo, margem ou estoque nesta etapa.
- **FR-021**: Todas as mensagens são textos próprios em português por situação, sem exibir o texto
  do servidor nem dados de outra loja.
- **FR-022**: A coluna de preço, as ações e o diálogo MUST funcionar em tela de 320 px sem rolagem
  horizontal e ser acessíveis por teclado e leitor de tela (rótulos, estado ocupado e erros
  associados ao campo).
- **FR-023**: O repositório MUST ter um arquivo de exclusões na raiz que ignore dependências,
  caches de ferramentas, saídas de build, arquivos de ambiente (exceto exemplos), logs e
  configurações locais de editor, sistema e agentes, sem tornar ignorado nenhum arquivo já
  versionado.

### Key Entities *(include if feature involves data)*

- **Preço da variante**: preço vigente de uma variante. Atributos: variante, valor (texto decimal
  exato, não negativo, até duas casas) e moeda (sempre BRL). Uma variante tem no máximo um preço
  vigente; o preço é preservado ao arquivar a variante.
- **Situação do preço na linha**: carregando, com preço, sem preço ou falha da consulta, por
  variante exibida.
- **Valor digitado**: texto livre do campo, validado e normalizado para o formato do contrato antes
  do envio.
- **Variante** (etapa 5): unidade comercial identificada por SKU, ativa ou arquivada, à qual o
  preço se refere.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Em 100% dos casos testados, o valor que chega à API é texto exato com até duas casas
  decimais e representa exatamente o valor digitado (verificado por testes automatizados com
  valores como "0,1", "19,99", "1.234,56", "999999999999,99" e "0,07").
- **SC-002**: Um lojista define o preço de uma variante e o vê na página em menos de 30 segundos,
  na sessão de validação com o backend local.
- **SC-003**: 100% das entradas inválidas (vazio, negativo, três casas, letras, separadores
  ambíguos, excesso de dígitos) são bloqueadas antes do envio, com mensagem junto ao campo.
- **SC-004**: 100% das recusas e falhas da gravação (validação, acesso negado, não encontrado,
  indisponibilidade, rede, resposta inesperada) levam a mensagem
  compreensível, e as que mantêm o diálogo preservam o valor digitado.
- **SC-005**: Nenhum preço zero é enviado sem confirmação explícita; nenhuma variante sem preço é exibida como "R$ 0,00", e nenhum preço com zero é
  exibido como "Sem preço".
- **SC-006**: Em nenhum cenário de troca de loja (inclusive com consulta de preço lenta pendente)
  um preço da loja anterior aparece na nova loja.
- **SC-007**: Um perfil somente leitura não encontra nenhuma ação de definir ou alterar preço.
- **SC-008**: O roteiro de validação contra o backend local (ver preço ausente, definir com
  vírgula, recarregar, alterar, valor inválido bloqueado, variante arquivada com preço, auditor,
  troca de loja com resposta lenta, tela de 320 px) passa por completo.
- **SC-009**: Depois de instalar dependências e executar os testes, o estado do repositório não
  mostra arquivos gerados como novos, e nenhum arquivo versionado é ignorado.

## Assumptions

- **Contrato estável**: os contratos e tipos gerados da etapa 5.1 já incluem as rotas de preço; a
  etapa não altera contratos nem tipos gerados.
- **"Não encontrado" como ausência de preço**: o contrato não distingue variante sem preço de
  variante inexistente; como a consulta só é feita para variantes recém-listadas na loja ativa,
  tratar "não encontrado" como "Sem preço" não revela dados de outra loja. Se a variante tiver
  sumido, a gravação seguinte responde "não encontrado" e a lista é recarregada.
- **Permissões**: leitura de preço usa `catalog.products.read` e definição usa
  `catalog.products.write` (ADR-003; o servidor exige as mesmas permissões).
- **Sem idempotência**: o contrato não exige `Idempotency-Key` no `PUT` de preço, que é uma
  substituição (repetir o mesmo valor produz o mesmo resultado); ainda assim, a gravação não é
  repetida automaticamente.
- **Concorrência**: o contrato não tem controle de versão; vale a última gravação confirmada.
- **Fora do escopo**: listas de preço, vigência programada, histórico de preços, promoções,
  descontos, outras moedas, remoção de preço (a API não oferece), preço na lista de produtos,
  definição de preço no mesmo formulário de criação da variante, estoque (etapa 7) e custos e
  margem (etapa 12).
- **Variantes arquivadas**: o servidor aceitaria alterar o preço, mas, como na etapa 5, variantes
  arquivadas não têm ações no painel.
- **Mudanças locais e repositório**: a branch da etapa inclui o commit local de aceite da etapa 5
  ainda não enviado; o arquivo de exclusões da raiz complementa os de `frontend/` e `.specify/`,
  sem substituí-los.
- **Mensagens e estilo**: seguem os padrões da etapa 5 (região de status única da página, diálogos
  modais, módulos de estilo e tokens do Tailwind).
