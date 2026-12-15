# Feature Specification: Identidade administrativa — login, sessão, logout e seleção de loja

**Feature Branch**: `001-identidade-admin` (nome sugerido; branch ainda não criada)

**Created**: 2026-12-14

**Status**: Draft

> **Emenda (2026-12-15) — sessão renovável.** O Ciclo 13 do backend e o
> [ADR-014](../../docs/decisions/ADR-014-sessao-renovavel-refresh-cookie.md) substituem a regra
> de nova autenticação ao recarregar. O token de acesso (15 min) continua somente em memória,
> mas a sessão é restaurada na recarga ou em nova aba e renovada antes de expirar pelo cookie
> `HttpOnly` de refresh do backend, dentro da validade absoluta de 30 dias. O cenário 4 da US2,
> FR-007, SC-004 e as premissas de Sessão e Abas abaixo descrevem a regra original da
> Etapa 3 e devem ser lidos com as substituições indicadas em cada item.

**Input**: User description: "Etapa 3 do plano do Frontend Admin (docs/frontend_admin_plano.md) — Identidade:
login, sessão, logout e seletor de loja com permissões vindas de /identity. Aceite: troca de loja
atualiza identidade e limpa dados da loja anterior; sessão expirada volta ao login. Considerar
contrato docs/openapi-admin-identity.yaml, ADR-002, ADR-003 e ADR-012 (limitação de autenticação,
429 com Retry-After), token somente em memória, tratamento de 401/403/404/503, bloqueio de
operações durante a troca de loja e descarte de respostas pendentes."

**Referências**: [plano do Admin](../../docs/frontend_admin_plano.md) (Etapa 3),
[contrato de identidade](../../docs/openapi-admin-identity.yaml),
[ADR-002](../../docs/decisions/ADR-002-identidade-administrativa-autenticacao.md),
[ADR-003](../../docs/decisions/ADR-003-autorizacao-equipe-auditoria.md),
[ADR-012](../../docs/decisions/ADR-012-limitacao-autenticacao.md),
[ADR-013](../../docs/decisions/ADR-013-estado-frontend-redux.md),
[constituição](../../.specify/memory/constitution.md) (v1.2.0),
[instruções do frontend](../../frontend/AGENTS.md).

## Clarifications

### Session 2026-12-14

- Q: Com exatamente uma loja e sem loja ativa na sessão, selecionar automaticamente ou pedir
  confirmação? → A: Selecionar automaticamente a única loja via servidor e abrir o painel nela;
  exibir o seletor apenas se a seleção falhar.
- Q: Pedir confirmação antes de descartar formulário não salvo ao trocar de loja ou sair? →
  A: Sim, nos dois casos; se o usuário cancelar, nada muda.
- Q: Encerrar a sessão por inatividade antes da expiração do servidor? → A: Não; vale apenas a
  expiração definida pelo servidor.
- Q: Após o login, voltar ao endereço interno solicitado antes da autenticação? → A: Sim, após
  login e loja ativa confirmada, apenas para endereços internos do painel; externos ou inválidos
  levam à página inicial.

## User Scenarios & Testing *(mandatory)*

Ator principal: **membro da equipe de uma loja** (proprietário, administrador, gestor de
capacidade ou auditor) que acessa o painel administrativo. Um mesmo usuário pode pertencer a
uma ou mais lojas, com um papel por loja.

### User Story 1 - Entrar no painel e chegar a uma loja ativa (Priority: P1)

O membro informa e-mail e senha, é autenticado e passa a operar dentro de uma loja à qual
pertence. Se já houver loja ativa na sessão, entra diretamente nela; caso contrário, escolhe
uma loja entre as suas. O painel mostra quem está conectado, em qual loja, com qual papel, e só
oferece as áreas permitidas pelas permissões daquela loja.

**Why this priority**: sem autenticação e loja ativa nenhuma outra etapa do plano (categorias,
produtos, preços, estoque) pode ser usada. É o MVP desta etapa.

**Independent Test**: com uma conta de teste no backend local, entrar com credenciais válidas,
selecionar a loja e verificar que o painel exibe e-mail, nome da loja e papel; entrar com
credenciais inválidas e verificar a mensagem de erro.

