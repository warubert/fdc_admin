# Plano: Frontend Admin enxuto

> **Objetivo:** permitir que um lojista entre no painel, selecione sua loja e
> cadastre categoria, produto, variante, preço e estoque, validando o fluxo
> antes da Parte 2 do backend.

Este plano segue os contratos de [identidade](openapi-admin-identity.yaml),
[catálogo](openapi-admin-catalog.yaml) e [estoque](openapi-admin-inventory.yaml),
as diretrizes de [arquitetura](arquitetura_plano.md) e o
[relatório de saída da Parte 1](saida-parte-1-admin.md). O relatório informa
que o backend foi entregue, mas seu código não está neste workspace; a
integração real precisa ser confirmada no início.

## Escopo

- Login, logout e seleção de loja autorizada.
- Categorias: listar, criar e editar; associá-las a produtos quando o contrato
  permitir fazê-lo sem perda de dados.
- Produtos e variantes: listar, criar e editar; ativar e arquivar com confirmação.
- Preço em BRL por variante.
- Estoque por variante: saldo, histórico e registro de entrada, saída ou ajuste.
- Tratamento de permissões, erros, carregamento e listas vazias.

Ficam fora compras, clientes, cupons, notificações, gestão de equipe, vitrine,
checkout e pedidos.

## Etapas

| Etapa                            | Entrega                                                                                                                             | Aceite                                                                                            |
| -------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| 1. Preparação (concluída)        | Confirmar acesso ao backend, bootstrap do lojista, CORS e ambiente local. Definir configuração de URL da API.                       | Login e chamadas autenticadas funcionam localmente.                                               |
| 2. Fundação (concluída)          | Criar aplicação Next.js, React e TypeScript. Configurar rotas, cliente HTTP tipado a partir dos OpenAPI, testes e CI.               | Aplicação inicia, compila e executa verificações.                                                 |
| 3. Identidade (concluída)        | Login, sessão, logout e seletor de loja com permissões vindas de `/identity`.                                                       | Troca de loja atualiza identidade e limpa dados da loja anterior; sessão expirada volta ao login. |
| 3.1 Sessão renovável (concluída) | Restaurar a sessão ao recarregar e renovar o token antes de expirar pelo cookie HttpOnly de refresh (Ciclo 13 do backend, ADR-014). | Recarregar mantém sessão e loja ativa; logout, revogação ou recusa da renovação voltam ao login.  |
| 4. Categorias (concluída)        | Listagem paginada, criação, edição e exclusão com confirmação, incluindo categoria pai (Clarifications de 15/12/2026).              | Hierarquia e conflitos são tratados conforme a API.                                               |
| 5. Produtos e variantes          | Listagem paginada, rascunho, edição, variantes com SKU e opções configuráveis; ativação e arquivamento.                             | Produto pode ser cadastrado gradualmente; estados e restrições são respeitados.                   |
| 6. Preços                        | Consultar e definir preço por variante, sem usar ponto flutuante para transporte ou cálculo.                                        | Valor em BRL chega à API como string exata, com até duas casas decimais.                          |
| 7. Estoque                       | Exibir saldo e histórico; registrar entrada, saída e ajuste com motivo.                                                             | Movimento usa chave de idempotência e saldo/histórico são atualizados após confirmação.           |
| 8. Validação                     | Testes automatizados e sessão com lojista usando o backend local. Registrar problemas e corrigir somente os que bloquearem o fluxo. | Jornada completa e critérios de entrega aprovados.                                                |

Seguindo o ritmo do plano existente, cada etapa deve ser dividida em sessões de
30–60 minutos; a quantidade depende principalmente da integração e das lacunas
identificadas. Marcar uma etapa como concluída apenas após seu aceite.

## Preparação local

- Backend: repositório irmão `../fdc_backend`, escutando em
  `127.0.0.1:3000`; a API usa o prefixo `/api/v1`.
- Frontend: reservar `http://localhost:5173` como origem local. Configurar
  `NEXT_PUBLIC_API_BASE_URL=http://localhost:3000` (padrão), sem o prefixo
  `/api/v1`, e definir `CORS_ALLOWED_ORIGINS=http://localhost:5173` no backend.
  Use `localhost`, não `127.0.0.1`, no endereço da API: o cookie de refresh é
  `SameSite=Strict` e só é enviado entre origens do mesmo site (ADR-014).
