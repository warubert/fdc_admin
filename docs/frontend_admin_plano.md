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

| Etapa                   | Entrega                                                                                                                             | Aceite                                                                                            |
| ----------------------- | ----------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| 1. Preparação (concluída) | Confirmar acesso ao backend, bootstrap do lojista, CORS e ambiente local. Definir configuração de URL da API.                    | Login e chamadas autenticadas funcionam localmente.                                               |
| 2. Fundação (concluída) | Criar aplicação Next.js, React e TypeScript. Configurar rotas, cliente HTTP tipado a partir dos OpenAPI, testes e CI.                 | Aplicação inicia, compila e executa verificações.                                                 |
| 3. Identidade           | Login, sessão, logout e seletor de loja com permissões vindas de `/identity`.                                                       | Troca de loja atualiza identidade e limpa dados da loja anterior; sessão expirada volta ao login. |
| 4. Categorias           | Listagem paginada, criação e edição, incluindo categoria pai.                                                                       | Hierarquia e conflitos são tratados conforme a API.                                               |
| 5. Produtos e variantes | Listagem paginada, rascunho, edição, variantes com SKU e opções configuráveis; ativação e arquivamento.                             | Produto pode ser cadastrado gradualmente; estados e restrições são respeitados.                   |
| 6. Preços               | Consultar e definir preço por variante, sem usar ponto flutuante para transporte ou cálculo.                                        | Valor em BRL chega à API como string exata, com até duas casas decimais.                          |
| 7. Estoque              | Exibir saldo e histórico; registrar entrada, saída e ajuste com motivo.                                                             | Movimento usa chave de idempotência e saldo/histórico são atualizados após confirmação.           |
| 8. Validação            | Testes automatizados e sessão com lojista usando o backend local. Registrar problemas e corrigir somente os que bloquearem o fluxo. | Jornada completa e critérios de entrega aprovados.                                                |

Seguindo o ritmo do plano existente, cada etapa deve ser dividida em sessões de
30–60 minutos; a quantidade depende principalmente da integração e das lacunas
identificadas. Marcar uma etapa como concluída apenas após seu aceite.

## Preparação local

- Backend: repositório irmão `../fdc_backend`, escutando em
  `http://127.0.0.1:3000`; a API usa o prefixo `/api/v1`.
- Frontend: reservar `http://localhost:5173` como origem local. Configurar
  `NEXT_PUBLIC_API_BASE_URL=http://127.0.0.1:3000`, sem o prefixo `/api/v1`,
  e definir `CORS_ALLOWED_ORIGINS=http://localhost:5173` no backend.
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

## Regras importantes

- O token bearer ficará **em memória** nesta primeira versão; recarregar a
  página exigirá novo login. Não há refresh token no contrato atual.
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