**Acceptance Scenarios**:

1. **Given** um usuário com duas ou mais lojas e sem loja ativa na sessão, **When** ele entra
   com e-mail e senha corretos, **Then** o painel apresenta a lista de lojas às quais pertence e
   só libera as áreas da loja após a seleção ser confirmada pelo servidor.
2. **Given** um usuário com exatamente uma loja e sem loja ativa na sessão, **When** ele entra,
   **Then** o painel solicita ao servidor a seleção dessa loja e, confirmada, abre diretamente
   nela, sem exigir clique; se a seleção falhar, exibe o seletor com a mensagem de falha.
3. **Given** um usuário cuja sessão já possui loja ativa, **When** ele entra, **Then** o painel
   abre diretamente nessa loja, exibindo nome da loja, e-mail e papel.
4. **Given** o formulário de login, **When** o usuário informa credenciais incorretas, **Then**
   recebe uma mensagem genérica de que e-mail ou senha estão incorretos, sem indicar qual campo
   falhou, e a senha digitada é limpa.
5. **Given** uma loja ativa cujo papel não concede determinada permissão, **When** o painel é
   exibido, **Then** as áreas que dependem dessa permissão não são oferecidas.
6. **Given** um usuário autenticado sem nenhuma loja vinculada, **When** entra, **Then** vê uma
   mensagem informando que não há loja disponível para sua conta e pode apenas sair.
7. **Given** um usuário não autenticado que abre um endereço interno do painel, **When** ele
   entra e a loja ativa é confirmada, **Then** o painel o leva a esse endereço; se o endereço
   for externo ou inválido, leva à página inicial da loja.

---

### User Story 2 - Sair do painel e voltar ao login quando a sessão termina (Priority: P1)

O membro encerra a sessão quando termina o trabalho; o painel também o devolve ao login quando a
sessão expira ou é revogada (por exemplo, por logout em outro lugar ou troca de senha), sem
deixar dados da loja visíveis.

**Why this priority**: é parte do critério de aceite da etapa (“sessão expirada volta ao login”)
e um requisito de segurança da constituição; não pode ser adiado.

**Independent Test**: entrar, sair e confirmar que o painel volta ao login e que a sessão foi
revogada no servidor; em outro teste, revogar a sessão no servidor e executar qualquer ação no
painel, verificando o retorno ao login.

**Acceptance Scenarios**:

1. **Given** um usuário autenticado, **When** ele escolhe sair, **Then** a sessão é revogada no
   servidor, todos os dados da sessão e da loja são descartados e o login é exibido.
2. **Given** um usuário autenticado, **When** qualquer requisição retorna que a autenticação não
   é mais válida, **Then** o painel descarta os dados, exibe o login e informa que a sessão
   terminou.
3. **Given** um usuário autenticado cuja sessão atinge o instante de expiração informado no
   login, **When** esse instante chega, **Then** o painel descarta os dados e volta ao login
   mesmo sem nova requisição.
4. **Given** um usuário autenticado, **When** ele recarrega a página ou abre o painel em nova
   aba, **Then** precisa entrar novamente (a credencial não é persistida no navegador).
   *Substituído pela emenda de 2026-12-15: a sessão é restaurada pelo cookie de refresh, com a
   loja ativa; só volta ao login se o servidor recusar a renovação.*
5. **Given** um usuário que escolhe sair, **When** o servidor não pode ser alcançado para
   revogar a sessão, **Then** o painel ainda descarta os dados locais, volta ao login e avisa que
   a sessão pode continuar válida no servidor até expirar.
6. **Given** um formulário com alterações não salvas, **When** o usuário escolhe sair, **Then** o
   painel pede confirmação; se ele cancelar, permanece autenticado com os dados intactos.

---

### User Story 3 - Trocar de loja com segurança (Priority: P2)

O membro que pertence a mais de uma loja troca a loja ativa. Durante a troca nenhuma nova
operação é permitida; ao terminar, o painel reflete o papel e as permissões da nova loja e
nada da loja anterior permanece visível ou é aplicado depois.

**Why this priority**: é o critério principal de aceite da etapa (“troca de loja atualiza
identidade e limpa dados da loja anterior”), mas só tem efeito para quem possui duas ou mais
lojas; depende das histórias 1 e 2.