- Usar uma base local dedicada à validação e aplicar as migrations antes de
  executar o bootstrap. O comando `bootstrap-owner` só funciona quando não há
  usuário nem tenant; nunca executá-lo sobre uma base compartilhada sem antes
  verificar seu estado.
- Gerar `JWT_SECRET` e senha do lojista fora do repositório. Não registrar
  credenciais, tokens ou segredos em comandos versionados ou logs.
- Consultar o README do backend para pré-requisitos, dependências locais,
  migrations e variáveis de bootstrap. A recuperação por e-mail usa
  MailCatcher localmente e não implica envio disponível em produção.

### Como repetir

1. No repositório irmão, confira o README, o estado do Compose e das bases
   existentes. Inicie as dependências locais conforme necessário e prepare o
   bucket S3 local conforme as instruções do backend. Não remova volumes.
2. Crie uma base PostgreSQL **nova e dedicada**, apontando `DATABASE_URL` para
   ela. Configure as demais variáveis locais conforme `.env.example`, incluindo
   um `JWT_SECRET` aleatório e a origem CORS acima. Não versione `.env` nem use
   o valor de exemplo de `JWT_SECRET` como segredo real.
3. Execute `sqlx migrate run` no repositório do backend, com `DATABASE_URL`
   apontando para a base dedicada. Confirme que não há usuário ou tenant nela;
   configure as quatro variáveis `FDC_BOOTSTRAP_*` descritas no README e execute
   `cargo run -- bootstrap-owner`. Informe a senha de forma privada, sem gravá-la
   no histórico do shell, e não execute o bootstrap em base compartilhada.
4. Execute `cargo run` no backend e verifique `/api/v1/health/ready`. Autentique
   o lojista, consulte `/api/v1/identity` e selecione uma membership com
   `PUT /api/v1/identity/tenant` antes de consultar o catálogo. Não presuma que
   o login já tenha selecionado uma loja.
5. Valide o preflight CORS para `http://localhost:5173`, incluindo o cabeçalho
   `Authorization`; origens não configuradas não devem receber autorização
   CORS. Ao terminar, faça logout e confirme que o token foi revogado.

### Evidências da etapa 1

Em 14/12/2026, o backend irmão foi validado com PostgreSQL e SeaweedFS locais.
As 18 migrations e o bootstrap foram executados em bases dedicadas; passaram
readiness, CORS da origem prevista e rejeição de outra origem, login, seleção de
loja, consulta autenticada de categorias, logout e revogação. Credenciais de
teste aleatórias não foram registradas nem preservadas. O servidor usado na
verificação foi encerrado.

As bases `fdc_admin_stage1` e `fdc_admin_stage1_select` foram criadas para essa
verificação e permanecem no PostgreSQL local; a senha aleatória de seus usuários
de teste não foi preservada. Para repetir o bootstrap, use outra base vazia.

### Evidências da etapa 2

Em 14/12/2026, foi criada a aplicação em [frontend](../frontend/README.md), com
React, TypeScript, Vite, roteamento e cliente tipado pelos contratos OpenAPI de
identidade, catálogo e estoque. Após `npm ci`, passaram a geração dos tipos, o
lint, os cinco testes e o build. A rota inicial e a navegação de retorno da página
404 foram verificadas no navegador em tela pequena, sem transbordamento
horizontal. O workflow de CI foi configurado, mas ainda depende de execução no
GitHub; os tipos gerados e os contratos devem ser incluídos no versionamento.
Os testes do cliente simulam a API. Login, sessão e seleção de loja permanecem
para a etapa 3.

Posteriormente, a fundação foi migrada para Next.js com aprovação da troca de
framework. A porta de desenvolvimento permanece 5173; a variável pública da
API passou a ser `NEXT_PUBLIC_API_BASE_URL` e rotas desconhecidas retornam
HTTP 404. Os contratos gerados e o Vitest foram mantidos.

### Evidências da etapa 3

Em 14/12/2026, a identidade administrativa foi implementada conforme
[`specs/001-identidade-admin`](../specs/001-identidade-admin/tasks.md): login,
sessão somente em memória, logout, seleção automática ou manual de loja, troca
de loja com descarte do contexto anterior e painel guiado pelas permissões de
`/identity`. Passaram `npm ci`, lint, Prettier, 234 testes (32 arquivos), a
regeneração dos tipos sem diferença e o build.

