# Plano: Frontend Admin enxuto

> **Objetivo:** permitir que um lojista entre no painel, selecione sua loja e
> cadastre categoria, produto, variante, preço, estoque, custos e fotos,
> validando o fluxo antes da Parte 2 do backend. Desde a simplificação do
> modelo ([ADR-027](decisions/ADR-027-simplificacao-do-modelo.md), etapa 17),
> o escopo industrial (recursos, ficha técnica, custeio e produção) deixou de
> existir: o custo da peça vem dos materiais, da mão de obra, da máquina e da
> perda informados na própria variante, e o backend calcula o custo e a margem.
> Com a Parte 2 do backend entregue, as etapas 19 a 24 levam ao painel a
> publicação na vitrine, o frete, os pedidos e os indicadores de vendas, e a
> etapa 25, os cupons de desconto; a loja pública fica num repositório próprio (veja [Parte 2](#parte-2-loja-e-vendas)).

Este plano segue os contratos de [identidade](openapi-admin-identity.yaml),
[catálogo](openapi-admin-catalog.yaml), [estoque](openapi-admin-inventory.yaml),
[matérias-primas](openapi-admin-materials.yaml) e, desde a etapa 25,
[cupons](openapi-admin-promotions.yaml), e as mudanças descritas em
[Mudanças de API para o frontend Admin](frontend_simplificacao.md). Também
segue as diretrizes de [arquitetura](arquitetura_plano.md) e o
[relatório de saída da Parte 1](saida-parte-1-admin.md). O relatório informa
que o backend foi entregue, mas seu código não está neste workspace; a
integração real precisa ser confirmada no início.

## Escopo

- Login, logout e seleção de loja autorizada.
- Recuperação de senha: solicitação por e-mail e definição de nova senha com o
  token recebido (etapa 16).
- Categorias: listar, criar e editar; associá-las a produtos quando o contrato
  permitir fazê-lo sem perda de dados.
- Produtos e variantes: listar, criar e editar; ativar e arquivar com confirmação.
- Preço em BRL no produto, com preço próprio opcional na variante; o painel
  mostra o preço efetivo calculado pelo backend.
- Estoque por variante: saldo, histórico e definição da quantidade contada.
- Matérias-primas: categorias de material, materiais com unidade-base,
  conversões de unidade, custo unitário, saldo e movimentos.
- Custos da variante: materiais com quantidade por peça, mão de obra, máquina e
  perda; custo total e margem calculados pelo backend.
- Tom da cor: nas opções "Cor" da variante, bolinha escolhida na paleta ou em "Outro tom", valendo
  para todas as variantes do produto com a mesma cor; o nome aparece sempre e o tom é opcional
  ([ADR-040](decisions/ADR-040-tom-da-cor-nas-opcoes-da-variante.md)).
- Páginas da vitrine: "Mostrar no menu" escolhe entre o menu do topo e o rodapé da loja, e vale
  depois de publicar ([ADR-041](decisions/ADR-041-paginas-no-menu-da-loja.md)).
- Fotos da variante: envio, ordem (a primeira é a principal) e remoção.
- Equipe da loja: lista dos membros com papel e permissões, troca de papel,
  convite por e-mail e remoção (etapa 18).
- Cupons de desconto: listar, criar, editar e arquivar (etapa 25).
- Tratamento de permissões, erros, carregamento e listas vazias.

Ficam fora compras e recebimentos, clientes e notificações. Os cupons estavam
fora e entraram na etapa 25, por autorização de 29/12/2026. A vitrine,
o frete, os pedidos e os indicadores entram com a Parte 2 (etapas 19 a 24); o
checkout é da loja pública, fora deste repositório. Na equipe, ficam fora a listagem de convites pendentes, a
tela de aceite de convite, a transferência de propriedade e o histórico de
auditoria. Sem compras no painel, o custo unitário do
material é editado à mão; o próximo recebimento de compra o substitui. Também
ficam fora, porque o backend não os oferece mais desde o ADR-027: recursos
produtivos, ficha técnica e roteiro, custeio (estimado, padrão e real),
ordens de produção, disponibilidade de material e valorização do estoque.

## Etapas

| Etapa                                                 | Entrega                                                                                                                                                                                                                                                                                                                                                      | Aceite                                                                                                                                                                                                                               |
| ----------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1. Preparação (concluída)                             | Confirmar acesso ao backend, bootstrap do lojista, CORS e ambiente local. Definir configuração de URL da API.                                                                                                                                                                                                                                                | Login e chamadas autenticadas funcionam localmente.                                                                                                                                                                                  |
| 2. Fundação (concluída)                               | Criar aplicação Next.js, React e TypeScript. Configurar rotas, cliente HTTP tipado a partir dos OpenAPI, testes e CI.                                                                                                                                                                                                                                        | Aplicação inicia, compila e executa verificações.                                                                                                                                                                                    |
| 3. Identidade (concluída)                             | Login, sessão, logout e seletor de loja com permissões vindas de `/identity`.                                                                                                                                                                                                                                                                                | Troca de loja atualiza identidade e limpa dados da loja anterior; sessão expirada volta ao login.                                                                                                                                    |
| 3.1 Sessão renovável (concluída)                      | Restaurar a sessão ao recarregar e renovar o token antes de expirar pelo cookie HttpOnly de refresh (Ciclo 13 do backend, ADR-014).                                                                                                                                                                                                                          | Recarregar mantém sessão e loja ativa; logout, revogação ou recusa da renovação voltam ao login.                                                                                                                                     |
| 4. Categorias (concluída)                             | Listagem paginada, criação, edição e exclusão com confirmação, incluindo categoria pai (Clarifications de 15/12/2026).                                                                                                                                                                                                                                       | Hierarquia e conflitos são tratados conforme a API.                                                                                                                                                                                  |
| 5. Produtos e variantes (concluída)                   | Listagem paginada com filtro por estado, rascunho, edição, variantes com SKU e opções configuráveis; ativação, reativação e arquivamento; categorias do produto; limite de deslocamento na lista de categorias (correção da etapa 4).                                                                                                                        | Produto pode ser cadastrado gradualmente; estados e restrições são respeitados.                                                                                                                                                      |
| 5.1 Sincronização com o escopo industrial (concluída) | Trazer do backend os contratos e ADRs do escopo industrial, resolver a colisão de numeração do ADR-017 e regenerar os tipos. Aceitar o papel `production_manager` ("Gestor de produção"). Desde a etapa 17, o papel e os contratos industriais foram removidos (ADR-027).                                                                                    | Uma membership com `production_manager` entra no painel; contratos e tipos gerados estão em dia com o backend e são versionados juntos; testes, lint e build passam.                                                                 |
| 6. Preços (concluída)                                 | Consultar e definir preço por variante, sem usar ponto flutuante para transporte ou cálculo. Desde a etapa 17, o preço fica no produto e a variante tem preço próprio opcional, editados nos formulários do catálogo; a rota de preço da variante foi removida.                                                                                              | Valor em BRL chega à API como string exata, com até duas casas decimais; o preço efetivo vem do backend.                                                                                                                             |
| 7. Estoque (concluída)                                | Exibir saldo e histórico; registrar entrada, saída e ajuste com motivo. Desde a etapa 17, o painel define a quantidade contada (`PUT .../stock`) e o backend registra a diferença no histórico; os motivos da produção deixaram de existir.                                                                                                                  | Definição usa chave de idempotência e saldo/histórico são atualizados após confirmação.                                                                                                                                              |
| 8. Matérias-primas (concluída)                        | Categorias de material; materiais com unidade-base, ativação e inativação; conversões de unidade. Desde a etapa 17, o material tem custo unitário editável.                                                                                                                                                                                                  | Quantidades e fatores com até seis casas decimais chegam à API como strings exatas; conflitos de conversão em uso são exibidos.                                                                                                      |
| 9. Estoque de materiais (ajustada pelo ADR-027)       | Saldo, histórico e movimentos manuais na unidade escolhida; disponibilidade com as reservas ativas da produção. Desde a etapa 17, sem disponibilidade e sem custo nos movimentos (o custo fica no material).                                                                                                                                                 | Movimento usa chave de idempotência; motivos da produção aparecem no histórico, mas não no registro manual; disponibilidade negativa é exibida sem erro.                                                                             |
| 10. Recursos produtivos (removida pelo ADR-027)       | Funções, colaboradores, centros de trabalho e máquinas, com ativação e inativação; histórico de taxas, inclusão de taxa com vigência e cancelamento de taxa futura.                                                                                                                                                                                          | Dados de colaboradores só aparecem com `resources.employees.read`; taxas sobrepostas e recursos estrangeiros são tratados conforme a API.                                                                                            |
| 11. Ficha técnica e roteiro (removida pelo ADR-027)   | Na variante: versões da ficha, rascunho vazio, revisão ou cópia de outra variante; itens (material, quantidade, unidade e perda planejada) e operações (sequência, centro de trabalho, máquina, preparação e tempo por unidade); aprovação e obsolescência.                                                                                                  | Versão aprovada não é editável; a vigente é destacada; material ou recurso inativo é recusado com mensagem em português. Variante sem ficha continua vendável.                                                                       |
| 12. Custos e valorização (removida pelo ADR-027)      | Estoque valorizado (total, por variante e por material), valorização inicial e reavaliação; taxa de overhead por vigência; custo estimado com composição e pendências, fixação e histórico do custo padrão; resumo por produto com menor/maior custo e margem.                                                                                               | Custo e margem só aparecem com as permissões de custo; custo incompleto é exibido como tal, nunca como zero; custos unitários com seis casas e valores em BRL com duas, sem arredondamento no cliente.                               |
| 13. Produção (removida pelo ADR-027)                  | Ordens: rascunho, atualização da ficha, planejamento, disponibilidade de materiais, liberação com reserva, cancelamento; iniciar, pausar e retomar ordem e operações; apontamentos de consumo, perda, mão de obra, máquina e refugo com estorno; entregas de peças boas; conclusão e encerramento.                                                           | Toda mutação usa chave de idempotência e não é repetida automaticamente; transições inválidas e falta de material são exibidas conforme a API; a entrada de acabado aparece no estoque da variante.                                  |
| 14. Custo real e relatórios (removida pelo ADR-027)   | Custo real provisório ou congelado da ordem, variação padrão × real por componente, relatórios de custo por ordem e por variante e de produção por dia e variante.                                                                                                                                                                                           | Paginação limitada respeitada; relatórios exigem as permissões de custo e produção.                                                                                                                                                  |
| 15. Validação (concluída)                             | Testes automatizados e sessão com lojista usando o backend local, nas duas jornadas do gate de entrega. Registrar problemas e corrigir somente os que bloquearem o fluxo.                                                                                                                                                                                    | Jornadas completas e critérios de entrega aprovados.                                                                                                                                                                                 |
| 16. Recuperação de senha (concluída)                  | Na tela de login, link "Esqueci minha senha" para a página que pede o e-mail (`POST /auth/password-reset`); página de nova senha que recebe o token de 64 caracteres colado do e-mail (ou por `?token=`, se o backend passar a enviar link) e a nova senha com confirmação (`POST /auth/password-reset/confirm`). Localmente, o e-mail chega ao MailCatcher. | A solicitação sempre mostra a mesma mensagem, exista a conta ou não; `429` respeita `Retry-After`, `503` informa envio indisponível; token inválido ou expirado (`401`) pede nova solicitação; após `204`, volta ao login com aviso. |
| 17.0 Remoção das áreas extintas (concluída)           | Sincronizar `docs/` com o backend (ADR-027), remover recursos, ficha técnica, custeio, produção, valorização, disponibilidade, preço por variante e o papel `production_manager`, e regenerar os tipos.                                                                                                                                                      | Nenhuma rota, teste ou estilo das áreas removidas permanece; `api:generate` gera só identidade, catálogo, estoque e matérias-primas.                                                                                                 |
| 17.1 Custo unitário do material (concluída)           | Mostrar e editar o custo unitário do material (`PUT .../unit-cost`), com o aviso de que o próximo recebimento o substitui.                                                                                                                                                                                                                                   | Até seis casas, como texto exato; em branco remove o custo; só com `materials.manage`.                                                                                                                                               |
| 17.2 Produto e variante (concluída)                   | Descrição e preço no produto; nome e preço próprio na variante; preço efetivo e estoque na lista de variantes.                                                                                                                                                                                                                                               | `PUT` envia o corpo completo; recusas por variante ativa sem preço aparecem no campo.                                                                                                                                                |
| 17.3 Estoque como quantidade (concluída)              | Definir a quantidade contada com observação, mostrando a diferença; histórico do backend.                                                                                                                                                                                                                                                                    | `Idempotency-Key` reutilizada no reenvio; resposta repetida informa que nada mudou.                                                                                                                                                  |
| 17.4 Custos da variante (concluída)                   | Página de custos com resumo, materiais da ficha e aviso de material sem custo; edição da ficha inteira.                                                                                                                                                                                                                                                      | Custo e margem vêm do backend; sem `materials.read`, a ficha não oferece materiais novos.                                                                                                                                            |
| 17.5 Fotos da variante (concluída)                    | Página de fotos com envio, ordem, foto principal e remoção.                                                                                                                                                                                                                                                                                                  | Tipo e tamanho conferidos antes do envio; imagens baixadas com o token e liberadas ao sair.                                                                                                                                          |
| 17.6 Validação (concluída)                            | Roteiro no navegador com o backend local, nos papéis do painel e com troca de loja.                                                                                                                                                                                                                                                                          | Fluxos completos; problemas que bloqueiam corrigidos.                                                                                                                                                                                |
| 17.7 Documentação (concluída)                         | Plano, instruções do frontend e constituição alinhados ao modelo novo.                                                                                                                                                                                                                                                                                       | Links relativos de `docs/` conferidos.                                                                                                                                                                                               |
| 18. Equipe (concluída)                                | Área "Equipe": membros com e-mail, papel, proprietário e permissões; o proprietário troca papéis, convida por e-mail e remove membros ([spec](../specs/014-pagina-equipe/spec.md)).                                                                                                                                                                          | Ações só com `team.manage` e nunca sobre o proprietário; recusas documentadas com mensagem própria; troca de loja descarta a lista; validação manual com o backend local.                                                            |
| 19. Compatibilidade com a Parte 2 (concluída) | Sincronizar `docs/` com o backend (feito em 29/12/2026, `main` em `05abb96`); enviar `requires_height` no `PUT` do produto e oferecê-lo no formulário ("Pedir a altura no checkout"); rótulo "Venda" para o motivo `sale` no histórico do estoque; gerar os tipos de vitrine, frete e pedidos ([mudanças](frontend_simplificacao.md#parte-2-loja-e-vendas)). A ligação da venda ao pedido pela `reference` fica para a etapa 21, que cria a tela do pedido. | Salvar um produto preserva `requires_height`; o histórico mostra a venda; `api:generate` inclui os contratos novos; testes, lint e build passam. |
| 20. Publicação de produto e frete (concluída) | Na página do produto, estado na vitrine com publicar e retirar (`/admin/storefront/products/{id}/publish` e `unpublish`); lista dos produtos publicados. Área "Frete": dias de preparo e regiões por faixa de CEP com métodos, tarifa, frete grátis acima de um subtotal e prazo (`GET` e `PUT /admin/shipping/settings`). | Só produto `active` é publicável e a recusa aparece com mensagem própria; o `PUT` do frete envia a configuração inteira e faixas sobrepostas são mostradas no campo; ações só com `storefront.content.manage` e `shipping.manage`. |
| 21. Pedidos (concluída) | Lista com filtros (estado, atendimento, período, número e cliente), detalhe com itens, totais, endereço, expedição e eventos; confirmar, cancelar com motivo, expedir e acrescentar evento de rastreio; aviso de pedido novo ligado ao detalhe; no histórico do estoque, a venda liga ao pedido pela `reference`. | Pedido, pagamento e atendimento aparecem como estados separados e nenhum texto diz que o pedido foi pago; expedir e acrescentar evento usam `Idempotency-Key` reutilizada no reenvio; `409` e falta de saldo têm mensagem própria; ações só com `sales.orders.manage`. |
| 22. Vitrine (concluída) | Informações da loja e logo, homepage (seções e ordem), banners e imagem, páginas, coleções e ordem dos produtos, configurações públicas e domínios, com rascunho, publicação, agendamento e retirada. | Rascunho e versão publicada são distinguíveis; imagens conferidas antes do envio e baixadas com o token; configurações só com `storefront.settings.manage`. |
| 23. Indicadores de vendas (concluída) | Painel com período (até 366 dias): quantidade, total, ticket médio, pedidos por estado e produtos mais vendidos (`GET /admin/sales/metrics`). | Valores vêm do backend, sem cálculo no cliente; nenhum rótulo sugere dinheiro recebido; período vazio é exibido sem erro. |
| 24. Validação da Parte 2 (concluída) | Roteiro no navegador com o backend local e a loja pública: publicar, configurar frete, comprar na loja, operar o pedido no painel e conferir estoque, avisos e indicadores, nos papéis e com troca de loja. | Jornada completa da venda sem pagamento; problemas que bloqueiam corrigidos. |
| 25. Cupons (concluída) | Área "Cupons" (`/cupons`): lista com filtro por situação e paginação, criação, edição e arquivamento (`/admin/coupons`), com datas no fuso da loja. | Área só com `promotions.read` e alterações só com `promotions.manage`; valores e datas chegam exatos à API; código repetido é indicado no campo; cupom criado no painel é aceito na loja, conta o uso e, desativado, é recusado. |
| 26. Visão geral (concluída) | Página inicial com período (mês atual por padrão), vendas, faturamento, custos, lucro estimado, margem, gráficos por dia, peças mais vendidas, dia da semana e pedidos por estado (`GET /admin/sales/metrics`). | Faturamento é o valor vendido, não o recebido; peça sem custo é contada à parte; custo e lucro só para quem lê o catálogo (ADR-042); sem `sales.orders.read` nada é consultado. |

Seguindo o ritmo do plano existente, cada etapa deve ser dividida em sessões de
30–60 minutos; a quantidade depende principalmente da integração e das lacunas
identificadas. Marcar uma etapa como concluída apenas após seu aceite.

Em 18/12/2026, a etapa 5.1 foi concluída. Primeiro, o papel
`production_manager` passou a ser aceito, porque uma membership com esse papel
impedia a entrada no painel. Depois, os documentos de `docs` foram atualizados a
partir do backend (`main` em `a787e4f`): planos, arquitetura, relatório de
saída, contratos e ADRs. As diferenças eram só versões antigas no Admin, sem
conteúdo próprio a preservar. O ADR de estilos com Tailwind passou de ADR-017
para [ADR-024](decisions/ADR-024-estilos-frontend-tailwind.md), porque o
backend usou o 017 para o escopo industrial. Os tipos gerados de identidade,
catálogo e estoque foram regenerados; os dos contratos industriais entram no
`api:generate` na etapa que os usar. Testes, lint, formatação e build passaram.

A ordem priorizou colocar o produto à venda (preço e estoque) antes do escopo
industrial. As etapas 10 a 14 foram removidas pelo ADR-027 na etapa 17, e a 9
perdeu a disponibilidade e o custo nos movimentos; suas evidências ficam abaixo
como histórico.

## Parte 2: loja e vendas

A Parte 2 do backend ([plano](backend_parte_2_loja.md),
[relatório de saída](saida-parte-2-loja.md)) entregou as APIs da loja pública e
da operação das vendas, sem pagamento: todo pedido fica com
`payment_status = pending`. As mudanças de contrato estão em
[Mudanças de API para o frontend Admin](frontend_simplificacao.md#parte-2-loja-e-vendas).

A ordem das etapas 19 a 24 põe primeiro o que a loja precisa para vender: sem
produto publicado e regras de frete, a loja não tem o que oferecer, e sem a
tela de pedidos ninguém confirma, cancela ou expede uma compra. A vitrine
(etapa 22) é a maior área, com 51 rotas, e a loja funciona sem ela no começo;
os indicadores (etapa 23) vêm por último. A etapa 25 acrescentou depois a gestão
de cupons, que o backend já oferecia.

A loja pública (catálogo, conta do consumidor, carrinho, frete, checkout e
consulta do pedido, em [openapi-public-storefront.yaml](openapi-public-storefront.yaml))
fica num repositório próprio, como já acontece com o backend e o painel. Ela
tem outro público, outra identidade (token do consumidor por loja, sem cookie),
necessidade de SEO, renderização no servidor e cache, e não deve levar código
do painel ao site público. O [plano de arquitetura](arquitetura_plano.md)
sugere um monorepo com `frontend/apps/storefront`; a separação troca o
compartilhamento de poucas peças (geração de tipos, formatação de dinheiro)
por repositórios independentes. A loja pode começar em paralelo à etapa 21,
para que a etapa 24 teste a jornada de ponta a ponta.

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

### Estilos com Tailwind CSS

Em 15/12/2026, após a etapa 4, os estilos globais (`index.css` e `App.css`)
foram substituídos pelo Tailwind CSS v4, conforme o
[ADR-024](decisions/ADR-024-estilos-frontend-tailwind.md). Os tokens visuais
ficam em `@theme` no `src/app/globals.css`, e as combinações reutilizadas, em
módulos de estilos por domínio. A aparência e o comportamento foram mantidos.
Lint, formatação, os 560 testes e o build passaram, e as telas de login e 404
foram conferidas no Chromium headless. As telas autenticadas não foram
conferidas no navegador contra o backend local.

### Evidências da etapa 5

Especificação, plano e tarefas em
[`specs/003-produtos-variantes/`](../specs/003-produtos-variantes/). A etapa
inclui as categorias do produto (ADR-016) e a correção da lista de categorias
além do deslocamento máximo de 10.000 itens (história 7).

Em 15/12/2026 os gates da CI passaram em `frontend/`: `npm ci`, `lint`,
`format:check`, `npm test` (95 arquivos, 1.127 testes), `api:generate` sem
alterar os tipos gerados da árvore de trabalho e `build` (rotas `/produtos` e
`/produtos/[produtoId]`). O `git diff --exit-code -- src/api/generated` só passa
depois que os contratos v1.2.0 e os tipos regenerados forem versionados juntos.

Ajuste local de contrato: `docs/openapi-admin-identity.yaml` difere da `main` do
backend (commit `48566a5`) apenas na descrição de `POST /auth/login`, que na
origem aparece duplicada. A cópia do Admin mantém uma única descrição, igual à
correção ainda não versionada no backend (`fix/openapi-validacao-contratos`). Os
demais contratos e os ADRs compartilhados são idênticos aos da `main` do backend.
Em 23/12/2026, a cópia do Admin foi conferida com a `main` do backend (`e6e40c3`):
os arquivos estão idênticos, então a divergência deixou de existir.

Em 15/12/2026 o roteiro de
[`quickstart.md`](../specs/003-produtos-variantes/quickstart.md) foi executado
no Chromium, numa janela visível conduzida por automação, contra o `next dev`
em `http://localhost:5173` e o backend local em `http://localhost:3000`
(código do ciclo 15, base `fdc_admin_stage3` com a migration 0020 aplicada),
com as contas A e B da etapa 3. Resultado: 26 de 26 linhas passaram. Os dados
criados usam o sufixo `QA55404`; como produtos não são excluídos, ficaram
arquivados ou em rascunho. Uma execução anterior, interrompida porque o
backend em execução ainda não tinha o ciclo 15 (`GET` do produto respondia
405), deixou rascunhos com o sufixo `QA68264`.

| #   | Resultado                                                                                                                                                         |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Lista aberta; "Produtos" marcada na navegação.                                                                                                                    |
| 2   | Página própria do produto: Rascunho, slug `camiseta-basica-qa55404`, 0 variantes ativas, "Nenhuma variante cadastrada."                                           |
| 3   | Recarga e nova aba mostram o mesmo produto.                                                                                                                       |
| 3a  | "Bermuda" encontrada em rascunho após sair e entrar de novo; variante criada; produto Ativo.                                                                      |
| 4   | Slug repetido: erro no campo slug (`aria-invalid`), dados mantidos.                                                                                               |
| 5   | SKU exibido em maiúsculas; opções Tamanho M e Cor Azul; 1 variante ativa.                                                                                         |
| 6   | SKU repetido: mensagem no campo SKU.                                                                                                                              |
| 7   | "tamanho: m" e "COR: azul": mensagem de combinação repetida junto às opções.                                                                                      |
| 8   | Variante sem opções criada; dois nomes "Cor" bloqueados antes do envio (nenhuma requisição).                                                                      |
| 9   | Tamanho trocado para G; Cor Azul preservada (SC-004).                                                                                                             |
| 10  | Renomeado para "Camiseta básica lisa"; slug mantido.                                                                                                              |
| 11  | Produto sem variantes: orientação antecipada; ao confirmar, recusa com "Adicionar variante".                                                                      |
| 12  | Confirmação com o nome; estado Ativo.                                                                                                                             |
| 13  | Variante única arquivada com os avisos, sem ações na linha; arquivar a última ativa é recusado com "Arquive o produto antes".                                     |
| 14  | Arquivado → Reativar → Ativo.                                                                                                                                     |
| 15  | Duas categorias associadas, ordenadas por nome após recarregar.                                                                                                   |
| 16  | Uma removida mantendo a outra; depois "Nenhuma categoria associada.".                                                                                             |
| 17  | Filtro "Rascunho" mantido no endereço, após recarga e no "Voltar aos produtos".                                                                                   |
| 18  | `?pagina=abc&estado=xyz` volta à página 1 sem filtro; `?pagina=402` mostra o fim sem erro; id inválido e inexistente mostram "Este produto não está disponível.". |
| 19  | `/categorias?pagina=402` e `?pagina=999999`: aviso de fim, sem erro (história 7).                                                                                 |
| 20  | Com a edição alterada, o diálogo modal impede alcançar a troca de loja; fechá-lo pede o descarte. Na Beta, "Produtos" na página 1, sem dados da Alfa.             |
| 21  | Consulta do produto atrasada em 2,5 s e troca para a Beta antes da resposta: nenhum dado da Alfa.                                                                 |
| 22  | Conta B (auditor): lista e página do produto visíveis; só os botões de paginação, sem ações de escrita.                                                           |
| 23  | Rede cortada no navegador ao criar a variante: aviso de resultado incerto, dados mantidos, um único envio.                                                        |
| 24  | 320 px: lista, página do produto, formulário de variante e diálogo de categorias sem rolagem horizontal.                                                          |
| 25  | 42 linhas de console observadas, nenhuma com token, senha ou cabeçalho `Authorization`.                                                                           |

Desvios: a Loja Alfa tem as categorias "roupas" e "camisetas e regatas" (etapa
4), usadas nas linhas 15 e 16 no lugar de "Roupas" e "Camisetas". O tempo da
linha 5 (SC-001) não foi medido, porque a linha foi retomada depois de um ajuste
no script; tempos de automação também não representariam uma pessoa. O servidor
devolve as opções da variante em ordem alfabética. Ficam cobertos só por testes
com API simulada: código de conflito desconhecido, `404` de categoria removida
durante a edição das associações, teto de 1.000 categorias, `422` genérico da
lista e respostas fora do formato.

Aceite: em 18/12/2026, o lojista percorreu no navegador o roteiro manual
(cadastro gradual, variantes, estados, categorias do produto, navegação pelo
endereço, troca de loja, conta somente leitura, tela estreita e aparência com
Tailwind) e aprovou a etapa sem apontar problemas. Rede lenta, rede cortada e
console ficaram cobertos pela execução automatizada acima.

### Evidências da etapa 6

Especificação, plano e tarefas em
[`specs/004-precos-variantes/`](../specs/004-precos-variantes/). A tabela de
variantes da página do produto mostra o preço vigente em BRL ("R$ 129,90" ou
"Sem preço") e quem tem `catalog.products.write` define ou altera o preço de
variantes ativas num diálogo próprio. O texto digitado no formato brasileiro é
validado e normalizado por funções puras de texto (`frontend/src/pricing/domain`)
e chega ao `PUT /variants/{variant_id}/price` como string exata com até duas
casas, sem ponto flutuante; zero exige confirmação. O preço tem domínio
(`frontend/src/pricing/`) e slice `prices` próprios, separados de `variants`.

Em 18/12/2026 os gates da CI passaram em `frontend/`: `npm ci`, `lint`,
`format:check`, `npm test` (104 arquivos, 1.323 testes), `api:generate` sem
alterar os tipos gerados, `git ls-files --error-unmatch` dos três tipos gerados,
`git diff --exit-code -- src/api/generated` e `build` (rotas `/produtos` e
`/produtos/[produtoId]` inalteradas). Nenhum contrato, tipo gerado, migration ou
dependência mudou. Nenhum módulo de `frontend/src/pricing/` usa `Number`,
`parseFloat`, `parseInt`, `toFixed`, `Intl.NumberFormat` nem `console`.

O `.gitignore` da raiz foi verificado depois de `npm ci`, `npm test` e
`npm run build`: `git status --short` não lista `node_modules/`, `.vite/`,
`.vitest-cache/`, `.next/` nem `*.tsbuildinfo`, e `git ls-files -ci
--exclude-standard` sai vazio.

Decisão sobre `429`: o contrato do `PUT` de preço não documenta esse status; ele
e qualquer status não documentado viram resultado incerto (`unexpected`), sem
reenvio automático (`specs/004-precos-variantes/decisoes-autonomas.md`, D1).

Em 18/12/2026 o roteiro de
[`quickstart.md`](../specs/004-precos-variantes/quickstart.md) foi executado com
Playwright no Chrome headless, contra o `next dev` em `http://localhost:5173` e o
backend local em `http://localhost:3000`, com as contas A e B da etapa 3 (lojas
Alfa e Beta). Resultado: 13 de 13 linhas passaram. Os dados criados usam o
sufixo `QA61830` (produto em rascunho com duas variantes, uma arquivada); as
execuções anteriores, interrompidas no ajuste do roteiro, deixaram produtos com
os sufixos `QA66529` e `QA62337`.

| #   | Resultado                                                                                                                            |
| --- | ------------------------------------------------------------------------------------------------------------------------------------ |
| 1   | Coluna "Preço" entre "Opções" e "Estado"; variantes novas com "Sem preço" (não "R$ 0,00").                                           |
| 2   | "Definir preço" com `129,90`: corpo `{"amount":"129.90"}`, um único `PUT`, linha "R$ 129,90" e status "Preço salvo.".                |
| 3   | Após recarregar, "R$ 129,90".                                                                                                        |
| 4   | "Alterar preço" abre com `129,90`; `1.234,5` envia `{"amount":"1234.5"}` e a linha mostra "R$ 1.234,50".                             |
| 5   | `10,999`, `-5`, `abc`, vazio e `1,2,3` bloqueados com mensagem no campo (`aria-invalid`); nenhum `PUT`.                              |
| 6   | `0` pede confirmação "R$ 0,00"; "Voltar" mantém o valor sem envio; "Confirmar preço zero" envia `{"amount":"0"}`; linha "R$ 0,00".   |
| 7   | Fechar com valor alterado pede descarte; "Continuar editando" mantém o valor; com o diálogo aberto, a troca de loja não é acionável. |
| 8   | Variante arquivada mantém "R$ 0,00", sem ações.                                                                                      |
| 9   | Conta B (auditor): preços visíveis, nenhuma ação "Definir/Alterar preço".                                                            |
| 10  | Consultas de preço atrasadas em 3 s e troca para a Beta antes da resposta: nenhum SKU nem preço da Alfa na Beta.                     |
| 11  | `PUT` abortado pela rede: aviso de resultado incerto, valor `99,90` mantido, um único envio, preço da linha reconsultado.            |
| 12  | 320 px: tabela com a coluna "Preço" e o diálogo sem rolagem horizontal.                                                              |
| 13  | 21 linhas de console, nenhuma com token, senha ou cabeçalho `Authorization`.                                                         |

Defeito anterior encontrado e corrigido: depois de "Continuar editando" na
confirmação "Descartar alterações?", o foco ia para o `body` em vez de voltar ao
diálogo, e Esc e Tab deixavam de agir nele (também no diálogo de variante da
etapa 5). Causa: no Strict Mode do desenvolvimento, o efeito de montagem da
confirmação roda duas vezes; na segunda, guardava como destino o próprio botão
"Continuar editando", porque o controle de origem já estava `inert` e não recebia
o foco de volta. O `UnsavedChangesProvider` passou a guardar o elemento focado no
momento do pedido de confirmação e a devolver o foco só depois de remover o
`inert`. Há teste em Strict Mode, e o roteiro foi repetido com o Esc na linha 7:
13 de 13 linhas passaram (sufixo `QA62890`).

Aceite: em 18/12/2026, o lojista aprovou a etapa 6 com base no roteiro acima
(13 de 13 linhas, inclusive a repetição após a correção do foco), sem apontar
problemas.

### Evidências da etapa 7

Especificação, plano e tarefas em
[`specs/005-estoque-variantes/`](../specs/005-estoque-variantes/). A tabela de
variantes da página do produto ganhou a coluna "Estoque" (para quem tem
`inventory.stock.read`), com o saldo ("12 un.") e o link "Estoque". A página
`/produtos/[produtoId]/variantes/[varianteId]/estoque` mostra o SKU, o produto, o
saldo e o histórico paginado de movimentos (25 por página), inclusive
`production_output` e `production_output_reversal` ("Entrada da produção" e
"Estorno de entrada da produção"). Quem tem `inventory.stock.adjust` registra
entrada, saída ou ajuste (diferença com sinal) num diálogo, com motivo,
observação (obrigatória em "Outro") e, para quem também tem
`inventory.costs.read`, custo unitário opcional em entrada e ajuste positivo,
enviado como texto decimal exato com até seis casas.

Cada intenção de movimento gera uma chave de idempotência (UUID) uma única vez; a
nova tentativa com os mesmos dados reutiliza a chave e qualquer alteração gera
uma chave nova. O registro nunca é repetido automaticamente, inclusive após
`401`. Saldo e histórico são atualizados depois da confirmação do servidor (o
saldo vem de `balance_after`). O estoque tem domínio (`frontend/src/inventory/`)
e slice `stock` próprios; a variante da página de estoque é localizada na lista
paginada do produto (`locateVariant`), porque o contrato não tem consulta
individual de variante. O analisador do formato decimal brasileiro foi extraído
para `frontend/src/shared/domain/decimalInput.ts` e o preço passou a delegar a
ele sem alterar seus testes.

Gates da CI em `frontend/` (Node 24.13.1), executados na última rodada:
`npm ci`, `lint`, `format:check`, `npm test` (123 arquivos, 1.664 testes; antes
da etapa eram 104 arquivos e 1.325 testes), `api:generate` sem alterar os tipos
gerados, `git ls-files --error-unmatch` dos três tipos gerados,
`git diff --exit-code -- src/api/generated` e `build` (a rota
`/produtos/[produtoId]/variantes/[varianteId]/estoque` foi listada; `/produtos`
e `/produtos/[produtoId]` inalteradas). Nenhum contrato, tipo gerado, migration
ou dependência mudou. Nenhum módulo de `frontend/src/inventory/` nem
`decimalInput.ts` usa `console`, `Number(`, `parseFloat`, `parseInt`, `toFixed`
ou `Intl.NumberFormat`; as datas usam `Intl.DateTimeFormat` com o fuso
`America/Sao_Paulo`.

Decisões autônomas D1 a D17 em
[`decisoes-autonomas.md`](../specs/005-estoque-variantes/decisoes-autonomas.md).
As principais: o `409` do registro é um conflito genérico (não distingue saldo
insuficiente, estouro e chave reutilizada); no custo, um único ponto seguido de
três dígitos ("1.234", "0.125") é recusado com a orientação de usar vírgula; o
fuso da loja é uma constante única enquanto o contrato de identidade não o
expõe.

Em 18/12/2026 o roteiro de
[`quickstart.md`](../specs/005-estoque-variantes/quickstart.md) foi executado com
Playwright no Chrome headless, contra o `next dev` em `http://localhost:5173` e o
backend local em `http://localhost:3000`, com as contas A e B da etapa 3 (lojas
Alfa e Beta). Resultado: 17 de 17 linhas passaram. Os dados criados usam o
sufixo `QA70804` (produto em rascunho com duas variantes, uma arquivada); as
execuções anteriores deixaram produtos com os sufixos `QA73223`, `QA76772` e
`QA78262`.

| #   | Resultado                                                                                                                                     |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Coluna "Estoque" entre "Preço" e "Estado"; variantes novas com "0 un." e link "Estoque".                                                      |
| 2   | Página de estoque com SKU, produto, "Tamanho: M", "0 un." e "Nenhum movimento registrado.".                                                   |
| 3   | Entrada de 10, "Estoque inicial", custo `12,345678`: um `POST` com `Idempotency-Key` UUID e `"unit_cost":"12.345678"`; saldo "10 un.".        |
| 4   | Após recarregar, mesmo saldo e histórico.                                                                                                     |
| 5   | Saída de 50: `409` com a mensagem de conflito, dados mantidos, saldo e histórico inalterados.                                                 |
| 6   | Ajuste `-2`: "Saldo previsto: 8 un."; corpo com `quantity: -2`; saldo "8 un." e "−2" no topo.                                                 |
| 7   | "Outro" sem observação, `0`, `1,5`, `abc` e custo `0.125` bloqueados com mensagem no campo; nenhum `POST`.                                    |
| 8   | Campo de custo em Entrada, ausente em Saída e Ajuste negativo; o select só tem os sete motivos manuais.                                       |
| 9   | Resposta do `POST` perdida depois de gravado: aviso de resultado incerto; a nova tentativa usou a mesma chave e o mesmo corpo; um único "+1". |
| 10  | 30 movimentos: página 1 com 25, "Mais antigos" mostra 5 e some no fim, "Mais recentes" volta.                                                 |
| 11  | Sem movimento da produção na base; rótulos da produção cobertos por testes.                                                                   |
| 12  | Conta B (auditor): coluna, página e histórico visíveis; sem "Registrar movimento"; nenhum custo exibido.                                      |
| 13  | Consultas de estoque atrasadas em 3 s e troca para a Beta: volta a `/produtos`, sem SKU, saldo ou movimento da Alfa.                          |
| 14  | Variante arquivada: saldo e "Arquivada" na página de estoque, sem "Registrar movimento".                                                      |
| 15  | Id inválido, variante e produto inexistentes: "Esta variante não está disponível.".                                                           |
| 16  | 320 px: página do produto, página de estoque e diálogo sem rolagem horizontal.                                                                |
| 17  | 101 linhas de console, nenhuma com token, senha ou cabeçalho `Authorization`.                                                                 |

Na primeira execução, o backend em execução era um binário de 15/12 (ciclo
15), anterior ao estoque v1.3.0: a conta A não recebia `inventory.costs.read` e
o campo de custo ficava oculto. O backend foi reiniciado com a `main` atual
(`0584e12`), com as migrations 0021 a 0028 aplicadas na base `fdc_admin_stage3`,
e o roteiro foi repetido por inteiro: 17 de 17 linhas, com o custo unitário. A
linha 3 enviou `"unit_cost":"12.345678"`, a linha 7 recusou `0.125` com "Use
vírgula para separar as casas decimais." e a linha 8 mostrou o campo de custo
em Entrada e o escondeu em Saída e Ajuste negativo. Um ajuste de `+2` com custo
`1.234,5` enviou `"unit_cost":"1234.5"`, e a valorização da variante
(`GET /inventory/variants/{id}/valuation`) passou a `has_cost: true`. A linha 11
continua sem movimento da produção na base; os rótulos da produção ficam
cobertos por testes.

Defeito encontrado e corrigido: na linha 13, a conta A é `catalog_manager` na
Beta, sem leitura de estoque; a página de estoque mostrava "Você não tem
permissão para acessar esta área." em vez de voltar à lista, porque a saída após
a troca de loja ficava no componente desmontado pela verificação de permissão.
A saída passou para o componente externo (`useLeaveAfterTenantSwitch`), com
teste que troca para uma loja sem `inventory.stock.read`. Depois da correção,
`npm test` passou com 123 arquivos e 1.665 testes, e o roteiro foi repetido por
inteiro (17 de 17).

Aceite: em 18/12/2026, o lojista aprovou a etapa 7 com base no roteiro acima
(17 de 17 linhas com o backend da `main`, inclusive o custo unitário e a
correção da saída após a troca de loja), sem apontar problemas.

### Evidências da etapa 8

Especificação, plano e tarefas em
[`specs/006-materias-primas/`](../specs/006-materias-primas/). A área
"Materiais" tem três rotas: `/materiais` (lista paginada de 25, com filtro
"Todos/Ativos/Inativos" em `?pagina=N&estado=ativo|inativo` e criação de
material), `/materiais/[materialId]` (dados, edição de nome e categoria,
inativação e reativação com confirmação e a seção "Unidades e conversões") e
`/materiais/categorias` (listar, criar, renomear e excluir categorias de
material). A unidade-base é escolhida na criação (agrupada por dimensão), nunca
é enviada na edição e aparece como texto somente leitura. Os fatores de
conversão vêm do servidor como texto decimal exato e são exibidos por
manipulação de texto ("1 cm = 0,01 m", "1 kg = 1.000 g"); habilitar uma
unidade compatível envia só o código (`{"unit_code":"cm"}`), e remover uma
conversão em uso mostra a explicação do `409` mantendo a conversão. O domínio
`frontend/src/materials/` tem os slices `materialCategories` e `materials`,
limpos na troca de loja e no fim da sessão; a página do material volta a
`/materiais` após a troca de loja, inclusive quando a nova loja não tem
`materials.read`.

Ajuste do aceite: o contrato não aceita fatores do cliente e a etapa não
registra quantidades. O aceite "quantidades e fatores com até seis casas chegam à
API como strings exatas" se cumpre nesta etapa pela exibição exata dos fatores e
pelo analisador `parseMaterialQuantityInput` (formato brasileiro, até seis casas,
modos `positive` e `signed`, zero e ponto ambíguo recusados), coberto por testes e
sem uso em tela; o envio de quantidades fica para as etapas 9 e 11. Os tipos do
contrato de matérias-primas (v1.2.0, inalterado) passaram a ser gerados em
`src/api/generated/materials.ts`, versionados e verificados na CI e nas
instruções do frontend.

Gates da CI em `frontend/` (Node 24.13.1), última rodada: `npm ci` (conferido
com `--dry-run`, para não apagar `node_modules`), `lint`, `format:check`,
`npm test` (147 arquivos, 2.014 testes; antes da etapa eram 123 arquivos e 1.665
testes), `api:generate` sem alterar os tipos gerados (`materials.ts` idêntico por
`sha256sum`; `git diff` sem diferença nos três tipos já versionados),
`git ls-files --error-unmatch` dos quatro tipos e `build` (rotas `/materiais`,
`/materiais/categorias` e `/materiais/[materialId]` listadas). Nenhum contrato,
migration ou dependência mudou. Nenhum módulo de `frontend/src/materials/` usa
`console`, `Number(`, `parseFloat`, `parseInt`, `toFixed` ou `Intl.NumberFormat`.

Decisões autônomas D1 a D15 em
[`decisoes-autonomas.md`](../specs/006-materias-primas/decisoes-autonomas.md).
As principais: rótulos de unidade próprios em português (a dimensão vem da API);
zeros à direita do fator removidos só na exibição; teto de 1.000 categorias no
índice do formulário; `404` na edição do material recarrega índice e material;
a unidade-base é montada a partir do material (D16) e a lista de materiais
descarta o sinal de volta à lista (D17).

Em 18/12/2026 o roteiro de
[`quickstart.md`](../specs/006-materias-primas/quickstart.md) foi executado com
Playwright no Chrome headless, contra o `next dev` em `http://localhost:5173` e o
backend local da `main` (`e6e40c3`) em `http://localhost:3000`, com as contas A e B
da etapa 3 (lojas Alfa e Beta). Resultado: 19 de 19 linhas passaram. Os dados
criados usam o sufixo `QA81468`; a primeira execução, que encontrou os defeitos
abaixo, deixou dados com o sufixo `QA87354`.

| #   | Resultado                                                                                                                                 |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Item "Materiais" na navegação; lista exibida.                                                                                             |
| 2   | Sem categorias (resposta de categorias simulada vazia, porque a Alfa já tinha categorias): orientação com link e sem "Criar material".    |
| 3   | Três categorias criadas; nome repetido com outra caixa recusado junto ao campo, dados mantidos.                                           |
| 4   | Renomeação com `PUT {"name": ...}`.                                                                                                       |
| 5   | `POST` com `name`, `category_id` e `base_unit: "m"`; página do material com "1 m = 1 m" marcada "Unidade-base", sem "Remover".            |
| 6   | Só "Centímetro (cm)" oferecida; corpo `{"unit_code":"cm"}`; "1 cm = 0,01 m".                                                              |
| 7   | Material em kg com grama habilitada: "1 g = 0,001 kg".                                                                                    |
| 8   | Material em unidade: sem "Habilitar unidade"; "Não há outras unidades compatíveis com a unidade-base.".                                   |
| 9   | Remoção de cm com confirmação; `DELETE .../conversions/cm`; "Unidade removida.".                                                          |
| 10  | cm habilitada de novo; entrada de 150 cm pela API de estoque (`201`); remoção recusada com a mensagem de unidade em uso; cm permanece.    |
| 11  | Categoria com materiais recusada ("Só é possível excluir categorias sem materiais."); categoria vazia excluída.                           |
| 12  | Edição com `PUT {name, category_id}` sem `base_unit`; unidade-base só como texto.                                                         |
| 13  | Inativar e reativar com confirmação; filtro "Inativos" mostra o material.                                                                 |
| 14  | Recarga mantém material, conversões e filtro do endereço; id inválido (sem consulta) e inexistente: "Este material não está disponível.". |
| 15  | Conta B (auditor): lista, página com conversões e categorias, sem ações de escrita.                                                       |
| 16  | Conta A na Beta (`catalog_manager`, sem `materials.read`): sem "Materiais"; endereço direto com acesso negado e nenhuma consulta.         |
| 17  | Consultas de materiais atrasadas 3 s e troca para a Beta na página do material: volta a `/materiais`, sem dados da Alfa.                  |
| 18  | 320 px: lista, página do material carregada, diálogo de edição e categorias sem rolagem horizontal.                                       |
| 19  | 58 linhas de console, nenhuma com token, senha ou cabeçalho `Authorization`.                                                              |

Defeitos encontrados na primeira execução e corrigidos com teste antes da
segunda:

- **Unidade-base ausente da seção de conversões (linha 5).** O backend devolve em
  `conversions` só as unidades habilitadas, sem a base (consulta com
  `NOT is_base`), embora o contrato descreva a lista como "conversões
  permitidas". A seção passou a montar a linha da base a partir do `base_unit` do
  material, com fator 1 (ADR-007), sem duplicá-la se o servidor a incluir
  (`conversionRows`, D16). Vale alinhar a descrição do contrato com o backend.
- **Primeira página de material aberta pela lista voltava à lista (linha 15).** A
  seleção da loja no login emite a troca de loja, que liga o sinal de "voltar à
  lista"; a lista não o descartava, e a primeira página de detalhe aberta depois
  saía para `/materiais`. A lista de materiais passou a descartar o sinal (D17).
  **O mesmo defeito existe na página do produto** (e, por ela, na de estoque da
  variante), anterior a esta etapa: logo após entrar, abrir um produto pela lista
  volta a `/produtos` na primeira vez. Não foi corrigido aqui por estar fora do
  escopo da etapa 8.

Aceite: em 18/12/2026, o lojista aprovou a etapa 8 com base no roteiro acima
(19 de 19 linhas com o backend da `main`, inclusive as correções da unidade-base
na seção de conversões e do sinal de volta à lista), sem apontar problemas. O
defeito equivalente da página do produto ficou fora desta etapa; em 02/01/2027,
duas tentativas no navegador, com login novo, abriram o produto pela lista sem
voltar a `/produtos`.

### Evidências da etapa 9

> Etapa ajustada pelo ADR-027: a disponibilidade e o custo nos movimentos saíram na etapa 17. As evidências abaixo são o histórico.

Especificação, plano e tarefas em
[`specs/007-estoque-materiais/`](../specs/007-estoque-materiais/). A página
`/materiais/[materialId]/estoque`, aberta pela ação "Estoque" da página do
material (só com `inventory.stock.read`), mostra o saldo na unidade-base, a
disponibilidade (físico, reservado e disponível, com "Falta" quando negativo, e
as reservas ativas), o histórico paginado de 25 movimentos (com motivos de
compra e da produção e a equivalência na unidade-base) e o diálogo "Registrar
movimento" (entrada, saída ou ajuste, na unidade-base ou numa conversão
habilitada, quantidade de até seis casas como texto exato, sete motivos manuais,
observação e custo unitário opcional). Cada intenção usa uma `Idempotency-Key`
gerada uma vez e reutilizada só com o mesmo pedido normalizado; o envio nunca é
repetido sozinho, nem após `401`. O domínio `frontend/src/materialStock/` tem o
slice `materialStock`, limpo na troca de loja e no fim da sessão; a página volta
a `/materiais` após a troca de loja. A aritmética decimal usa `BigInt` escalado
(sem `Number`, `parseFloat`, `toFixed` nem `Intl.NumberFormat` em
`frontend/src/materialStock`). Decisões autônomas em
[`decisoes-autonomas.md`](../specs/007-estoque-materiais/decisoes-autonomas.md).

Gates em `frontend/` (`npm ci --dry-run`, `npm run lint`, `npm run format:check`,
`npm test` com 165 arquivos e 2.279 testes, `npm run api:generate` sem diferença
em `src/api/generated`, `npm run build` listando a rota
`/materiais/[materialId]/estoque`).

Em 18/12/2026 o roteiro de
[`quickstart.md`](../specs/007-estoque-materiais/quickstart.md) foi executado com
Playwright no Chrome headless, contra o `next dev` em `http://localhost:5173` e o
backend local da `main` (`e6e40c3`) em `http://localhost:3000`, com as contas A e B
da etapa 3 (lojas Alfa e Beta). Resultado: 19 de 19 linhas passaram. Os dados
criados usam o sufixo `QA96547`; as execuções anteriores, interrompidas no ajuste
do roteiro, deixaram dados com os sufixos `QA90946`, `QA90180` e `QA98317`. Antes da
execução, as senhas das duas contas foram redefinidas pelo fluxo de recuperação do
backend (MailCatcher local), porque o arquivo de credenciais fora do repositório se
perdeu num reinício da máquina.

| #   | Resultado                                                                                                                                                                                                                                            |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Link "Estoque" na página do material, para `/materiais/{id}/estoque`.                                                                                                                                                                                |
| 2   | Material sem movimentos: "0 m", "Nenhum movimento registrado.", disponibilidade com físico, reservado e disponível e "Nenhuma reserva ativa.".                                                                                                       |
| 3   | Entrada de 150 cm com custo `12,345678`: um `POST` com `Idempotency-Key` UUID e corpo `{"movement_type":"inbound","quantity":"150","unit_code":"cm","reason":"opening_stock","unit_cost":"12.345678"}`; saldo "1,5 m"; linha "+150 cm" e "= +1,5 m". |
| 4   | Após recarregar, mesmo saldo, histórico e disponibilidade.                                                                                                                                                                                           |
| 5   | Saída de 5 m: `409` com a mensagem de conflito, dados mantidos, um único `POST`, saldo inalterado.                                                                                                                                                   |
| 6   | Ajuste `-0,25` m: "Saldo previsto: 1,25 m"; corpo com `quantity: "-0.25"`; saldo "1,25 m".                                                                                                                                                           |
| 7   | `0`, `1,1234567`, `abc`, `1.234`, vazio e "Outro" sem observação bloqueados com mensagem no campo (`aria-invalid`); nenhum `POST`.                                                                                                                   |
| 8   | Custo em Entrada e Ajuste positivo, ausente em Saída e Ajuste negativo; o select só tem os sete motivos manuais.                                                                                                                                     |
| 9   | Resposta do `POST` perdida depois de gravado: aviso de resultado incerto; a nova tentativa usou a mesma chave e o mesmo corpo; um único "+1 m" (conferido também na base).                                                                           |
| 10  | 30 movimentos: página 1 com 25, "Mais antigos" mostra 5 e some no fim, "Mais recentes" volta.                                                                                                                                                        |
| 11  | Disponibilidade simulada com `available: "-2.5"`: "−2,5 m" com "Falta", reserva "Ordem de produção", aviso de lista truncada e nenhum alerta.                                                                                                        |
| 12  | Movimentos simulados de compra e produção: "Recebimento de compra", "Consumo da produção", "Perda da produção" e "Devolução da produção".                                                                                                            |
| 13  | Material inativo: saldo "5 un", histórico e o aviso de material inativo, sem "Registrar movimento".                                                                                                                                                  |
| 14  | Conta B (auditor): página e histórico visíveis, sem "Registrar movimento" e sem custo.                                                                                                                                                               |
| 15  | Conta A na Beta (`catalog_manager`, sem `materials.read`): sem "Materiais"; endereço direto com acesso negado e nenhuma consulta.                                                                                                                    |
| 16  | Consultas de materiais atrasadas 3 s e troca para a Beta na página de estoque: volta a `/materiais`, sem dados da Alfa.                                                                                                                              |
| 17  | Id inválido (sem consulta) e inexistente: "Este material não está disponível.".                                                                                                                                                                      |
| 18  | 320 px: página de estoque e diálogo sem rolagem horizontal.                                                                                                                                                                                          |
| 19  | 50 linhas de console, nenhuma com token, senha ou cabeçalho `Authorization`.                                                                                                                                                                         |

Aceite: em 18/12/2026, o lojista aprovou a etapa 9 com base no roteiro acima
(19 de 19 linhas com o backend da `main`), sem apontar problemas.

### Evidências da etapa 10

> Etapa removida pelo ADR-027 na etapa 17. As evidências abaixo são o histórico.

Especificação, plano e tarefas em
[`specs/008-recursos-produtivos/`](../specs/008-recursos-produtivos/). A área
"Recursos" (`/recursos`, com navegação interna só pelas permissões de leitura)
tem sete rotas: `/recursos` (leva à primeira entrada permitida),
`/recursos/centros`, `/recursos/centros/[centroId]`, `/recursos/maquinas`,
`/recursos/maquinas/[maquinaId]`, `/recursos/funcoes` e
`/recursos/colaboradores`. Centros e máquinas têm página própria, com taxa
vigente hoje (data UTC), histórico com fim e situação derivados, inclusão de taxa
e cancelamento de taxa futura; funções e colaboradores são editados por diálogos
na lista. A taxa de mão de obra e a taxa de máquina (depreciação, energia e
manutenção, com prévia "Total previsto" e total do servidor) só aparecem com
`resources.read` + `inventory.costs.read`; incluir e cancelar exigem também
`resources.manage`. Colaboradores só são consultados com
`resources.employees.read`. Cada intenção de inclusão de taxa usa uma
`Idempotency-Key` reutilizada só com o mesmo corpo; a taxa de máquina nunca envia
`hourly_rate`; o envio nunca é repetido sozinho, nem após `401`. O domínio
`frontend/src/resources/` tem os slices `workCenters`, `machines`,
`jobFunctions`, `employees` e `resourceRates`, limpos na troca de loja e no fim
da sessão; as páginas de centro e máquina voltam à lista após a troca. Valores de
taxa são texto decimal exato (soma por `addDecimalText`), sem `Number`,
`parseFloat`, `toFixed` nem `Intl.NumberFormat` em `frontend/src/resources`, e
sem `console` no domínio. Decisões autônomas (D1 a D20) em
[`decisoes-autonomas.md`](../specs/008-recursos-produtivos/decisoes-autonomas.md).

Gates em `frontend/` (Node 24.13.1, do `.nvmrc`), em 19/12/2026: `npm ci
--dry-run` sem erro; `npm run lint` sem problemas; `npm run format:check` sem
diferenças; `npm test` com 207 arquivos e 3.216 testes passando; `npm run
api:generate` regenera `src/api/generated/resources.ts` byte a byte e não altera
os quatro tipos anteriores; `git ls-files --error-unmatch` encontra os cinco
arquivos de tipos gerados (`resources.ts` com `git add -N`, sem commit, conforme
D3); `npm run build` lista as sete rotas `/recursos…`. Varredura de proibidos em
`frontend/src/resources` (fora de testes): nenhuma ocorrência de `console.`,
`Number(`, `parseFloat`, `parseInt`, `toFixed` ou `Intl.NumberFormat`; nenhum
endereço contém nome ou matrícula. Revisão de 320 px por inspeção: listas e
histórico usam as classes de tabela compartilhadas com cartões em tela estreita
(`data-label` em todas as células) e os diálogos usam o mesmo tamanho dos de
materiais.

Em 20/12/2026 o roteiro de
[`quickstart.md`](../specs/008-recursos-produtivos/quickstart.md) foi executado com
Playwright no Chrome headless, contra o `next dev` em `http://localhost:5173` e o
backend local da `main` (`e6e40c3`) em `http://localhost:3000`, na base dedicada
`fdc_admin_stage3`, com as contas A e B da etapa 3 (lojas Alfa e Beta). Resultado:
20 de 20 linhas passaram. Os dados criados usam o sufixo `QA96730`; a primeira
execução, interrompida por ajustes do próprio script (seletores e login da conta
de loja única), deixou dados com o sufixo `QA90017`. Antes da execução, as senhas
das duas contas foram redefinidas pelo fluxo de recuperação do backend
(MailCatcher local), porque o arquivo de credenciais fora do repositório tinha se
perdido.

| #   | Resultado                                                                                                                                                                  |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | "Recursos" leva a `/recursos/centros`, com as quatro entradas.                                                                                                             |
| 2   | `POST` com `name`, `code` e `description: null`; página do centro com "Sem taxa vigente" e "Nenhuma taxa registrada.".                                                     |
| 3   | Código repetido com outra caixa recusado junto ao campo (`aria-invalid`), dados mantidos.                                                                                  |
| 4   | Um `POST` com `Idempotency-Key` UUID e corpo `{"hourly_rate":"25.5","effective_from":"2026-12-01"}`; "R$ 25,50 por hora desde 01/12/2026".                                 |
| 5   | Taxa futura de 21/12: a primeira passa a "até 20/12/2026"; a segunda "Futura" com "Cancelar taxa".                                                                         |
| 6   | Início anterior recusado pelo servidor: "A nova taxa precisa começar depois do início da última taxa."; dados mantidos.                                                    |
| 7   | `POST .../labor-rates/{id}/cancel`; linha "Cancelada"; a primeira volta a "sem fim".                                                                                       |
| 8   | `1,1234567`, `abc`, `-1`, `1.234`, vazio e data vazia bloqueados no campo, nenhum `POST`; `0` aceito.                                                                      |
| 9   | Resposta do `POST` perdida depois de gravado: aviso de resultado incerto; "Tentar de novo" com a mesma chave e o mesmo corpo; uma única taxa de 23/12 (conferido na base). |
| 10  | Máquina criada; lista com o código do centro; filtro por centro no endereço (`?centro={id}`).                                                                              |
| 11  | "Total previsto: R$ 2,00 por hora"; corpo com os três componentes e sem `hourly_rate`; total exibido "R$ 2,00", devolvido pelo servidor.                                   |
| 12  | Centro inativado com confirmação; sem "Incluir taxa", com a explicação; orientação sem centro ativo; edição da máquina com o centro "(inativo)" salva.                     |
| 13  | Função criada; nome repetido recusado; inativada e reativada.                                                                                                              |
| 14  | Colaborador criado; matrícula repetida recusada; matrícula vazia enviada como `null` e exibida "—".                                                                        |
| 15  | Conta B (auditor): centros, máquinas, funções e taxas sem ações de escrita; sem "Colaboradores"; endereço direto sem `GET /employees`.                                     |
| 16  | Conta A na Beta (`catalog_manager`): sem "Recursos"; endereço direto com acesso negado e nenhuma consulta de recursos.                                                     |
| 17  | Consultas de recursos atrasadas 3 s e troca para a Beta na página do centro: volta a `/recursos/centros`, sem dados da Alfa.                                               |
| 18  | Id inválido (sem consulta) e inexistente: "Este recurso não está disponível.".                                                                                             |
| 19  | 320 px: listas, páginas de centro e máquina e diálogo de edição sem rolagem horizontal.                                                                                    |
| 20  | 64 linhas de console, nenhuma com senha, e-mail, cabeçalho `Authorization`, nome ou matrícula de colaborador.                                                              |

Observação: com a lista vazia, as telas repetem a ação de criar (ou a orientação
de pré-requisito) no cabeçalho e no estado vazio, como já acontece nas listas de
materiais e de centros. Não foi alterado aqui.

Aceite: em 20/12/2026, o lojista aprovou a etapa 10 com base no roteiro acima
(20 de 20 linhas com o backend da `main`), sem apontar problemas.

### Evidências da etapa 11

> Etapa removida pelo ADR-027 na etapa 17. As evidências abaixo são o histórico.

Especificação, plano e tarefas em
[`specs/009-ficha-tecnica-roteiro/`](../specs/009-ficha-tecnica-roteiro/). A
ficha técnica e o roteiro ficam em cada variante: a página do produto ganha a
coluna "Ficha técnica" (link "Ficha técnica de {SKU}", só com
`catalog.products.read` + `engineering.read`, sem consulta extra), e há duas
rotas novas:
`/produtos/[produtoId]/variantes/[varianteId]/ficha-tecnica` (variante, versão
vigente e lista de versões, 25 por página em `?pagina=N`) e
`/produtos/[produtoId]/variantes/[varianteId]/ficha-tecnica/[versaoId]` (itens e
operações da versão). Com `engineering.manage`: rascunho vazio, revisão de
qualquer versão da variante e cópia de qualquer versão de outra variante
(produto → variante → versão), cada intenção com uma `Idempotency-Key`
reutilizada só com o mesmo corpo; itens, operações e observação do rascunho
editados por diálogos que salvam na hora o conteúdo inteiro com o número de
edição lido (`PUT`); aprovar, tornar obsoleta a vigente e excluir o rascunho,
com confirmação. Aprovadas e obsoletas são somente leitura. `PUT` e aprovação
nunca são repetidos (recusa por edição desatualizada e resultado incerto
oferecem "Recarregar versão"); nenhuma escrita é repetida sozinha, nem após
`401`. Quantidades, perdas e tempos são texto decimal exato (entrada por
`parseDecimalInput`, exibição por `formatDecimalText`); a necessidade bruta e a
quantidade na unidade-base são sempre as do servidor. O domínio
`frontend/src/engineering/` tem os slices `specifications` e
`specificationReferences`, limpos na troca de loja e no fim da sessão; as duas
páginas voltam a `/produtos` após a troca. Autores das versões não são
exibidos. Decisões autônomas (D1 a D17) em
[`decisoes-autonomas.md`](../specs/009-ficha-tecnica-roteiro/decisoes-autonomas.md).

Gates em `frontend/` (Node 24.13.1, do `.nvmrc`), em 20/12/2026: `npm ci
--dry-run` sem erro; `npm run lint` sem problemas; `npm run format:check` sem
diferenças; `npm test` com 241 arquivos e 3.761 testes passando; `npm run
api:generate` regenera `src/api/generated/engineering.ts` byte a byte (mesmo
SHA-256 antes e depois) e não altera os cinco tipos anteriores; `git ls-files
--error-unmatch` encontra os seis arquivos de tipos gerados (`engineering.ts`
com `git add -N`, sem commit, como em `resources.ts`; por isso `git diff
--exit-code -- src/api/generated` mostra só esse arquivo como novo); `npm run
build` lista as rotas `.../variantes/[varianteId]/ficha-tecnica` e
`.../ficha-tecnica/[versaoId]`. Varredura de proibidos em
`frontend/src/engineering` (fora de testes): nenhuma ocorrência de `console.`,
`Number(`, `parseFloat`, `parseInt`, `toFixed` ou `Intl.NumberFormat`. Revisão
de 320 px por inspeção: versões, itens e operações usam as classes de tabela
compartilhadas com cartões em tela estreita (`data-label` em todas as células)
e os diálogos usam o tamanho dos de materiais.

Em 20/12/2026 o roteiro de
[`quickstart.md`](../specs/009-ficha-tecnica-roteiro/quickstart.md) foi executado com
Playwright no Chrome headless, contra o `next dev` em `http://localhost:5173` e o
backend local da `main` (`e6e40c3`) em `http://localhost:3000`, na base dedicada
`fdc_admin_stage3`, com as contas A e B da etapa 3 (lojas Alfa e Beta). Resultado:
24 de 24 linhas passaram. Os dados foram criados pela API com o sufixo `QA86082`; uma
primeira execução, interrompida por um seletor do próprio script, deixou dados com o
sufixo `QA78271`. Antes da execução, as senhas das duas contas foram redefinidas pelo
fluxo de recuperação do backend (MailCatcher local), porque o arquivo de credenciais
fora do repositório tinha se perdido. Mudanças "em outra aba" (inativação de material
e de centro, edição concorrente) foram feitas pela API durante o roteiro.

| #   | Resultado                                                                                                                                                                                                                   |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Página do produto com a coluna "Ficha técnica" e o link por variante; nenhuma requisição de engenharia.                                                                                                                     |
| 2   | Variante sem ficha: "Esta variante não tem ficha técnica vigente. Ela continua podendo ser vendida." e "Nenhuma versão cadastrada.".                                                                                        |
| 3   | Um `POST` com `Idempotency-Key` UUID e corpo `{"source_version_id":null,"notes":null}`; "Versão 1", "Rascunho criado.".                                                                                                     |
| 4   | `PUT` com `revision` 1 e item `{"quantity":"1.5","unit":"m","planned_loss_percent":"5"}`; necessidade bruta do servidor "1,575 m".                                                                                          |
| 5   | Material repetido recusado no campo ("Este material já está na ficha."); nenhum `PUT`.                                                                                                                                      |
| 6   | Segundo item e operação 10 com centro e máquina: dois `PUT`s, cada um com o conteúdo inteiro.                                                                                                                               |
| 7   | Trocar o centro limpou a máquina de outro centro; descarte confirmado, nada enviado.                                                                                                                                        |
| 8   | Quantidades `0`, `-1`, `1,1234567`, `abc`, perda `100`, sequência repetida e tempos 0/0 bloqueados no campo; nenhum `PUT`.                                                                                                  |
| 9   | Material inativado durante a edição: `409` `inactive_reference` com a mensagem no diálogo; dados digitados mantidos.                                                                                                        |
| 10  | Edição concorrente: "Esta versão foi alterada em outro lugar…" com "Recarregar versão", que mostrou o conteúdo atual.                                                                                                       |
| 11  | `POST .../approve` com `{"revision":5}`; "Aprovada — vigente", sem ações de edição e com a nota de imutabilidade.                                                                                                           |
| 12  | "Criar revisão": versão 2 "Rascunho", origem "Revisão", com os itens copiados.                                                                                                                                              |
| 13  | Centro inativado antes de aprovar: `409` `inactive_reference` com a mensagem; rascunho continua editável.                                                                                                                   |
| 14  | Centro reativado: versão 2 aprovada e vigente; versão 1 "Obsoleta" na lista.                                                                                                                                                |
| 15  | Cópia para a variante de outro produto: vigente no topo ("Versão 2 — Aprovada · Vigente"); cópia da versão obsoleta criada com origem "Cópia".                                                                              |
| 16  | Rascunho excluído com confirmação ("Rascunho excluído."); a criação seguinte recebeu o número 2.                                                                                                                            |
| 17  | Vigente tornada obsoleta: variante sem vigente, mensagem de variante vendável; estoque e preço da variante continuam acessíveis.                                                                                            |
| 18  | Resposta do `POST` de criação perdida depois de gravado: aviso de resultado incerto; "Tentar de novo" com a mesma chave e o mesmo corpo; uma única versão.                                                                  |
| 19  | Conta B (auditor): ficha e versão consultadas sem nenhuma ação de escrita.                                                                                                                                                  |
| 20  | Conta A na Beta (`catalog_manager`): endereço direto com acesso negado e nenhuma consulta de engenharia. A Beta não tem produtos, então a ausência da coluna foi coberta só pelos testes automatizados (`rolePermissions`). |
| 21  | Consultas de engenharia atrasadas 3 s e troca para a Beta na página da versão: volta a `/produtos`, sem dados da Alfa.                                                                                                      |
| 22  | Id inválido (sem consulta) e variante inexistente: "Esta variante não está disponível."; versão de outra variante: "Esta versão não está disponível.".                                                                      |
| 23  | 320 px: ficha, versão e diálogo de item sem rolagem horizontal.                                                                                                                                                             |
| 24  | 97 linhas de console, nenhuma com senha, e-mail, token ou cabeçalho `Authorization`.                                                                                                                                        |

Observação: no roteiro, a recusa por referência inativa exibiu a mensagem da API, em
inglês. A pedido do lojista (20/12/2026), o painel passou a exibir texto próprio:
"A ficha usa um material, centro de trabalho ou máquina inativo. Troque a referência ou reative o cadastro e tente de novo."
A mensagem da API não é mais guardada nem exibida; testes atualizados primeiro (decisão D19).
O roteiro foi repetido em seguida (sufixo `QA55894`): 24 de 24 linhas, com as linhas 9 e 13
exibindo o texto em português e nenhuma ocorrência da mensagem em inglês. Na mesma revisão, o
teste `ProductDetailScreen.specification.test.tsx` passou a usar portas falsas de preço, estoque e
categorias, porque fazia chamadas HTTP reais e falhava com o backend local no ar (D20). Gates
depois da mudança: `tsc` sem erros, `npm run lint` com saída 0 (oito avisos
`only-export-components` em `src/engineering/ui/testing/renderEngineering.tsx`, que não bloqueiam),
`format:check` sem diferenças, `npm test` com 241 arquivos e 3.760 testes passando e `npm run
build` com as duas rotas.

Aceite: em 20/12/2026, o lojista aprovou a etapa 11 com base no roteiro acima
(24 de 24 linhas com o backend da `main`), depois de pedir a mensagem de referência
inativa em português.

### Evidências da etapa 12

> Etapa removida pelo ADR-027 na etapa 17. As evidências abaixo são o histórico.

Especificação, plano e tarefas em
[`specs/010-custos-valorizacao/`](../specs/010-custos-valorizacao/). A área
"Custos" entra no menu com `costing.read` ou com `inventory.costs.read` +
`inventory.stock.read`, e a etapa traz cinco rotas novas: `/custos` (página
inicial), `/custos/estoque` (totais gerais da loja e lista só de materiais, com
filtro `?custo=com|sem`), `/custos/overhead` (taxa vigente, histórico, inclusão e
cancelamento de taxa futura),
`/produtos/[produtoId]/variantes/[varianteId]/custo` (estimativa com composição,
pendências, totais, preço, margens, padrão vigente e histórico) e
`.../custo/padroes/[padraoId]` (composição congelada). A página do produto ganha a
coluna "Custo" (link "Custo de {SKU}") e a seção "Custo do produto" (faixas,
contagens e margens), só com `catalog.products.read` + `costing.read`. As páginas
de estoque da variante e do material ganham a seção "Valorização" abaixo do
histórico de movimentos (saldo valorizado, histórico valorizado, "Valorizar
saldo" e "Reavaliar"), só com `inventory.stock.read` + `inventory.costs.read`;
as ações exigem também `inventory.stock.adjust`. Fixar custo padrão, incluir
taxa, valorizar saldo e reavaliar usam uma `Idempotency-Key` por intenção,
reutilizada só com o mesmo corpo; nenhuma escrita é repetida sozinha, nem após
`401`. Custos aparecem com seis casas e BRL com duas, só completando zeros e sem
arredondar; o cliente nunca soma nem recalcula custos, e custo ausente aparece
como "Indisponível" ou "Sem custo", nunca zero. Sem a permissão, nada de custo é
exibido nem consultado; os slices `variantCosts`, `overheadRates` e `valuations`
são limpos na troca de loja e no fim da sessão, e as páginas de custo da variante
voltam a `/produtos` após a troca. Autores (ids de usuário) e mensagens da API não
são exibidos. Decisões autônomas em
[`decisoes-autonomas.md`](../specs/010-custos-valorizacao/decisoes-autonomas.md).

Gates em `frontend/` (Node 24.13.1, do `.nvmrc`), em 23/12/2026: `npm ci` sem
erro; `npm run lint` sem problemas; `npm run format:check` sem diferenças; `npm
test` com 295 arquivos e 4.467 testes passando; `npm run api:generate` regenera
`src/api/generated/costing.ts` byte a byte (mesmo SHA-256 antes e depois) e não
altera os seis tipos anteriores; `git ls-files --error-unmatch` encontra os sete
arquivos de tipos gerados (`costing.ts` com `git add -N`, sem commit, como em
`engineering.ts`; por isso `git diff --exit-code -- src/api/generated` mostra só
esse arquivo como novo); `npm run build` lista `/custos`, `/custos/estoque`,
`/custos/overhead`, `.../variantes/[varianteId]/custo` e
`.../custo/padroes/[padraoId]`. Varredura de proibidos em `frontend/src/costing`,
`frontend/src/valuation` e `frontend/src/shared/domain/decimalDisplay.ts` (fora de
testes): nenhuma ocorrência de `console.`, `Number(`, `parseFloat`, `parseInt`,
`toFixed` ou `Intl.NumberFormat`, e nenhuma referência a custo real nem a
relatórios. Revisão de 320 px por inspeção: todas as tabelas usam a classe
compartilhada e `data-label` nas células.

Roteiro manual do [`quickstart.md`](../specs/010-custos-valorizacao/quickstart.md)
executado em 23/12/2026 com Playwright (Chrome) contra o backend local (`main`
em `e6e40c3`, base dedicada `fdc_admin_stage3`, sem bootstrap) e o Admin em
`next dev`, com duas contas de teste (A: dona da loja Alfa e `catalog_manager` da
Beta; B: `auditor` da Alfa) e dados semeados pela API com sufixo `QA74658`. Os 18
passos passaram, alguns na segunda execução depois de ajustes do próprio script:
coluna "Custo" e seção "Custo do produto"; custo de V1 incompleto com
pendências e "Indisponível"; "Fixar custo padrão" indisponível com motivo; taxa
de overhead 12,5 incluída, taxa com 7 casas recusada sem POST, taxa futura
incluída e cancelada e data passada recusada (`rate_before_today`); saldo de M2
valorizado em cm; custo de V1 completo com margem (R$ 87,087500); fixação com
duplo clique gerando um único POST; resposta perdida tratada como incerta, com
"Tentar de novo" reutilizando a mesma `Idempotency-Key` e um único padrão novo;
reavaliação com valor igual recusada e valor novo registrado (diferença de
−R$ 35,00); `/custos/estoque` com totais e filtro "Sem custo"; seção
"Valorização" no estoque de V1; auditor sem ações de escrita;
`catalog_manager` da Beta sem custos e sem consultas de custo; troca de loja com
resposta de custo atrasada voltando a `/produtos` sem dados da Alfa; 320 px sem
rolagem horizontal; console sem senha, e-mail, token ou `Authorization`. Os
passos 1–7 dependem do estado inicial dos dados e não se repetem com os mesmos
dados; na reexecução final após as correções, os passos 8 e 12–18 passaram de
novo. Os `404` no console são de `GET .../variants/:id/price` da variante sem
preço, e o `401` é o refresh sem cookie na tela de login (ambos esperados).

O roteiro encontrou três defeitos de interface, corrigidos: (1) a 1280 px os
cabeçalhos "Estoque", "Custo", "Estado" e "Ações" e o link "Custo" da tabela de
variantes quebravam no meio da palavra (nova classe
`TABLE_HEADER_NOWRAP_CLASS` e link sem quebra); (2) a 320 px a página de custo
da variante tinha 329 px de largura porque o `whitespace-nowrap` dos números era
herdado pelo rótulo do cartão ("Preparação (informativo, fora do custo)"), e
agora vale só a partir de `sm`; (3) as células de preço, estoque, ficha técnica e
custo da mesma linha repetiam `key={variant.id}` (aviso "two children with the
same key", existente desde as etapas anteriores e agravado pela nova coluna); as
keys foram removidas, com teste novo que falhava antes da correção.

Aceite: em 23/12/2026, o lojista aprovou a etapa 12 com base no roteiro acima
(18 de 18 passos com o backend da `main`) e nas correções de interface.

### Evidências da etapa 13

> Etapa removida pelo ADR-027 na etapa 17. As evidências abaixo são o histórico.

Especificação, plano e tarefas em
[`specs/011-producao/`](../specs/011-producao/). A área "Produção" entra no menu
com `production.read` e a etapa traz seis rotas novas: `/producao` (lista geral,
sem SKU, com filtros de estado e prazo), `/producao/[ordemId]` (resumo:
dados, pausas, materiais e operações do snapshot, disponibilidade, reservas e
ações por estado), `.../apontamentos` (cinco seções: consumo, perda, mão de
obra, máquina e refugo, com estorno), `.../materiais` (uso de materiais),
`.../entregas` (entregas, conclusão e encerramento) e
`/produtos/[produtoId]/variantes/[varianteId]/producao` (ordens da variante e
criação). A tabela de variantes do produto ganha a coluna "Produção" (link
"Produção de {SKU}"). Ações de escrita só com `production.manage`; o `auditor`
só lê. Colaboradores só são consultados com `resources.employees.read` e ficam
em estado local (sem a permissão, "Colaborador oculto" e sem formulário de mão
de obra); nomes de materiais, centros e máquinas vêm dos índices das etapas 8 a
11 e ids nunca aparecem como rótulo.

Idempotência conforme o clarify (a chave só existe onde o contrato a define):
`Idempotency-Key` na criação da ordem, nos apontamentos, nas entregas e nos
estornos, uma chave por intenção e reutilizada só com o mesmo pedido ("Tentar de
novo" após resultado incerto); as transições (planejar, liberar, cancelar,
iniciar, pausar, retomar, concluir, encerrar, ações de operação) não levam chave,
desabilitam o botão durante o envio e são idempotentes pelo estado no backend.
Nenhuma escrita é repetida sozinha, nem após `401`. Identificação da variante:
a ordem é criada pela variante e as páginas da ordem recebem `?produto&variante`;
o SKU só aparece quando a variante da URL é a da ordem, senão "Variante sem
identificação", e o catálogo nunca é varrido. Quantidades de material e horas
trafegam como texto decimal exato (até seis casas) e peças como inteiros; nenhum
custo é exibido. Os slices `productionOrders` e `productionRecords` são limpos na
troca de loja e no fim da sessão, e as páginas da ordem voltam a `/producao` (a
da variante, a `/produtos`). Decisões autônomas em
[`decisoes-autonomas.md`](../specs/011-producao/decisoes-autonomas.md).

Gates em `frontend/` (Node 24.13.1, do `.nvmrc`), em 23/12/2026: `npm ci` sem
erro; `npm run lint` sem problemas; `npm run format:check` sem diferenças; `npm
test` com 325 arquivos e 5.259 testes passando; `npm run api:generate` regenera
`src/api/generated/production.ts` byte a byte (mesmo SHA-256 antes e depois) e
não altera os sete tipos anteriores; `git ls-files --error-unmatch` encontra os
oito arquivos de tipos gerados (`production.ts` com `git add -N`, sem commit;
por isso `git diff --exit-code -- src/api/generated` mostra só esse arquivo como
novo); `npm run build` lista `/producao`, `/producao/[ordemId]`, `.../apontamentos`,
`.../materiais`, `.../entregas` e `.../variantes/[varianteId]/producao`. Varredura
de proibidos em `frontend/src/production` (fora de testes): nenhuma ocorrência de
`console.`, `Number(`, `parseFloat`, `parseInt`, `toFixed`, `Intl.NumberFormat` ou
`reports/output`. Revisão de 320 px: todas as tabelas usam a classe compartilhada
e `data-label` nas células.

Roteiro manual do [`quickstart.md`](../specs/011-producao/quickstart.md)
executado em 23/12/2026 com Playwright (Chrome) contra o backend local (`main`
em `e6e40c3`, base dedicada `fdc_admin_stage3`, sem bootstrap) e o Admin em
`next dev`, com duas contas de teste (A: dona da loja Alfa e `catalog_manager` da
Beta; B: `auditor` da Alfa) e dados semeados pela API com sufixo `QA25717`. Os 20
passos passaram na execução final: criação pela variante com `Idempotency-Key`;
edição com `stale_revision` mantendo o digitado; planejamento com materiais
(15,75) e operação (135 min); falta de material e `insufficient_availability` sem
reserva; liberação depois da entrada de estoque, com reservas; iniciar, pausar,
retomar e iniciar a operação; consumo em cm com `reason_required` e depois aceito
com motivo; perda; mão de obra e máquina (máquinas de outro centro nem são
oferecidas, então `machine_not_in_work_center` não é alcançável pela interface; a
data futura é recusada no formulário); refugo, estorno e `already_reversed` em
outra aba; falha de rede com "Tentar de novo" reutilizando a mesma
`Idempotency-Key` e um único registro; uso de materiais com o excedente;
entrega de 4 peças com "Entrada da produção" no estoque da variante; estorno e
nova entrega; `operations_not_completed`; conclusão com motivo e encerramento
com nota (reservas liberadas, sem ações); `auditor` sem ações de escrita;
`catalog_manager` da Beta sem a área e sem requisições de produção; troca de
loja com consulta lenta sem dados da Alfa; 320 px sem rolagem horizontal; console
sem senha, e-mail, token ou `Authorization`. Numa execução anterior, em dados
reaproveitados, o passo 5 não mostrou falta (o saldo de M1 já cobria a
necessidade) e os passos 11 e 16 falharam por corridas do próprio script; foram
corrigidos no script e repetidos com dados novos, sem defeito de interface.

Aceite: em 23/12/2026, o lojista aprovou a etapa 13 com base no roteiro acima
(20 de 20 passos com o backend da `main`) e nos gates automatizados.

### Evidências da etapa 14

> Etapa removida pelo ADR-027 na etapa 17. As evidências abaixo são o histórico.

Especificação, plano e tarefas em
[`specs/012-custo-real-relatorios/`](../specs/012-custo-real-relatorios/). A
etapa só consulta e traz quatro rotas novas: `/producao/[ordemId]/custo` (custo
real provisório ou congelado, com composição, pendências e linhas, e a variação
padrão × real por componente), `/custos/relatorios/ordens`,
`/custos/relatorios/variantes` e `/producao/relatorio` (peças boas e refugadas
por dia UTC e variante). Custo, variação e relatórios de custo exigem
`costing.read` e `production.read`; o relatório de produção, só
`production.read`; o nome do colaborador, `resources.employees.read`. Sem a
permissão nenhuma requisição é feita.

Decisões do clarify (23/12/2026): os relatórios trazem só o id da variante, então
as linhas mostram "Variante sem identificação" e o SKU aparece apenas para a
variante do contexto (`?produto&variante`), a partir de "Relatórios desta
variante" nas ordens da variante, sem varrer o catálogo; o relatório por
variante não aceita filtro e detalha por "Ver ordens"; o custo real fica na
subpágina "Custo" da ordem; cada relatório fica na sua área. Período padrão de
30 dias e máximo de 366, 50 linhas por página; valores em texto exato, sem
cálculo no cliente. Os slices novos são limpos na troca de loja e no fim da
sessão. Decisões autônomas em
[`decisoes-autonomas.md`](../specs/012-custo-real-relatorios/decisoes-autonomas.md).

Gates em `frontend/` (Node 24.13.1), em 23/12/2026: `npm ci` sem
erro; `npm run lint` com saída 0; `npm run format:check` sem diferenças; `npm
test` com 355 arquivos e 5.559 testes passando; `npm run api:generate` não
altera nenhum tipo gerado; `git ls-files --error-unmatch` encontra os oito
arquivos de tipos e `git diff --exit-code -- src/api/generated` não mostra
diferenças; `npm run build` lista as quatro rotas novas. Varredura de proibidos
(`console.`, `Number(`, `parseFloat`, `parseInt`, `toFixed`,
`Intl.NumberFormat`) nos módulos novos e alterados, fora de testes: nenhuma
ocorrência. Revisão de 320 px: tabelas com a classe compartilhada e
`data-label`, sem rolagem horizontal no navegador.

Roteiro manual do
[`quickstart.md`](../specs/012-custo-real-relatorios/quickstart.md) executado em
23/12/2026 com Playwright (Chrome) contra o backend local (`main` em `e6e40c3`,
base dedicada `fdc_admin_stage3`, sem bootstrap) e o Admin em `next dev`, com as
contas A (dona da Alfa e `catalog_manager` da Beta) e B (`auditor` da Alfa),
reaproveitando as ordens encerradas da etapa 13 e semeando pela API uma ordem em
andamento (com máquina sem taxa) e um rascunho. Os 13 passos passaram, depois de
uma correção na interface: a taxa das linhas de material aparecia como
"Indisponível" e passou a "—" (material não tem taxa horária).

O roteiro foi repetido no mesmo dia, depois dessa correção e da correção da
página além do total (T065), no mesmo ambiente e com as mesmas contas, e todos
os 13 passos passaram (37 verificações, com os valores esperados lidos da API):
custo congelado da ordem 2 com componentes, custo por peça (R$ 116,837500) e
linhas idênticos à API e o colaborador pelo nome; variação com 140,56 % e
132,34 %, "Sem percentual" nos componentes de padrão zero e link para o padrão
congelado; ordem em andamento provisória e incompleta, com a pendência da
máquina sem taxa pelo nome e data; rascunho "ainda não foi iniciada"; ordem
aberta pela lista geral sem identificação da variante e sem link do padrão;
relatório por ordem com período padrão de 2026-11-24 a 2026-12-23 e `limit=50`,
366 dias aceitos e 367 dias ou período invertido recusados sem requisição;
relatório por variante sem `variant_id`, "Ver ordens" filtrando o relatório por
ordem e a linha da variante destacada quando aberta pela variante; relatório de
produção indo de 8 para 9 peças boas no dia após uma entrega e voltando a 8 após
o estorno, sem valores em R$; `auditor` vendo custo real e os três relatórios
sem escritas; `catalog_manager` da Beta com as rotas negadas, sem cartões nem
área Produção e sem requisições de custo ou produção; troca de loja com
relatório lento sem dados da Alfa; nove telas a 320 px sem rolagem horizontal;
console sem senha, e-mail, token ou `Authorization`. Como a base tem só três
ordens encerradas, a paginação foi conferida no navegador inflando o `total` da
resposta para 120: "Página 1 de 3", "Próxima" com `offset=50` e `?pagina=9`
corrigida uma única vez para a página 3. A ordem em andamento ficou com uma
entrega de 1 peça e o seu estorno.

Aceite: em 23/12/2026, o lojista aprovou a etapa 14 com base no roteiro acima
(13 de 13 passos com o backend da `main`) e nos gates automatizados.

### Evidências da etapa 15

Especificação, roteiro e tarefas em
[`specs/013-validacao-gate-entrega/`](../specs/013-validacao-gate-entrega/); registro completo em
[`problemas.md`](../specs/013-validacao-gate-entrega/problemas.md) e decisões em
[`decisoes-autonomas.md`](../specs/013-validacao-gate-entrega/decisoes-autonomas.md). A etapa não
alterou código, rotas, dependências nem contratos.

Ambiente, em 23/12/2026: base nova `fdc_admin_stage15` no Postgres do Compose (migrations e
`bootstrap-owner`), backend na `main` em `e6e40c3`, Admin em `next dev`, Chrome via Playwright com
os roteiros fora do repositório. Contas: P (dona da "Loja Alfa" e, por SQL só nesta base,
`catalog_manager` da "Loja Beta"), Q (`auditor` da Alfa) e R (`catalog_manager` da Alfa), Q e R
pelo convite real com token no MailCatcher. Os dados de negócio foram criados só pela interface.

- **Venda (P, V1–V8)**: 8 de 8. Preço "R$ 89,90" (`"89.90"`), saldo 10 un., histórico com "Estoque
  inicial" e valorização "Sem custo" (não zero).
- **Fabricação (P, F1–F14)**: 14 de 14, com uma categoria de material como pré-requisito. Material
  com conversão cm → m, entrada de 100,005 m valendo R$ 123.462,95 (custo médio R$ 1.234,567772
  por m); estimativa completa e custo padrão de R$ 1.958,069241; margem −R$ 1.868,17
  (−2.078,05 %); ordem de 4 peças com reserva de 6,3 m, consumo, 1,25 h de mão de obra, entrega e
  encerramento; custo real congelado de R$ 7.845,905000 (R$ 1.961,476250 por peça), variação de
  R$ 13,628036 (0,17 %); entrada de acabado +4 (saldo 14 un., valor R$ 27.412,98). Todos os valores
  iguais aos da API.
- **Sem escrita (Q, Q1–Q5)**: 5 de 5. 31 endereços percorridos, com dados e custo visíveis (Colaboradores negado) e nenhuma ação de
  escrita; "Colaborador oculto"; criação de categoria e movimento pela API recusados com `403`, sem
  efeito.
- **Sem custo (R, R1–R3)**: 3 de 3. Só Visão geral, Categorias e Produtos; 27 endereços de estoque,
  ficha, custo, produção, materiais e recursos negados sem dados; nenhuma requisição de custo,
  estoque ou produção.
- **Duas lojas (P, T1–T4)**: 4 de 4. Troca para a Beta a partir de cinco telas carregadas, com
  "Trocando de loja…" e nenhum dado da Alfa; consulta da Alfa retida até depois da troca não
  apareceu; a categoria da Beta não aparece na Alfa.
- **Verificações transversais**: varredura de logs, resultados e requisições sem senha, e-mail das
  contas, segredo do backend, token ou `Authorization`; toda requisição cujo contrato pede
  `Idempotency-Key` a levou, sem chave repetida; nenhuma repetição automática de mutação. A
  renovação e a expiração de sessão e a mutação ambígua não foram provocadas (etapas 3.1, 7, 9 e 13) e não ocorreram.

Problemas: quatro, todos não bloqueantes e do painel (PB-001 a PB-004, no Ponto a resolver 9);
nenhum bloqueante. A pedido do lojista, o PB-001 foi corrigido depois da sessão, com TDD: a lista
de produtos passou a descartar o sinal de volta à lista, como as demais listas (teste em
`frontend/src/catalog/ui/ProductsScreen.tenantSwitch.test.tsx`). Depois da correção, a jornada de
Venda foi repetida no navegador com a conta de duas lojas e dados novos (sufixo `S15R`): os oito
passos passaram, e "Criar produto" ficou na página do produto com o aviso "Produto criado.". Os
valores conferidos com a API foram preço `"129.97"` (R$ 129,97), saldo 7 e um único movimento
"Estoque inicial", enviado com `Idempotency-Key`. Não houve credenciais no console.

Também a pedido do lojista, PB-002 a PB-004 foram corrigidos com TDD: "Pode ser liberada" só
aparece com a ordem planejada; a coluna "Taxa" do apontamento mostra "Com taxa vigente" em vez de
"—"; e a recusa da entrega do total com operação em andamento explica que essa entrega conclui a
ordem e manda concluir as operações na aba Resumo ("Concluir ordem" mantém a mensagem anterior).
Esses três itens foram cobertos pelos testes automatizados; o roteiro no navegador não foi
repetido para eles.

Gates em `frontend/` (Node 24.13.1), antes da sessão e depois das correções de PB-001 a PB-004:
`npm ci`, `npm run lint` e `npm run format:check` com saída 0; `npm test` com 355 arquivos e
5.559 testes passando antes e 5.564 depois; `npm run api:generate` sem alterar os tipos;
`git ls-files --error-unmatch` dos oito arquivos e `git diff --exit-code -- src/api/generated` sem
diferenças; `npm run build` com saída 0.

Aceite: em 23/12/2026, o lojista aprovou a etapa 15 com base nas jornadas acima (Venda 8/8,
Fabricação 14/14 e as três repetições), nas correções de PB-001 a PB-004 e nos gates automatizados.

### Evidências da etapa 16

Em 23/12/2026, na branch `feat/recuperacao-senha`, a recuperação de senha entrou no
painel com TDD. A tela de login ganhou o link "Esqueci minha senha", que abre
`/recuperar-senha`. Essa página pede o e-mail e mostra sempre a mesma confirmação.
Em seguida, `/redefinir-senha` recebe o token colado do e-mail, ou por `?token=`, e
retira o token do endereço logo após lê-lo. Também recebe a nova senha com
confirmação e, depois da troca, volta a `/login?aviso=senha-redefinida`.

O cliente valida o token (64 caracteres, sem os espaços da cópia) e a senha (de 12
a 1024 caracteres, iguais) antes de chamar a API. O `401` da confirmação vira "Token
inválido ou expirado" com o link "Solicitar novo token", e as senhas são limpas a
cada recusa. O `429` bloqueia o envio pelo `Retry-After` com contagem regressiva; o
contador do login foi extraído para `useRateLimitCountdown`. E-mail, token e senha
não passam pelo Redux: os dois thunks chamam o gateway e devolvem o resultado sem
despachar ações. O `401` da confirmação não aciona a renovação de sessão.

No navegador (Chrome headless, `next dev` e backend da `main` em `e6e40c3` com a base
`fdc_admin_stage15` e o MailCatcher), com a conta R, os 11 passos passaram: link do
login; confirmação genérica; token recebido no MailCatcher; mesma confirmação para
um e-mail inexistente; validação no cliente sem requisição; token pela URL
preenchido e retirado do endereço; volta ao login com "Senha redefinida. Entre com a
nova senha."; entrada com a nova senha; token reutilizado recusado com o link para
um novo; senhas limpas após a recusa; nenhum token ou senha no console nem nas URLs
da API. Pedir um token novo invalida o anterior.

Gates em `frontend/`: `npm run lint` e `npm run format:check` com saída 0, `tsc
--noEmit` sem erros, `npm test` com 360 arquivos e 5.612 testes passando e `npm run
build` com as rotas estáticas `/recuperar-senha` e `/redefinir-senha`.

Em 24/12/2026, com a `main` do backend em `8e51c97` (Ciclos 25 e 26), os documentos
compartilhados foram atualizados a partir do backend: contratos de estoque 1.4.0,
custeio 1.2.0 e produção 1.3.0, ADR-011 emendado, ADRs 025 e 026, relatório de saída
e plano do backend. Antes da cópia, as versões do Admin foram comparadas com as do
`e6e40c3` e estavam idênticas. O `api:generate` atualizou os tipos de custeio, estoque
e produção. Com isso, os pontos 7 e 8 foram fechados (ver "Pontos a resolver na
preparação"): o estoque valorizado e os três relatórios passaram a mostrar produto e
SKU, e o material pelo nome, a partir da própria resposta. Em
`/custos/estoque`, o filtro "Tipo" (`?tipo=variantes|materiais`) se soma ao de custo,
e a lista de materiais deixou de consultar o índice de materiais. Nos relatórios, os
links "Ver ordens" e "Ordem N" levam o produto e a variante da própria linha.

No navegador, com o backend em `8e51c97` e `ADMIN_APP_URL=http://localhost:5173`, a
base `fdc_admin_stage15` e o MailCatcher, os 15 passos passaram. Recuperação pelo
link, com a conta R: assunto "Redefinição de senha do FDC"; link com o token e o
token numa linha própria; texto em português sobre a validade de uma hora, o uso
único e a invalidação por um novo pedido; o link abre a tela com o token preenchido
e retirado do endereço; troca concluída e entrada com a nova senha; nada sensível no
console. Listas, com a conta P na Loja Alfa: no estoque valorizado, variantes com
produto e SKU (por exemplo "Camiseta S15 · CAM-S15-P", 14 un., R$ 27.412,98) e
materiais pelo nome ("Malha S15"); o filtro de variantes; o link para o estoque da
variante; a variante em cada linha do custo por ordem, do custo por variante e do
relatório de produção. As respostas reais dos quatro endpoints (16 linhas) conferem
com os contratos, sem divergências. No console aparecem só dois erros anteriores a
esta etapa: o `401` previsto da restauração de sessão no `/login` sem cookie e o
`404` do `favicon.ico`, que o painel não tem.

Gates em `frontend/` depois dessas mudanças: lint, formatação e `tsc` sem erros;
`npm test` com 360 arquivos e 5.632 testes passando; `npm run build` com saída 0.

Ainda em 24/12/2026, os dois roteiros de navegador foram repetidos no mesmo ambiente
local: os 11 passos da recuperação pela tela e os 15 do fechamento dos pontos 7 e 8
passaram, com as mesmas duas ressalvas de console.

Aceite: em 24/12/2026, o lojista aprovou a etapa 16 com base nos roteiros acima.

### Evidências da etapa 17

Em 27/12/2026, na branch `feat/simplificacao-remocao-areas`, o painel foi
refatorado para o modelo simplificado do backend
([ADR-027](decisions/ADR-027-simplificacao-do-modelo.md);
[Mudanças de API para o frontend Admin](frontend_simplificacao.md)), com TDD,
em um commit por etapa:

- **17.0 e 17.2** (juntas, porque regenerar os tipos quebra o build até os
  formulários se ajustarem): saíram os módulos, rotas, testes e estilos de
  recursos, ficha técnica, custeio, produção, valorização, disponibilidade de
  material e preço por variante, e o papel `production_manager`. O
  `api:generate` gera só identidade, catálogo, estoque e matérias-primas. O
  produto ganhou descrição e preço, e a variante, nome, preço próprio opcional,
  preço efetivo e estoque na lista.
- **17.3:** o estoque da variante passou a ser definido pela quantidade
  contada, com observação e diferença mostrada antes de salvar
  (`StockQuantityDialog`); a resposta repetida informa que nada mudou. O
  formulário de movimentos com motivo saiu da variante.
- **17.1:** custo unitário do material com até seis casas, "Atualizado em" e o
  aviso de que o próximo recebimento o substitui.
- **17.4:** página `/produtos/{id}/variantes/{id}/custo` com o resumo calculado
  pelo backend, os materiais da ficha, o aviso de material sem custo e a edição
  da ficha inteira.
- **17.5:** página `/produtos/{id}/variantes/{id}/fotos` com envio, ordem,
  foto principal e remoção. As imagens são baixadas com o token e exibidas por
  URL `blob:`, liberada ao remover a foto ou sair da página. Na lista de
  variantes, a coluna "Detalhes" leva aos custos e às fotos.

**Validação no navegador (17.6),** com Chromium headless pelo Playwright,
`next dev` e o backend da `main` em `8703666`, na base `fdc_admin_stage15`. O
backend em execução era anterior à simplificação e as migrações 29 a 34 não
estavam aplicadas (o startup não as aplica): o processo foi reiniciado e as
migrações aplicadas com `sqlx migrate run`. Para o papel `inventory_manager`, a
conta R recebeu essa membership na Loja Beta por SQL. Passaram:

- conta P (proprietário, Loja Alfa): produto com descrição e preço R$ 129,90;
  variante sem preço próprio ("R$ 129,90 · preço do produto") e outra com
  R$ 149,90; segunda variante sem opções recusada com a mensagem de opções
  repetidas; ativação; apagar o preço do produto recusado no campo;
  estoque de 0 para 12 un. com observação e o movimento "Contagem de
  inventário" no histórico; material com custo unitário R$ 2,50 por un; ficha
  com 1,5 un do material, mão de obra R$ 10,00, máquina R$ 2,35 e perda 10%,
  com custo total R$ 16,48 e margem R$ 113,42 (87,31%) vindos do backend;
  arquivo de texto recusado antes do envio; duas fotos PNG enviadas e
  exibidas; tornar a segunda principal, com a ordem mantida ao recarregar;
  remoção com confirmação;
- conta R como `catalog_manager` (Loja Alfa): sem coluna de estoque e sem a
  página de estoque; ficha salva sem a escolha de materiais novos, com a
  explicação da falta de `materials.read`; fotos com envio e remoção;
- conta Q (`auditor`): todas as páginas só para leitura, sem nenhum botão de
  ação;
- conta R como `inventory_manager` (Loja Beta): estoque de 0 para 7 un.;
  custos e fotos só para leitura; trocar para a Loja Alfa a partir da página de
  estoque da Beta leva a `/produtos` com os dados da Alfa;
- em 320 px, produto, custos e fotos sem rolagem horizontal, depois da correção
  do campo de envio de foto (commit `fix: campo de envio de foto cabe em 320
px`).

No console aparecem só o `401` previsto da restauração de sessão no `/login` e
requisições `204` que o Chromium registra como `ERR_ABORTED` depois de
recebê-las.

Gates em `frontend/`, na ordem do workflow: `npm ci`; lint, formatação e `tsc`
sem erros; `npm test` com 180 arquivos e 2.445 testes passando;
`api:generate` sem diferença nos quatro tipos gerados versionados; `npm run
build` com saída 0.

As etapas entraram na `main` pela PR #18, em 27/12/2026.

Depois do merge, o roteiro manual completo foi repetido no navegador (81 verificações, com
dados novos, nas contas P, Q e R e nas duas lojas). Ele achou um defeito: depois de salvar
um novo preço no produto, a lista de variantes mantinha o preço de venda antigo das variantes
sem preço próprio até a página ser recarregada. Agora salvar o produto recarrega as variantes
(teste em `ProductDetailScreen.prices.test.tsx`). As demais verificações passaram. Com
material sem custo, a ficha mostra "Não calculado" e o aviso; com todos custeados, o total e a
margem do backend.

Aceite: em 27/12/2026, o lojista aprovou a etapa 17 com base no roteiro acima.

### Evidências da etapa 18

Em 27/12/2026, com backend, MailCatcher e a base dedicada locais, o roteiro do
[quickstart](../specs/014-pagina-equipe/quickstart.md) passou no navegador (Chrome), com os
perfis proprietário da Loja Alfa (e gestor de catálogo da Loja Beta), auditor e gestor de
catálogo. O aceite do convite foi feito pela API, porque o painel não tem essa tela.

| Passo | Resultado                                                                                                                  |
| ----- | -------------------------------------------------------------------------------------------------------------------------- |
| 1     | Membros com papel, "Proprietário" e "(você)" na própria linha; as 16 permissões com nome em português.                     |
| 2     | Convite como gestor de estoque com a validade informada e e-mail no MailCatcher; e-mail de membro atual recusado no campo. |
| 3     | Convite aceito pela API (`204`); o novo membro apareceu ao recarregar.                                                     |
| 4     | Mudar o seletor não enviou nada; ao salvar, "Auditor" na lista e nas permissões.                                           |
| 5     | Cancelar não enviou; a remoção enviou um `DELETE`, tirou o membro da lista e levou o foco ao título.                       |
| 6     | Auditor vê a lista sem nenhuma ação.                                                                                       |
| 7     | Gestor de catálogo sem "Equipe" no menu; `/equipe` mostra acesso negado, sem consulta.                                     |
| 8     | Troca para a Beta com a página aberta: acesso negado e nenhum dado da Alfa; a volta recarrega a lista.                     |
| 9     | 360 px: lista com permissões e os três diálogos sem rolagem horizontal.                                                    |

Nenhum problema da etapa foi encontrado e nenhuma linha do console trouxe token ou senha. O
passo 8 não mostrou a equipe de uma segunda loja, porque nenhuma conta de validação tem
`team.read` em duas; essa recarga está coberta por teste automatizado. O membro de teste foi
removido ao final.

Gates em `frontend/`, numa cópia da árvore (para não derrubar o `next dev` em uso):
`npm ci`, lint, formatação, `npm test` (197 arquivos, 2.624 testes), `api:generate` sem
diferença e `npm run build`, todos sem erro.

### Evidências da etapa 19

Em 29/12/2026, com o backend local em `main` (`05abb96`, migrações até a 45) e a base
dedicada, o roteiro rodou no navegador (Chromium pelo Playwright), com o proprietário, o
gestor de catálogo e o auditor da Loja Alfa. A venda foi feita pela API pública e pela API
de pedidos, porque o painel ainda não tem essas telas.

| Passo | Resultado                                                                                                                 |
| ----- | ------------------------------------------------------------------------------------------------------------------------- |
| 1     | Novo produto: "Pedir a altura no checkout" vem marcada, com a explicação; desmarcada, a API gravou `requires_height: false`. |
| 2     | Edição: a caixa mostra o valor do produto (desmarcada); renomear sem tocá-la manteve `false` na API.                      |
| 3     | Pela API: variante, estoque 3, ativação, loja aberta, frete, publicação, carrinho, cotação e checkout sem altura (pedido `awaiting_payment`), confirmação e expedição. |
| 4     | Histórico do estoque: a saída de 1 aparece como "Venda", com saldo 2; nenhum "Outro motivo".                              |
| 5     | Gestor de catálogo marcou a caixa e a API gravou `true`.                                                                  |
| 6     | Auditor sem "Editar produto" e com "Venda" no histórico.                                                                  |

Nenhum problema foi encontrado e o navegador não registrou erro de página. A base de
validação ficou com a Loja Alfa aberta, frete para os CEPs 01000000 a 01999999, o produto
de teste publicado e um pedido expedido.

Gates em `frontend/`: `npm ci`, lint, formatação, `npm test` (206 arquivos, 2.722 testes),
`api:generate` sem diferença além dos três tipos novos e `npm run build`, todos sem erro.

### Evidências da etapa 20

Em 29/12/2026, com o backend local em `main` (`05abb96`) e a base dedicada, o
[roteiro](../specs/015-publicacao-frete/quickstart.md) rodou no navegador (Chromium pelo
Playwright), com o proprietário, o gestor de catálogo e o auditor da Loja Alfa e a troca para
a Loja Beta.

| Passo | Resultado |
| ----- | --------- |
| 1     | "Vitrine" e "Frete" aparecem no menu do proprietário. |
| 2     | Produto ativo: "Não publicado" → publicar → "Publicado e visível" com data e aviso; um único `POST …/publish`. |
| 3     | Lista com o produto no topo, "Ativo" e "Visível"; o link abre a página do produto. |
| 4     | Arquivado na própria página: "Publicado, mas oculto na loja" e, na lista, "Arquivado" e "Oculto"; reativado, voltou a "Publicado e visível". |
| 5     | Cancelar a retirada não enviou nada; confirmada, "Não publicado" e o produto saiu da lista. |
| 6     | Rascunho: "Só um produto ativo pode ser publicado.", sem botão. |
| 7     | Frete com o preparo e a região existente, CEPs como `00000-000` e tarifa em reais. |
| 8     | Região "Interior" com duas modalidades: um único `PUT` com a configuração inteira, "Frete salvo." e os mesmos valores ao recarregar. |
| 9     | Sobreposição por CEP de borda apontada nos campos das duas regiões, sem envio. Enviada direto à API, a mesma sobreposição recebe `422 shipping_regions_overlap`. |
| 10    | Prazo invertido, "1,234" e CEP com 7 dígitos: mensagens nos campos, foco no primeiro inválido, nada enviado. |
| 11    | Com alteração pendente, o menu e a troca de loja pedem o descarte; cancelar mantém o digitado; recarregar dispara o aviso do navegador. |
| 12    | Gestor de catálogo publicou e retirou; sem "Frete" no menu e `/frete` negado, sem consulta. |
| 13    | Auditor com "Vitrine" e "Frete"; seção sem botões; frete só leitura. |
| 14    | Na Loja Beta, nada da Alfa: lista vazia ou acesso negado, conforme o papel. |
| 15    | "Ver a vitrine", "Gerir a vitrine", "Ver o frete" e "Gerir o frete" na "Equipe". `storefront.settings.manage` segue sem rótulo até a etapa 22. |
| 16    | 360 px sem rolagem horizontal na página do produto, no diálogo, em "Vitrine" e em "Frete". |

Nenhum problema bloqueante foi encontrado e o navegador não registrou erro de página. Ao final,
o frete da Loja Alfa voltou aos CEPs 01000000 a 01999999 (preparo 1 dia, "Padrão" R$ 10,00 em 1
a 3 dias) e o produto de teste continua publicado.

Gates em `frontend/`: `npm ci`, lint, formatação, `npm test` (230 arquivos, 3.028 testes),
`api:generate` sem diferença e `npm run build`, todos sem erro.

### Evidências da etapa 21

Em 29/12/2026, com o backend local em `main` (`05abb96`) e a base dedicada, o
[roteiro](../specs/016-pedidos/quickstart.md) rodou no navegador (Chromium pelo Playwright), com o
proprietário, o gestor de clientes, o auditor e o gestor de catálogo e pedidos criados pela API
pública.

| Passo | Resultado |
| ----- | --------- |
| 1     | "Pedidos" no menu; lista na ordem do servidor, por criação decrescente, com pedido, pagamento "Pendente" e atendimento; nada afirma pagamento. |
| 2     | Filtros por estado, período e número no endereço, mantidos ao recarregar; data final anterior mostra erro e nada é consultado. |
| 3     | Pedido com cupom: itens, altura, totais (25,00 − 5,00 + 10,00 = 30,00), contato, endereço, frete e prazo iguais aos da compra. |
| 4     | Confirmar: "Confirmado" com data, sem prazo, pagamento "Pendente". |
| 5     | "Outro" sem observação não envia; com observação, "Cancelado" com motivo e observação. |
| 6     | Cancelado em outra aba: mensagem de transição não permitida e pedido atualizado. |
| 7     | Expedido com um único `POST …/shipment` com `Idempotency-Key`. |
| 8     | Evento sem rede e com a resposta perdida depois de gravada: reenvio com a mesma chave, sem duplicar. |
| 9     | Instante futuro recusado no campo; "Entregue" encerra a expedição. |
| 10    | Sem saldo: mensagem de falta de estoque e pedido inalterado. |
| 11    | No histórico do estoque, "Venda" liga ao pedido expedido. |
| 12    | Sino com contador; abrir o aviso de pedido novo leva ao detalhe e diminui o contador. |
| 13    | "Ver pedidos deste cliente" filtra só pelo identificador no endereço; o filtro é removível. |
| 14    | Gestor de clientes vê as ações e confirma. |
| 15    | Auditor lê pedidos e sino, sem botões de ação. |
| 16    | Gestor de catálogo sem "Pedidos" no menu e `/pedidos` negado; o papel também não lê o estoque. |
| 17    | Troca para a Loja Beta: lista sem filtros nem pedidos da Alfa, detalhe "Pedido não encontrado." e sino relido. |
| 18    | 360 px sem rolagem horizontal na lista, no detalhe, no diálogo e no sino. |

O navegador não registrou erro de página. Implementação e convergência levaram duas rodadas; a
primeira acrescentou a espera do `429` no sino (T063). As decisões estão em
[decisoes-autonomas.md](../specs/016-pedidos/decisoes-autonomas.md).

Gates em `frontend/`: `npm ci`, lint, formatação, `npm test` (256 arquivos, 3.291 testes),
`api:generate` sem diferença e `npm run build`, todos sem erro.

Pendências: commit, branch e PR; pedidos, contas e cupom de validação continuam na base dedicada;
o backend desempata pedidos do mesmo segundo por identificador, não pelo número.

### Evidências da etapa 22

Em 29/12/2026, com o backend local em `main` (`741c028`) e a base dedicada, o
[roteiro](../specs/017-vitrine/quickstart.md) rodou no navegador (Chromium pelo Playwright), com o
proprietário, o gestor de catálogo e o auditor.

| Passo | Resultado |
| ----- | --------- |
| 1     | "Vitrine" com as sete seções, a atual destacada; publicados como na etapa 20. |
| 2     | UF com 3 letras e link sem `https://` apontados no campo, sem envio; `.txt` e imagem > 5 MB recusados antes do envio; logo enviado, publicado e exibido; a edição seguinte ficou só no rascunho. |
| 3     | Endereço duplicado recusado no campo; publicada com endereço bloqueado; fim antes do início recusado; "Agendada" e "Fora do ar"; retirar, excluir e filtrar por situação. |
| 4     | Sem imagem, publicar e agendar indisponíveis; destino `www.x.com` recusado; imagem enviada, publicado, outro agendado, primeiro retirado. |
| 5     | Três produtos pelo seletor ("Já incluído" nos presentes), ordem arrastada com o mouse e mantida ao recarregar, publicada; produto arquivado marcado "Não aparece na loja" e reativado. |
| 6     | Publicar indisponível sem seções; quatro tipos acrescentados, ordem só por teclado, publicada; exclusão da coleção usada recusada. |
| 7     | Envio de banner sem rede: mensagem para conferir a lista, um único `POST`, nada reenviado ao voltar a rede. |
| 8     | Fechar e reabrir com confirmação; agendamento exibido no fuso escolhido (Recife e Manaus) e restaurado; domínio cadastrado e removido; esquema e `localhost` recusados no campo. |
| 9     | Gestor de catálogo edita e publica conteúdo; "Configurações" só em leitura. |
| 10    | Auditor sem nenhum botão de ação nem campo editável; imagens de rascunho visíveis. |
| 11    | Página alterada e troca para a Loja Beta: pedido de descarte; detalhe "Página não encontrada." e nada da Loja Alfa nas abas. |
| 12    | 360 px com toque: abas, listas, formulários e diálogos sem rolagem horizontal; ordem dos produtos arrastada com o dedo. |

O roteiro encontrou um problema, corrigido com teste: a imagem baixada ia como `Blob` no `payload`
de uma ação do Redux; a ação passou a levar só a URL de objeto. Depois da correção o console não
registrou erros. Implementação e convergência levaram duas rodadas; a primeira acrescentou os nomes
dos produtos destacados na homepage (T092) e a recusa `422` de domínio no campo (T093). As decisões
estão em [decisoes-autonomas.md](../specs/017-vitrine/decisoes-autonomas.md).

Gates em `frontend/`: `npm ci`, lint, formatação, `npm test` (304 arquivos, 3.601 testes),
`api:generate` sem diferença e `npm run build`, todos sem erro. Dependências novas:
`@dnd-kit/core`, `@dnd-kit/sortable` e `@dnd-kit/utilities`.

Pendências: commit, branch e PR; o conteúdo criado na validação continua na base dedicada (inclusive
três produtos publicados e um banner agendado).

### Evidências da etapa 23

Em 29/12/2026, com o backend local em `main` (`05abb96`) e a base dedicada `fdc_admin_stage15`, o
[roteiro](../specs/018-indicadores-vendas/quickstart.md) rodou no navegador (Chromium pelo
Playwright, painel em `next dev`), com o proprietário, o gestor de clientes, o auditor e o gestor de
catálogo. A massa eram os pedidos existentes da Loja Alfa e um pedido fictício de um segundo produto,
criado pela API pública e confirmado.

| Passo | Resultado |
| ----- | --------- |
| 1     | "Indicadores" logo após "Pedidos"; período dos últimos 30 dias no formulário e no endereço; linha "Período … · Fuso: America/Sao_Paulo". No `next dev` a consulta aparece duas vezes (StrictMode, como em "Pedidos"); o teste automatizado confirma uma só chamada. |
| 2     | Vendas, total, subtotal, descontos, frete e ticket médio iguais aos da resposta da API, em BRL. |
| 3     | Quatro estados com contagens e totais da API; 30 dias, um por linha; barra cheia no dia de maior total e vazias nos demais. |
| 4     | Ordem igual à da API; com 5 produtos, `produtos=5` no endereço e `top=5` na consulta; o nome leva à página do produto (depois da correção abaixo). |
| 5     | Janeiro de 2020: zeros, "Sem vendas no período", "Nenhuma venda no período.", quatro estados, 31 dias, "Nenhum produto vendido no período.", sem erro. |
| 6     | Data final anterior à inicial e 367 dias: erro no campo, sem consulta. |
| 7     | Nenhum termo proibido na página; só a negação do aviso. |
| 8     | Gestor de clientes vê o painel sem links de produto; auditor vê com links; gestor de catálogo sem o item no menu e com a falta de permissão no endereço, sem consulta. |
| 9     | Gestor de clientes, Alfa → Beta: os números da Alfa somem e a Beta aparece sem vendas. Proprietário, que na Beta é gestor de catálogo: falta de permissão, sem números da Alfa. |
| 10    | 360 px com 366 dias: sem rolagem horizontal da página nem das tabelas. |

O roteiro encontrou um problema, corrigido com teste (T043): depois de escolher a loja, o primeiro
link de produto aberto a partir do painel voltava para a lista (mesma causa do PB-001); a tela agora
limpa a marca de troca de loja. O console não registrou erros de página. Implementação e convergência
levaram duas rodadas. As decisões estão em
[decisoes-autonomas.md](../specs/018-indicadores-vendas/decisoes-autonomas.md).

Gates em `frontend/`: `npm ci`, lint, formatação, `npm test` (318 arquivos, 3.730 testes),
`api:generate` sem diferença e `npm run build`, todos sem erro. Nenhuma dependência nova nem contrato
alterado.

Pendências: commit, branch e PR; o pedido criado na validação (nº 12 da Loja Alfa) continua na base
dedicada.

### Evidências da etapa 24

Em 29/12/2026, com o backend local em `main` (`05abb96`), numa base nova (`fdc_admin_stage24`,
migrações, `bootstrap-owner`, convites pela "Equipe" e Loja Beta por SQL) e num bucket de fotos
próprio (`fdc-admin-stage24`), o
[roteiro](../specs/019-validacao-parte-2/contracts/roteiro-jornadas.md) rodou no navegador (Chromium
pelo Playwright, painel em `next dev`), com o proprietário nas duas lojas e com auditor, gestor de
catálogo, gestor de estoque e gestor de clientes. Na Loja Alfa, as jornadas do proprietário foram
conduzidas passo a passo; na Beta, por roteiros que consolidam os mesmos passos. A compra foi feita
pela API pública, com compradores fictícios.

| Passos | Resultado |
| ------ | --------- |
| V1–V10 | Jornada da Parte 1 numa loja vazia: categoria, produto, variantes (89,90 e 99,90), ativação, estoque com `Idempotency-Key`, material (R$ 12,345678 por m), ficha de custos (total 31,95; margem 57,95; 64,46%, iguais à API) e fotos ordenadas e removidas. |
| L0–L5 | Loja fechada responde 404; aberta, publicada e com frete (um `PUT`) pela interface; pedido 1 de 189,80 sem baixa do saldo; CEP fora das regiões recusado sem pedido. |
| L6–L10 | Aviso leva ao detalhe e zera o contador; detalhe igual à compra; confirmação com pagamento pendente; expedição com chave, saldo de 10 para 8 e uma saída "Venda" ligada ao pedido; "Em trânsito" e "Entregue" uma vez cada. |
| L11–L16 | Reserva impede nova compra; cancelamento com motivo libera a reserva sem mudar o saldo; cupom de 10% (desconto 8,99; total 90,91); expedição sem estoque recusada sem baixa; pedido legível com o produto retirado da vitrine. |
| L17 | 3 vendas, total 790,21, descontos 8,99, frete 30,00, ticket 263,40, estados e produtos iguais à API e à soma dos pedidos confirmados; os indicadores eram zero antes da jornada. |
| Papéis | Menus iguais a `/identity`; endereços sem permissão sem consulta à área; escritas proibidas com 403 e sem efeito. O auditor não tem ação de escrita; o gestor de catálogo fez V3–V6, custos sem materiais, fotos, publicação e conteúdo; o de estoque vê "Venda" sem ligação ao pedido; o de clientes operou dois pedidos (um entregue, um cancelado). |
| B1–B6 | Jornada completa na Beta (pedidos nº 1 e 2; 1 venda, 131,80). Troca de loja em 16 áreas com dados e com resposta retida, sem nada da Alfa; descarte confirmado em frete, informações da loja e nova página; o gestor de catálogo da Alfa vira gestor de estoque na Beta. |
| X1–X5 | Sem mutação repetida; nenhum texto afirma pagamento; 33 endereços e o sino a 360 px sem rolagem horizontal; no console, só as recusas esperadas e o 404 do favicon; registros sem credenciais. |

Nenhum problema bloqueante e nenhuma correção de código. Um não bloqueante (PB-001 desta etapa: o
painel não tem favicon), em
[`problemas.md`](../specs/019-validacao-parte-2/problemas.md). As decisões estão em
[decisoes-autonomas.md](../specs/019-validacao-parte-2/decisoes-autonomas.md).

Gates em `frontend/`, numa cópia da árvore, antes e depois da sessão: `npm ci`, lint, formatação,
`npm test` (318 arquivos, 3.730 testes), `api:generate` sem diferença e `npm run build`, todos sem
erro. Nenhuma dependência nova nem contrato alterado.

Segunda execução, também em 29/12/2026, em outra base nova (`fdc_admin_stage24b`, mesmo bucket): o
roteiro inteiro (V, L, papéis, B e X) rodou de novo por scripts, com o proprietário nas duas lojas e
com os quatro papéis, e todos os passos passaram, com os mesmos totais (Alfa: 3 vendas, 790,21; Beta: 1
venda, 131,80). Ela cobriu o que a primeira deixou incompleto: os scripts de L13–L16 e B4–B6, que só
tinham sido conferidos por sintaxe, foram executados; e o registro completo das requisições, que na
primeira se perdeu em parte na Alfa, mostrou 89 escritas sem repetição automática, com chaves de
idempotência distintas nas 18 de estoque, expedição e movimento de material. As verificações da CI não
foram repetidas nela, porque o código não mudou.

Pendências desta sessão, resolvidas depois: compra pela tela da loja pública e favicon (ver "Pontos
a resolver"). As bases
`fdc_admin_stage24` e `fdc_admin_stage24b` e o bucket `fdc-admin-stage24` permanecem, e o backend
local voltou à base `fdc_admin_stage15`.

Aceite: em 29/12/2026, o lojista aprovou a etapa 24 com base nas duas execuções acima.

### Evidências da etapa 25

Em 30/12/2026, a gestão de cupons entrou no painel, sem mudança no backend. O
módulo é `frontend/src/promotions/`, e os tipos vêm de
[openapi-admin-promotions.yaml](openapi-admin-promotions.yaml), agora no
`api:generate` e na CI.

Decisões:

- **Situação:** o backend guarda rascunho, ativo, inativo e arquivado.
  "Programado", "Vencido" e "Esgotado" são calculados na tela para cupons ativos,
  com o início incluído e o fim excluído, como no backend. O filtro usa a situação
  guardada; por isso, "Ativo" também traz os três, e a tela avisa.
- **Usos:** `redemption_count` não conta usos devolvidos; cancelar o pedido
  devolve o uso.
- **Edição:** o `PUT` substitui o cupom inteiro. O painel reenvia `priority`, que
  não aparece na tela, e mantém o instante exato da data que não foi alterada.
  Cupom arquivado é só leitura.
- **Fuso:** `/cupons` carrega as configurações da Vitrine. Quem não tem acesso a
  elas vê as datas no fuso de Brasília, com aviso. Se a consulta falhar, a lista
  abre com aviso, e o formulário fica bloqueado até "Tentar de novo".
- **Criação sem resposta:** o contrato não tem `Idempotency-Key`; o painel não
  repete o envio e pede para conferir a lista.
- **Textos:** o formulário informa que o desconto não vale sobre o frete e que o
  frete grátis é conferido depois do desconto.

Validação no Chromium com o backend local (`eef8c12`), 19 de 19 verificações:

- cupom de 10% criado só com o teclado; com o navegador no fuso de Tóquio, o
  início de 09:00 foi enviado como 09:00 de Brasília;
- na API pública da loja, o cupom descontou R$ 12,99 de R$ 129,90, e o painel
  mostrou "1" uso depois do pedido;
- com limite 1, apareceu "Esgotado" e a loja recusou o cupom; cancelado o pedido, o
  uso voltou;
- desativado, a loja recusou o cupom com `coupon_not_applicable`;
- código repetido, inclusive de cupom arquivado, foi indicado no campo;
- `auditor` só lê, e `catalog_manager` não vê a área;
- lista, criação, edição e confirmação sem rolagem horizontal a 360 px.

A compra foi feita pela API pública, e não pelas telas da loja. A troca de loja, a
falta de acesso à Vitrine e os erros 401, 429 e 503 foram verificados por testes
automatizados. Os 3.905 testes e os demais gates do
[AGENTS.md](../frontend/AGENTS.md) passaram.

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
- O estoque da variante usa unidades inteiras: o painel envia a quantidade
  contada (`PUT .../stock`, de zero em diante) e o backend registra a diferença
  no histórico. Nos materiais, entrada e saída exigem quantidade positiva,
  ajuste usa diferença com sinal e motivo `other` exige observação. Não permitir
  repetição automática de uma mutação ambígua: numa nova tentativa da mesma
  operação, reutilizar a mesma chave e os mesmos dados.
- Exibir conflitos e validações `409`/`422`, indisponibilidade `503` e respeitar
  `Retry-After` no `429` de login.
- Não registrar tokens, credenciais ou cabeçalhos de autorização em logs.
- Custo total, margem e preço efetivo são calculados pelo backend; o painel só
  os exibe. Material sem custo unitário aparece como pendência, nunca como zero,
  e margem sem preço aparece como "Não calculado".
- Valores em BRL têm duas casas; custos unitários, quantidades de material e
  fatores de conversão têm até seis; a perda tem até duas, de 0 a 100. Todos
  trafegam como strings decimais exatas e não passam por ponto flutuante.
- Movimentos não são editados: correções usam um novo movimento ou uma nova
  contagem.
- Fotos são baixadas com o token de acesso e exibidas por URL `blob:` local,
  liberada quando a foto sai da tela; o tipo (JPEG, PNG ou WebP) e o tamanho
  (até 5 MiB) são conferidos antes do envio, e o backend continua a autoridade.
- O estado compartilhado do app (sessão, loja ativa, permissões e dados das
  etapas seguintes) usa Redux Toolkit, com um store por sessão, somente em
  memória e sem persistência no navegador, conforme o
  [ADR-013](decisions/ADR-013-estado-frontend-redux.md). A troca de loja e o
  logout limpam os slices com dados da loja anterior.

> As regras de custo por permissão (`inventory.costs.read`, `costing.read`),
> de apontamentos e de dados de colaboradores valeram até a etapa 17, quando
> essas áreas foram removidas (ADR-027).

## Pontos a resolver na preparação

1. **Categorias do produto (resolvido):** o ciclo 15 do backend
   ([ADR-016](decisions/ADR-016-codigos-de-erro-refinados-e-categorias-do-produto.md),
   catálogo v1.2.0) expôs `GET /admin/catalog/products/{product_id}/categories`,
   com a lista completa e sem paginação, e documentou o `PUT` como substituição
   atômica. O frontend lê as associações antes de editar e envia sempre a lista
   completa.
2. **Detalhe do produto (resolvido):** o mesmo ciclo expôs
   `GET /admin/catalog/products/{product_id}`. Ele também passou a distinguir os
   conflitos de variante (`duplicate_sku` e `duplicate_variant_combination`).
3. **Acesso por perfil (resolvido):** o Ciclo 24 do backend (P1-112, emenda
   ao [ADR-003](decisions/ADR-003-autorizacao-equipe-auditoria.md)) deu
   `catalog.products.read` ao `inventory_manager`, sem `catalog.products.write`.
   Ele chega ao estoque pela página do produto e registra movimentos, sem ações
   de escrita do catálogo. O `procurement_manager` mantém
   `inventory.stock.adjust` só para recebimentos de compras e não tem leitura de
   catálogo nem de saldo, então não vê Produtos nem o estoque das variantes. O
   painel decide pelas permissões da sessão; os dois perfis têm testes em
   `frontend/src/inventory/ui/rolePermissions.test.tsx`.
4. **Leituras do gestor de produção (resolvido; papel removido pelo ADR-027
   na etapa 17):** o Ciclo 23 do backend
   (P1-111) deu ao `production_manager` leitura de catálogo, materiais e
   estoque (`catalog.products.read`, `materials.read` e `inventory.read`), sem
   escrita nesses contextos. Com isso ele escolhe variantes, materiais, centros
   e máquinas nas telas da etapa 11 (os testes da ficha técnica cobrem o papel
   em `frontend/src/engineering/ui/rolePermissions.test.tsx`). As respostas de
   ficha técnica e de produção continuam trazendo só identificadores; o painel
   mostra os nomes pelos índices de materiais e de recursos.
5. **Numeração de ADR (resolvido):** o ADR de estilos do Admin passou a ser o
   ADR-024, porque o backend usou o 017. Como o backend já reserva o ADR-013
   para o frontend (registrado no ADR-014 dele), deve também pular o 024 ao
   criar o próximo ADR.
6. **Custo unitário nas entradas manuais (resolvido para as etapas 7 e 9;
   substituído na etapa 17 pelo custo unitário do material):** desde o
   estoque v1.3.0, entradas e ajustes positivos aceitam `unit_cost` opcional,
   que exige também `inventory.costs.read`. A etapa 7 inclui o campo, só para
   quem tem `inventory.costs.read` e `inventory.stock.adjust`, apenas em entrada
   e ajuste positivo, como texto decimal exato com até seis casas. A etapa 9
   adota o mesmo critério para materiais (clarify de 18/12/2026): campo opcional
   "Custo unitário (R$ por {unidade})", por unidade escolhida, enviado como
   `unit_cost` em texto exato e omitido se vazio.
7. **Ambiente para o lojista (resolvido por ora, em 23/12/2026):** o lojista usa
   o ambiente local descrito em "Preparação local": backend em
   `http://localhost:3000`, painel em `http://localhost:5173` e MailCatcher como
   o sistema de e-mail (SMTP em `127.0.0.1:1025`, caixa em
   `http://localhost:1080`). A conta inicial é criada por `bootstrap-owner` numa
   base dedicada; as demais entram por convite, e a recuperação de senha usa o
   fluxo do backend. Os dois e-mails chegam ao MailCatcher, como nas validações
   das etapas 3 a 15. A recuperação de senha tem tela própria desde a etapa 16.
   O MailCatcher não entrega e-mail externo
   (ADR-002): staging e produção continuam sem envio até que um provedor real
   seja aprovado, e só então este ponto volta a ser tratado. Desde o Ciclo 26 do
   backend ([ADR-026](decisions/ADR-026-email-de-recuperacao-com-link-em-portugues.md)),
   com `ADMIN_APP_URL=http://localhost:5173`, o e-mail de recuperação vem em
   português, com o link `{ADMIN_APP_URL}/redefinir-senha?token=…` e o token
   numa linha própria. O link abre a tela da etapa 16 com o token preenchido
   (validado em 24/12/2026). O convite de equipe também está em português, sem
   link, porque o painel não tem tela de aceite de convite (a etapa 18 envia
   convites pelo painel, e o aceite continua fora dele).
8. **Identificação das variantes nas listas de custo e de produção (resolvido em
   24/12/2026; listas removidas pelo ADR-027 na etapa 17):** `GET /inventory/valuation` e os relatórios de custo e de produção
   traziam só o id da variante, e o catálogo não tem consulta de variante por id.
   Até então, `/custos/estoque` listava só os materiais (clarify de 21/12/2026), e
   os relatórios só identificavam a variante que vinha no endereço. O Ciclo 25 do
   backend ([ADR-025](decisions/ADR-025-identificacao-de-variantes-e-materiais-em-listas.md);
   estoque 1.4.0, custeio 1.2.0 e produção 1.3.0) passou a incluir em cada linha
   `sku`, `product_id` e `product_name` e, no estoque valorizado, também
   `material_name` e `base_unit`. Esses campos trazem os valores atuais do
   cadastro, que valem também para itens arquivados ou inativos. O painel
   regenerou os tipos e valida os campos de forma estrita: fora do contrato, a
   resposta é recusada inteira. Agora `/custos/estoque` lista variantes e
   materiais, com filtro de tipo, e os três relatórios mostram produto e SKU em
   cada linha, sem nenhuma consulta extra ao catálogo ou ao cadastro de materiais.

9. **Pendências da validação (etapa 15) — resolvidas:** nenhuma impedia as jornadas, e as
   quatro foram corrigidas em 23/12/2026 a pedido do lojista; detalhes em
   [`problemas.md`](../specs/013-validacao-gate-entrega/problemas.md).
   - PB-001 (corrigido em 23/12/2026, a pedido do lojista): com mais de uma loja, a primeira
     abertura de um produto voltava para a lista. A lista de produtos agora limpa a marca de troca
     de loja, como as demais listas.
   - PB-002 (corrigido em 23/12/2026): "Pode ser liberada" só aparece com a ordem planejada.
   - PB-003 (corrigido em 23/12/2026): a coluna "Taxa" mostra "Com taxa vigente" ou "Sem taxa
     vigente".
   - PB-004 (corrigido em 23/12/2026): a entrega do total recusada por operação em andamento tem
     mensagem própria.

10. **Pendências da validação da Parte 2 (etapa 24):** resolvidas.
    - Comprar pela tela da loja pública (resolvido em 30/12/2026): a validação da etapa 24 comprou
      pela API pública, porque a loja ainda não existia. Na etapa 9 da loja (repositório
      `fdc_storefront`, `specs/009-validacao/validacao.md`), a jornada foi refeita pelas duas telas,
      a 360 px e a 1300 px: publicar no painel, comprar na loja, confirmar, expedir e entregar no
      painel, e cancelar pela loja.
    - PB-001 da etapa 24 (corrigido em 01/01/2027): o painel não tinha favicon. Agora tem
      `favicon.ico` e `icon.svg` em `frontend/src/app/`, com a marca "f." que já aparece no topo. O
      logo da loja não foi usado porque o painel atende mais de uma loja.

11. **Razão social e CNPJ (resolvido em 29/12/2026):** o
    [ADR-037](decisions/ADR-037-ajustes-para-o-frontend-da-loja.md) do backend acrescentou
    `legal_name` e `cnpj` às informações da loja, e o `PUT` apaga do rascunho o que não for enviado.
    `/vitrine/informacoes` passou a ler, editar e enviar os dois. O CNPJ aceita o formato numérico e
    o alfanumérico, tem os dígitos verificadores conferidos e aparece com pontuação. No pedido, a
    mesma variante pode ocupar uma linha por altura; a tabela de itens já não dependia de
    `variant_id`, e um teste passou a garantir isso. O painel deve ser publicado depois do backend
    com as migrações 0046 e 0047.

12. **Topo da loja, faixa de aviso e mínimo do frete grátis (29/12/2026):** o
    [ADR-038](decisions/ADR-038-topo-aviso-e-frete-gratis-na-loja.md) do backend (PR #111)
    acrescentou a posição de banner `store_header` e o campo `announcement` nas informações da loja.
    - **Banners:** o painel lê, cria, edita e filtra a posição "Topo da loja", com a explicação no
      formulário. As seções da homepage continuam só com `home_hero` e `home_secondary`. A posição
      não tem rascunho: ao mudá-la num banner publicado ou agendado, o formulário avisa, antes de
      salvar, que a mudança vale na hora.
    - **Faixa de aviso:** `/vitrine/informacoes` tem o grupo "Faixa de aviso", com texto e link. O
      painel envia `announcement` em toda gravação, com o valor lido do rascunho; texto e link vazios
      enviam `null`. Mais de 120 caracteres, link inválido e link sem texto são recusados na tela.
    - **Frete:** a ajuda do mínimo para frete grátis explica a regra "maior ou igual" e o exemplo de
      400,01 para "mais de R$ 400,00". A API administrativa de frete não mudou.
    - **Ordem de publicação:** backend com a migração 0048, depois este painel, e só então o primeiro
      banner `store_header` ou a primeira faixa. Com o painel anterior, a lista de banners deixa de
      abrir e a faixa é apagada do rascunho a cada gravação.
    - Instagram fica adiado, e as telas da loja pública não fazem parte deste repositório.

13. **Frete pelo SuperFrete (30/12/2026):** o
    [ADR-039](decisions/ADR-039-frete-pelo-superfrete-com-tabela-de-reserva.md) do backend
    acrescentou a cotação pelo SuperFrete, com a tabela por região de reserva.
    - **Frete:** `/frete` ganhou a seção "SuperFrete": conectar, trocar o token, desconectar, ativar,
      CEP de origem e mínimo do frete grátis. Ela some quando a plataforma não está configurada.
    - **Produto:** o formulário edita peso e medidas do produto embalado e envia `package` em toda
      gravação; ausente, o backend apagaria as medidas.
    - **Ordem de publicação:** backend primeiro, depois este painel. O painel exige `package` na
      leitura do produto: com o backend anterior, a lista e a página do produto não abrem.
    - **CEP de origem:** o backend (PR #113) recusa com `carrier_origin_not_found` a origem que o
      SuperFrete não conhece. O painel aponta o campo do CEP e, ao colar o token, não culpa o token.
    - **Validação (30/12/2026):** no Chromium, com o backend local e o sandbox do SuperFrete:
      conectar, trocar, recusas, configurar, desconectar, medidas do produto, cotação na loja,
      auditor e 360 px. O token recusado depois de conectado e as falhas `503` só foram cobertos por
      testes automatizados. A conexão por OAuth não foi implementada.

## Gate de entrega

Com uma conta autorizada, executar a jornada de venda:

entrar → selecionar loja → criar categoria → criar produto com descrição e
preço → criar variantes com e sem preço próprio → conferir o preço efetivo →
ativar o produto → definir o estoque e conferir o histórico → cadastrar um
material com unidade e custo unitário → montar a ficha de custos da variante e
conferir o custo e a margem → enviar, ordenar e remover fotos.

Repetir com perfil sem escrita (`auditor`), com `catalog_manager` (sem estoque
e sem leitura de materiais), com `inventory_manager` (estoque sem escrita de
catálogo) e com duas lojas, para verificar permissões e troca de contexto.
Registrar dificuldades observadas e decidir as correções antes de iniciar a
Parte 2.

Na Parte 2 (etapa 24), executar também a jornada da venda:

publicar o produto na vitrine → configurar o frete → comprar na loja pública
→ ver o aviso e o pedido no painel → confirmar → expedir e conferir a baixa do
estoque → acrescentar um evento de rastreio → cancelar outro pedido com motivo
→ conferir os indicadores do período.

Repetir com `customer_manager` (pedidos sem vitrine nem frete),
`catalog_manager` (vitrine sem pedidos nem frete), `auditor` (só leitura) e
`inventory_manager` (sem nenhuma das áreas novas).

> Até a etapa 17, o gate tinha também a jornada de fabricação (ficha técnica,
> ordens, apontamentos e custo real), removida com o escopo industrial
> (ADR-027).