**Independent Test**: com uma conta vinculada a duas lojas com papéis diferentes, trocar de loja
e verificar que nome, papel e áreas oferecidas mudam, e que uma resposta atrasada da loja
anterior não altera a tela da nova loja.

**Acceptance Scenarios**:

1. **Given** um usuário com duas lojas, **When** ele seleciona a outra loja, **Then** o painel
   bloqueia novas ações até o servidor confirmar a troca e, após a confirmação, exibe o nome, o
   papel e as permissões da nova loja.
2. **Given** dados, filtros ou formulários preenchidos na loja anterior, **When** a troca é
   confirmada, **Then** eles são descartados e não aparecem na nova loja.
3. **Given** um formulário com alterações não salvas, **When** o usuário seleciona outra loja,
   **Then** o painel pede confirmação antes de iniciar a troca; se ele cancelar, a loja ativa e
   o formulário permanecem inalterados e nenhuma requisição de troca é feita.
4. **Given** uma requisição da loja anterior ainda em andamento, **When** a troca é iniciada,
   **Then** a resposta dessa requisição é ignorada e não afeta a nova loja.
5. **Given** uma troca de loja, **When** o servidor recusa a seleção (vínculo removido ou sem
   permissão), **Then** o painel informa que a loja não está mais disponível, atualiza a lista
   de lojas a partir do servidor e não exibe dados da loja recusada.
6. **Given** uma troca de loja, **When** a troca falha por erro de rede ou do servidor, **Then**
   o painel informa a falha e o usuário pode tentar novamente; o contexto anterior não é
   reaproveitado como se a troca tivesse ocorrido.

---

### User Story 4 - Ser orientado quando o login é limitado ou o serviço está indisponível (Priority: P3)

Quando o número de tentativas de login é excedido ou o servidor está indisponível, o membro
recebe uma explicação clara e sabe quando pode tentar de novo, sem perder o e-mail digitado.

**Why this priority**: melhora a experiência e evita tentativas repetidas inúteis, mas o fluxo
principal funciona sem ela.

**Independent Test**: simular respostas de limite excedido (com tempo de espera) e de
indisponibilidade no login e verificar mensagens, contagem regressiva e reativação do envio.

**Acceptance Scenarios**:

1. **Given** o formulário de login, **When** o servidor informa que o limite de tentativas foi
   excedido com um tempo de espera, **Then** o envio fica bloqueado com a indicação do tempo
   restante e é reabilitado automaticamente quando o tempo termina.
2. **Given** o formulário de login, **When** o servidor está indisponível ou não pode ser
   alcançado, **Then** o usuário vê uma mensagem de indisponibilidade temporária e o e-mail
   digitado é mantido.
3. **Given** o formulário de login, **When** os dados enviados são rejeitados por validação,
   **Then** o usuário vê a mensagem de validação junto ao formulário.

---

### Edge Cases

- Usuário pertence a exatamente uma loja e a sessão não tem loja ativa: o painel solicita a
  seleção dessa loja ao servidor automaticamente, sem presumir que o login já a selecionou; se o
  servidor recusar ou falhar, o seletor é exibido com a mensagem correspondente.
- A loja ativa informada pelo servidor não está entre as lojas do usuário (vínculo removido
  entre requisições): o painel trata como ausência de loja ativa e pede nova seleção.
- O papel ou as permissões mudam no servidor durante a sessão: uma resposta de falta de
  permissão leva o painel a recarregar a identidade e ajustar as áreas oferecidas, sem expor
  dados.
- Respostas de recurso inexistente ou de falta de permissão não indicam se o dado existe em
  outra loja.
- O usuário clica várias vezes em “entrar” ou em uma loja: apenas uma tentativa fica em
  andamento por vez.
- O usuário seleciona a loja que já está ativa: nenhuma troca é feita.
- Endereço de retorno após login aponta para outro site ou é malformado: o painel ignora o
  endereço e abre a página inicial da loja.
- Endereço de retorno aponta para área sem permissão na loja ativa: o painel abre a área e
  exibe acesso negado, sem revelar dados.