O roteiro de [`quickstart.md`](../specs/001-identidade-admin/quickstart.md) foi
executado contra o backend irmão com PostgreSQL, SeaweedFS e MailCatcher locais,
na base dedicada nova `fdc_admin_stage3` (18 migrations e bootstrap). As
interações foram automatizadas com Playwright em Google Chrome headless sobre o
servidor `next dev` em `http://localhost:5173`. Contas usadas, sem credenciais:

- **A**: proprietária da loja do bootstrap ("Loja Alfa") e `catalog_manager` de
  uma segunda loja ("Loja Beta"). Como o backend só cria tenant pelo
  `bootstrap-owner`, que exige base vazia, a segunda loja e essa membership
  foram inseridas por SQL apenas na base dedicada, com as mesmas colunas usadas
  pelo bootstrap.
- **B**: `auditor` da "Loja Alfa", criada pelo fluxo real de convite com token
  recebido no MailCatcher.
- **C** (sem loja): **bloqueada**. Não há fluxo suportado para criar usuário sem
  membership (bootstrap e convite sempre criam uma); o caso foi validado só pelos
  testes automatizados (`SessionGate`: aviso "sem loja" e botão Sair).

| #   | Resultado                                                                                                                                                                 |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Sem sessão, `/` redireciona para `/login?returnTo=%2F`.                                                                                                                   |
| 2   | Senha errada: "E-mail ou senha incorretos.", senha limpa e e-mail mantido.                                                                                                |
| 3   | Conta B entra direto na "Loja Alfa" (seleção automática); cabeçalho com e-mail, loja e "Auditor"; 3 interações. O tempo medido (1,0 s) é da automação, não de uma pessoa. |
| 4   | Recarregar volta ao login com `returnTo=/?aba=1`; após entrar, retorna a `/?aba=1`.                                                                                       |
| 5   | Sair exibe o login; `GET /identity` com o token anterior retorna 401.                                                                                                     |
| 6   | Conta A sem loja ativa: seletor com "Loja Alfa / Proprietário" e "Loja Beta / Gestor de catálogo".                                                                        |
| 7   | Alfa → Beta pelo cabeçalho: bloqueio "Trocando de loja…" (`aria-busy`, página inerte), depois "Loja Beta / Gestor de catálogo".                                           |
| 8   | Com rede lenta emulada (latência de 2 s), a interação durante a troca ficou bloqueada; após a confirmação, só a nova loja foi exibida.                                    |
| 9   | Após redefinição de senha pelo MailCatcher (revoga as sessões), tentar trocar de loja leva ao login com "Sua sessão terminou. Entre novamente."                           |
| 10  | Backend parado: Sair leva ao login com o aviso de logout não confirmado.                                                                                                  |
| 11  | Backend parado: o login mostra "Não foi possível conectar ao servidor…" (falha de rede; um `503` exibiria a mensagem de indisponibilidade), e-mail mantido.               |
| 12  | `429` após 29 tentativas no minuto; envio bloqueado com contagem regressiva ("31 s" → "28 s"), reabilitado sozinho ao fim, e-mail mantido.                                |
| 13  | `/login?returnTo=https://exemplo.com` leva à página inicial do painel.                                                                                                    |
| 14  | Local Storage, Session Storage e cookies vazios durante as sessões de A e B.                                                                                              |
| 15  | Nenhuma mensagem de console continha token, senha ou cabeçalho `Authorization`.                                                                                           |
| 16  | Sem rolagem horizontal a 320 px no login (inclusive com erro), no seletor e no painel.                                                                                    |

Depois das correções apontadas por `/speckit-converge` (T064–T067: troca recusada
mantém o usuário sem loja ativa, a página remonta ao confirmar a nova loja e a
entrada com loja única nunca fica presa no carregamento), as linhas 7 a 9 foram
repetidas no mesmo ambiente, com nova senha da conta A definida pelo fluxo de
redefinição. Passaram: a troca exibiu o bloqueio com a página mantida e inerte e,
após a confirmação, a página foi remontada com nome e papel da nova loja; com
rede lenta, a interação ficou bloqueada e só a nova loja apareceu; após a
redefinição de senha, a troca levou ao login com "Sua sessão terminou. Entre
novamente.". Nenhuma mensagem de console continha token, senha ou cabeçalho
`Authorization`.