- Sessão expirada ou revogada com formulário não salvo: o encerramento é imposto pelo servidor,
  portanto os dados são descartados sem pedir confirmação.
- Erro inesperado do servidor (500): mensagem genérica, sem detalhes técnicos, e possibilidade
  de tentar novamente.
- Resposta de limite excedido sem tempo de espera válido: o painel usa uma espera padrão
  conservadora antes de reabilitar o envio.
- O e-mail, a senha e a credencial de sessão nunca aparecem em mensagens, registros ou URLs.

## Requirements *(mandatory)*

### Functional Requirements

**Autenticação**

- **FR-001**: O painel MUST oferecer um formulário de login com e-mail e senha e só liberar
  áreas autenticadas após autenticação bem-sucedida.
- **FR-002**: Após autenticar, o painel MUST obter do servidor a identidade (e-mail, lojas
  vinculadas, papel e permissões por loja, loja ativa) e MUST NOT inferir esses dados localmente.
- **FR-003**: Credenciais inválidas MUST produzir uma mensagem genérica que não revele se o
  e-mail existe; a senha digitada MUST ser descartada após cada tentativa.
- **FR-004**: Ao receber limite de tentativas excedido, o painel MUST bloquear novo envio pelo
  tempo informado pelo servidor, exibindo o tempo restante, e reabilitar o envio ao final.
- **FR-005**: O painel MUST exibir mensagens distintas para validação rejeitada,
  indisponibilidade temporária, falha de rede e erro inesperado, preservando o e-mail digitado.
- **FR-006**: O painel MUST impedir envios simultâneos do formulário de login.
- **FR-027**: Ao exigir login para um endereço interno, o painel MUST preservar esse endereço e,
  após autenticação e confirmação da loja ativa, levar o usuário a ele. Apenas endereços internos
  do painel são aceitos; endereços externos, malformados ou da própria tela de login MUST levar à
  página inicial da loja. O endereço de retorno MUST NOT definir a loja ativa nem conter
  credenciais.

**Sessão**

- **FR-007**: A credencial de sessão MUST ser mantida somente em memória durante a vida da
  página; recarregar ou abrir nova aba MUST exigir novo login. *Emenda de 2026-12-15: o token
  de acesso continua somente em memória; a recarga ou nova aba restaura a sessão pelo cookie
  `HttpOnly` de refresh emitido pelo backend (ADR-014), que o frontend nunca lê nem grava.*
- **FR-008**: Qualquer resposta de autenticação inválida MUST encerrar a sessão local,
  descartar todos os dados e exibir o login com aviso de sessão encerrada.
- **FR-009**: O painel MUST encerrar a sessão local ao atingir o instante de expiração informado
  pelo servidor no login, mesmo sem nova requisição.
- **FR-010**: Credenciais, senhas, cabeçalhos de autorização e dados de sessão MUST NOT ser
  registrados em logs, mensagens de erro, URLs ou armazenamento persistente do navegador. Os
  dados mantidos pelo painel (identidade, lojas, permissões e dados da loja ativa) MUST existir
  somente em memória durante a vida da página e MUST NOT ser registrados em logs nem expostos
  por ferramentas de inspeção em produção.

**Logout**

- **FR-011**: O usuário autenticado MUST poder sair a qualquer momento; o painel MUST solicitar a
  revogação da sessão ao servidor e descartar todos os dados locais.
- **FR-012**: Se a revogação falhar por indisponibilidade ou rede, o painel MUST ainda descartar
  os dados locais, voltar ao login e avisar que a sessão pode permanecer válida no servidor até
  expirar.

**Seleção e troca de loja**

- **FR-013**: Quando não houver loja ativa válida e o usuário tiver duas ou mais lojas, o painel
  MUST exibir as lojas (nome e papel) e exigir uma seleção confirmada pelo servidor antes de
  liberar áreas da loja. Com exatamente uma loja, o painel MUST solicitar automaticamente ao
  servidor a seleção dessa loja e só liberar as áreas após a confirmação; em caso de falha, MUST
  exibir o seletor com a mensagem de falha.
- **FR-014**: A seleção de loja MUST enviar apenas o identificador de uma loja que conste na
  identidade retornada pelo servidor; o painel MUST considerar a loja ativa somente após a
  confirmação do servidor.
- **FR-015**: Usuários com mais de uma loja MUST poder trocar a loja ativa a partir de qualquer
  área autenticada; com uma única loja, o seletor MAY mostrar apenas a loja atual.
- **FR-026**: Antes de iniciar uma troca de loja ou um logout voluntário, o painel MUST pedir
  confirmação quando houver formulário com alterações não salvas; se o usuário cancelar, nada é
  alterado nem enviado. Encerramentos impostos (sessão expirada ou revogada) MUST descartar os
  dados sem confirmação. O mecanismo MUST estar disponível para os formulários das etapas
  seguintes.
- **FR-016**: Durante a troca, o painel MUST bloquear novas operações e indicar que a troca está
  em andamento.
- **FR-017**: Ao iniciar a troca (após a confirmação de FR-026, quando aplicável), o painel MUST
  descartar dados, dados em cache, consultas, filtros e formulários da loja anterior e ignorar
  respostas de requisições iniciadas no contexto anterior. O logout e o encerramento da sessão
  MUST descartar da mesma forma os dados da loja e também a identidade.
- **FR-018**: Se o servidor recusar a seleção, o painel MUST informar que a loja não está
  disponível, recarregar a identidade e manter o usuário sem loja ativa até nova seleção válida.
- **FR-019**: Se a troca falhar por rede ou erro do servidor, o painel MUST informar a falha,
  permitir nova tentativa e MUST NOT exibir dados da loja anterior como se fossem da nova.
- **FR-020**: Usuários sem nenhuma loja vinculada MUST ver uma mensagem explicativa e ter apenas
  a opção de sair.

**Permissões e apresentação**

- **FR-021**: O painel MUST exibir de forma persistente o e-mail do usuário, o nome da loja
  ativa e o papel na loja ativa.
- **FR-022**: As áreas e ações oferecidas MUST ser derivadas das permissões da loja ativa
  retornadas pelo servidor; as permissões servem apenas para orientar a interface e o
  resultado real de cada operação continua decidido pelo servidor.
- **FR-023**: Respostas de falta de permissão em áreas autenticadas MUST exibir uma mensagem de
  acesso negado e recarregar a identidade; respostas de recurso inexistente MUST exibir
  “não encontrado” sem indicar existência em outra loja.
- **FR-024**: Todas as telas desta etapa MUST tratar carregamento, erro e estado vazio e
  funcionar em tela pequena sem rolagem horizontal.
- **FR-025**: O painel MUST manter uma única loja ativa por página e MUST NOT enviar
  identificador de loja como autoridade em operações de negócio.

### Key Entities *(include if feature involves data)*

- **Sessão administrativa**: credencial temporária emitida no login, com instante de expiração;
  existe apenas em memória durante a vida da página e pode ser revogada pelo servidor.
- **Identidade**: usuário autenticado (identificador e e-mail), suas lojas vinculadas e a loja
  ativa da sessão (pode estar ausente).
- **Vínculo com loja (membership)**: relação entre usuário e loja, com nome e identificador
  legível da loja, indicação de proprietário, papel único e lista de permissões derivadas do
  papel.
- **Contexto da loja ativa**: conjunto de dados, consultas e formulários pertencentes à loja
  ativa; é descartado integralmente a cada troca de loja ou fim de sessão.

Sessão, identidade, loja ativa e permissões são os dados compartilhados entre todas as telas
do painel. O conteúdo dos formulários e as interações de cada tela permanecem locais à tela; só
a indicação de que há alterações não salvas (FR-026) é compartilhada, sem copiar o conteúdo.
Esses conceitos seguem a linguagem do contrato de identidade e ficam separados dos domínios das
etapas seguintes (catálogo, preço, estoque).

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Um membro com credenciais válidas chega a uma loja ativa em até 30 segundos e no
  máximo 3 interações após abrir o painel (com servidor disponível).
- **SC-002**: Em 100% dos testes de troca de loja, nenhum dado, formulário ou resposta tardia da
  loja anterior aparece após a confirmação da troca.
- **SC-003**: Em 100% dos casos de sessão expirada ou revogada, o usuário vê o login na primeira
  ação seguinte (ou no instante da expiração), sem dados da loja visíveis.