A expiração da sessão por `expiresAt` (30 dias) foi validada pelos testes com
relógio falso (`SessionExpiryWatcher`), não em tempo real. A base
`fdc_admin_stage3` permanece no PostgreSQL local; as senhas aleatórias das
contas de teste não foram preservadas. O backend usado foi encerrado.

### Evidências da etapa 3.1

Em 15/12/2026 a sessão renovável foi validada no Chrome headless contra o
`next dev` em `http://localhost:5173` e o backend do Ciclo 13 em
`http://localhost:3000`, com a base local `fdc_admin_stage3` após a migration
0019 e as contas A (duas lojas) e B (uma loja) da etapa 3. Resultado: 9 de 9
verificações passaram.

| #   | Verificação                                             | Resultado                                                               |
| --- | ------------------------------------------------------- | ----------------------------------------------------------------------- |
| 1   | Cookie após o login                                     | `fdc_admin_refresh`, `HttpOnly`, `SameSite=Strict`, `Path=/api/v1/auth` |
| 2   | Armazenamento acessível a scripts                       | `document.cookie`, `localStorage` e `sessionStorage` vazios             |
| 3   | F5 com a Loja Alfa ativa                                | Sessão e loja restauradas sem login (`refresh` 200)                     |
| 4   | Nova aba no mesmo navegador                             | Abre o painel na mesma sessão e loja                                    |
| 5   | Recarga simultânea de duas abas                         | Ambas renovam (200, 200) sem disparar a detecção de reuso               |
| 6   | Sair e recarregar                                       | Volta ao login; cookie removido                                         |
| 7   | Outra aba após o logout                                 | Volta ao login na recarga                                               |
| 8   | Conta B com loja única, navegação direta para `/?aba=2` | Sessão restaurada no mesmo endereço                                     |
| 9   | Console do navegador                                    | Sem tokens, senhas ou cabeçalho `Authorization`                         |

A renovação antecipada (um minuto antes dos 15 minutos), as novas tentativas
após falha de rede e a nova tentativa de `GET` após `401` foram verificadas
por testes automatizados com relógio falso e API simulada, não em tempo real.

### Evidências da etapa 4

Especificação, plano e tarefas em
[`specs/002-categorias-catalogo/`](../specs/002-categorias-catalogo/). A
exclusão com confirmação entrou no escopo pelas Clarifications de 15/12/2026.

Em 15/12/2026 os gates da CI passaram em `frontend/`: `npm ci`, `lint` (Oxlint
e ESLint), `format:check`, `npm test` (56 arquivos, 560 testes),
`api:generate` sem diferença nos tipos gerados e `build` (rota `/categorias`).

Em 15/12/2026 o roteiro de
[`quickstart.md`](../specs/002-categorias-catalogo/quickstart.md) foi executado
manualmente pelo lojista e repetido no Chromium headless contra o `next dev`
em `http://localhost:5173` e o backend local em `http://localhost:3000`, com as
contas A e B da etapa 3. Resultado: 16 de 16 linhas passaram. As categorias
criadas pela automação usaram um sufixo próprio e foram removidas ao final.

| #   | Resultado                                                                                                                                        |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1   | A Loja Alfa já tinha categorias; o estado vazio com "Nova categoria" foi verificado nos testes automatizados.                                    |
| 2   | "Roupas" criada só com o nome: slug gerado pelo servidor, pai "—", página 1.                                                                     |
| 3   | "Camisetas" criada com pai "Roupas".                                                                                                             |
| 4   | Slug repetido: erro no campo slug (`aria-invalid`), dados mantidos.                                                                              |
| 5   | Renomear para "Camisetas e regatas" manteve o slug e o pai.                                                                                      |
| 6   | Opções de pai de "Roupas" sem ela mesma e sem as descendentes.                                                                                   |
| 7   | "Básicas" movida para "Sem categoria pai".                                                                                                       |
| 8   | Exclusão de "Roupas" recusada com a mensagem de subcategorias e produtos; a categoria continua na lista.                                         |
| 9   | Confirmação com o nome; "Categoria excluída."; some da lista e das opções de pai.                                                                |
| 10  | "Próxima página" leva a `?pagina=2`; a recarga mantém a página; `?pagina=abc` volta à página 1; `?pagina=99` mostra o aviso de fim.              |
| 11  | Com a edição alterada, o diálogo modal impede alcançar a troca de loja; fechá-lo pede o descarte. Na Beta, página 1 e nenhuma categoria da Alfa. |
| 12  | Consultas atrasadas em 2,5 s e troca para a Beta antes da resposta: nenhuma categoria da Alfa na Beta.                                           |
| 13  | Conta B (auditor): lista visível, sem "Nova categoria", "Editar" ou "Excluir".                                                                   |
| 14  | Rede cortada no navegador ao salvar (em vez de parar o backend): aviso de resultado incerto, dados mantidos, um único envio.                     |
| 15  | 320 px: lista, formulário e confirmação sem rolagem horizontal.                                                                                  |
| 16  | Console sem senhas, tokens ou cabeçalho `Authorization`.                                                                                         |