- **SC-004**: Após sair, recarregar ou abrir nova aba, 0 telas autenticadas ficam acessíveis sem
  novo login. *Emenda de 2026-12-15: vale após sair, revogação ou recusa da renovação;
  recarregar ou abrir nova aba com sessão ativa a restaura.*
- **SC-005**: Em 100% dos testes com perfis distintos (por exemplo, proprietário, gestor de
  estoque e auditor), as áreas oferecidas correspondem exatamente às permissões da loja ativa.
  Nesta etapa a única área existente é a página inicial; o filtro por permissão é verificado
  com áreas de exemplo nos testes, e com áreas reais a partir das etapas seguintes.
- **SC-006**: Após limite de tentativas excedido, o usuário consegue entrar novamente assim que o
  tempo informado termina, sem recarregar a página.
- **SC-007**: Nenhuma credencial, senha ou cabeçalho de autorização aparece em registros do
  navegador, URLs ou armazenamento persistente durante a jornada completa.
- **SC-008**: A jornada entrar → selecionar loja → trocar de loja → sair funciona contra o
  backend local com duas lojas e com perfil sem permissão de escrita, conforme o gate de entrega
  do plano.

## Assumptions

- **Escopo**: recuperação de senha, aceite de convites, gestão de equipe e consulta de auditoria
  ficam fora desta etapa (gestão de equipe está fora do plano do Admin e o envio de e-mail fora
  do ambiente local depende de provedor não aprovado).
- **Áreas de etapas futuras**: esta etapa entrega apenas a casca autenticada (cabeçalho com
  identidade, seletor de loja, saída e página inicial da loja). Categorias, produtos, preços e
  estoque não são implementados; a navegação para eles pode ser preparada a partir das
  permissões, mas só será exibida quando as respectivas etapas existirem.
- **Sessão**: a validade da sessão é definida pelo servidor (atualmente 30 dias, sem renovação
  — ADR-002). Não há renovação de sessão nem refresh token nesta etapa, e o painel não aplica
  encerramento por inatividade: a sessão termina apenas por logout, expiração, revogação no
  servidor ou descarte da página (recarga ou fechamento). *Emenda de 2026-12-15 (ADR-014):
  token de acesso de 15 min renovado pelo cookie de refresh; a sessão tem validade absoluta de
  30 dias e não termina na recarga.*
- **Abas**: cada aba mantém sua própria sessão em memória; sair em uma aba revoga apenas a
  sessão daquela aba. *Emenda de 2026-12-15: uma nova aba restaura a mesma sessão do servidor
  pelo cookie de refresh; sair em uma aba revoga essa sessão, e as demais voltam ao login na
  próxima requisição ou renovação.*
- **Limite de login**: 30 tentativas por minuto por endereço de conexão (ADR-012); quando o tempo
  de espera estiver ausente ou inválido, adota-se 60 segundos.
- **Idioma**: interface em português do Brasil.
- **Dependências**: backend do repositório irmão disponível localmente com CORS liberado para a
  origem do painel, conforme a Etapa 1; contas de teste com duas lojas e com perfil sem escrita
  são criadas pelo procedimento documentado de bootstrap e convite em ambiente local.
- **Desenvolvimento**: a etapa é desenvolvida em TDD; cada cenário de aceite e caso de borda é
  implementado a partir de um teste automatizado que falha primeiro, seguido da menor solução e
  de refatoração com os testes verdes (constituição, Princípios VI e VIII).
- **Estado do painel**: a fundação de estado compartilhado em memória, uma instância por
  sessão do navegador e sem persistência (ADR-013), já existe e é reutilizada; esta etapa
  acrescenta o domínio de identidade sobre ela. Regras como validade do endereço de retorno,
  derivação de áreas a partir das permissões e descarte na troca de loja são verificáveis
  isoladamente da interface, por testes escritos antes da implementação (constituição,
  Princípios VI e VIII).
- **Contrato**: o contrato de identidade não documenta `503` para a seleção de loja nem para a
  consulta de identidade; o painel trata qualquer indisponibilidade dessas operações como falha
  temporária genérica.