Os tempos das linhas 2 e 3 (SC-001) medidos pela automação não representam uma
pessoa, e os tempos do roteiro manual não foram anotados. O teto de 1.000
categorias e a recusa de ciclo pelo servidor são cobertos por testes com API
simulada.

## Regras importantes

- O token bearer de acesso (15 minutos) fica **somente em memória**. A sessão
  é restaurada ao recarregar a página e renovada um minuto antes de expirar por
  `POST /api/v1/auth/refresh`, usando o refresh token que o backend mantém em
  cookie `HttpOnly` ([ADR-014](decisions/ADR-014-sessao-renovavel-refresh-cookie.md)).
  O frontend nunca lê nem grava esse cookie, renova de forma serializada (token
  de uso único) e, depois de um `401`, renova uma vez e repete apenas
  consultas `GET`. A recusa da renovação encerra a sessão. A sessão tem
  validade absoluta de 30 dias.
- O backend é a autoridade de permissões e tenant. O frontend usa as permissões
  para orientar a interface, mas trata `401`, `403` e `404` sem revelar
  existência de dados de outra loja.
- Trocar de loja invalida consultas e formulários da anterior. Durante a troca,
  bloquear novas operações e descartar respostas pendentes do contexto anterior.
- Estoque usa unidades inteiras. Entrada e saída exigem quantidade positiva;
  ajuste usa diferença com sinal; motivo `other` exige observação. Não permitir
  repetição automática de uma mutação ambígua: numa nova tentativa do mesmo
  movimento, reutilizar a mesma chave e os mesmos dados.
- Exibir conflitos e validações `409`/`422`, indisponibilidade `503` e respeitar
  `Retry-After` no `429` de login.
- Não registrar tokens, credenciais ou cabeçalhos de autorização em logs.
- O estado compartilhado do app (sessão, loja ativa, permissões e dados das
  etapas seguintes) usa Redux Toolkit, com um store por sessão, somente em
  memória e sem persistência no navegador, conforme o
  [ADR-013](decisions/ADR-013-estado-frontend-redux.md). A troca de loja e o
  logout limpam os slices com dados da loja anterior.

## Pontos a resolver na preparação

1. **Categorias do produto:** a API documenta a substituição completa das
   associações, mas não uma consulta delas. Confirmar com o backend como
   recuperá-las antes de oferecer edição; não enviar uma lista parcial que
   apague associações existentes. O contrato e a implementação consultados
   expõem a substituição; a leitura segue pendente.
2. **Detalhe do produto:** não há `GET` individual no contrato. Definir
   navegação com base nas listagens paginadas ou registrar a necessidade de um
   endpoint, sem presumir sua existência.
3. **Acesso por perfil:** quem pode ajustar estoque pode não ter leitura de
   catálogo. O perfil `inventory_manager` não tem leitura de catálogo conforme
   o ADR-003; falta definir como localizar variantes sem essa permissão antes
   da entrega.
4. **Ambiente para o lojista:** confirmar como acessar o backend e criar a
   conta inicial; recuperação de senha por e-mail fora do ambiente local depende
   de provedor ainda não aprovado.

## Gate de entrega

Com uma conta autorizada, executar: **entrar → selecionar loja → criar
categoria → criar produto → criar variante → definir preço → registrar estoque
→ conferir saldo e histórico**. Repetir com perfil sem escrita e com duas lojas
para verificar permissões e troca de contexto. Registrar dificuldades observadas
e decidir as correções antes de iniciar a Parte 2.
