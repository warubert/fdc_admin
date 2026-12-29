# Feature Specification: Publicação de produto e frete

**Feature Branch**: `main` (sem branch dedicada; nenhuma branch foi solicitada)

**Created**: 2026-12-29

**Status**: Draft

**Input**: User description: "Etapa 20 do plano do Admin: na página do produto, estado na vitrine com
publicar e retirar; lista dos produtos publicados. Área 'Frete': dias de preparo e regiões por faixa
de CEP com modalidades, tarifa, frete grátis acima de um subtotal e prazo. Só produto ativo é
publicável e a recusa aparece com mensagem própria; o salvamento do frete envia a configuração
inteira e faixas sobrepostas são mostradas no campo; ações só com as permissões de gestão da
vitrine e do frete."

**Referências**: [plano do Admin](../../docs/frontend_admin_plano.md) (etapa 20; seção "Parte 2:
loja e vendas"; gate de entrega da Parte 2), [mudanças de API da Parte 2](../../docs/frontend_simplificacao.md#parte-2-loja-e-vendas)
(publicação de produto; área Frete; tabela de permissões por papel),
[ADR-030](../../docs/decisions/ADR-030-catalogo-publico-e-publicacao-de-produto.md) (visível =
publicado **e** ativo; publicar exige produto ativo, `409 product_not_publishable`; repetir é
no-op; retirar o que não está publicado é `409 invalid_transition`),
[ADR-033](../../docs/decisions/ADR-033-frete-e-estimativa-de-entrega.md) (faixas fechadas de CEP de
8 dígitos; sobreposição recusa a gravação inteira, `422 shipping_regions_overlap`, sem dizer quais
regiões; até 200 regiões, 1 a 5 modalidades; preparo 0–30 dias; trânsito 0–60; `PUT` substitui
tudo), [contrato da vitrine](../../docs/openapi-admin-storefront.yaml) (rotas
`/api/v1/admin/storefront/products`), [contrato do frete](../../docs/openapi-admin-shipping.yaml)
(v1.0.0), [constituição](../../.specify/memory/constitution.md) (v1.3.0; Princípios I, II, III, V,
VI e VII; UX mínima), [frontend/AGENTS.md](../../frontend/AGENTS.md).

## Clarifications

### Session 2026-12-29

- Q: Onde fica a lista dos produtos publicados na vitrine? → A: Numa nova área "Vitrine" no menu
  (com `storefront.content.read`), que abre a lista de publicados; a etapa 22 acrescenta ali o
  restante da vitrine.
- Q: Como o lojista edita o frete, que é salvo inteiro de uma vez? → A: Formulário único na página
  "Frete": preparo, regiões e modalidades editáveis em linha e um botão "Salvar" que envia tudo,
  com proteção contra sair sem salvar.
- Q: "Retirar da vitrine" pede confirmação antes de enviar? → A: Sim, um diálogo avisa que o produto
  deixa de aparecer na loja pública; publicar é direto, sem confirmação.
- Q: O aceite inclui validação manual no navegador com o backend local? → A: Sim, como nas etapas
  18 e 19: roteiro no quickstart com publicar/retirar, frete com sobreposição, papéis (proprietário,
  gestor de catálogo, auditor) e troca de loja.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Publicar e retirar um produto da vitrine (Priority: P1)

Na página de um produto, quem pode ver a vitrine encontra uma seção "Vitrine" com o estado do produto
na loja pública: não publicado, publicado e visível, ou publicado mas oculto (porque o produto não
está ativo no catálogo). Quem pode gerir a vitrine publica um produto ativo com um botão e o retira
da vitrine com outro. Produto em rascunho ou arquivado não oferece a publicação e diz por quê; se o
servidor recusar mesmo assim (por exemplo, porque outra pessoa arquivou o produto), a recusa aparece
com uma mensagem própria.

**Why this priority**: sem produto publicado a loja pública não tem nada a vender; é o primeiro
passo da jornada de venda da Parte 2.

**Independent Test**: com um produto ativo e o proprietário, publicar, conferir "Publicado e
visível", retirar e conferir "Não publicado"; com um rascunho, conferir que a publicação não é
oferecida; simular a recusa do servidor e conferir a mensagem.

**Acceptance Scenarios**:

1. **Given** um produto ativo não publicado e um usuário que gere a vitrine, **When** ele escolhe
   "Publicar na vitrine", **Then** o pedido é enviado uma única vez e a seção passa a mostrar
   "Publicado e visível" com a data e hora da publicação no fuso local.
2. **Given** um produto publicado, **When** o usuário escolhe "Retirar da vitrine" e confirma no diálogo que
   avisa que o produto deixa de aparecer na loja pública, **Then** a seção passa a mostrar "Não publicado".
3. **Given** um produto em rascunho ou arquivado não publicado, **When** a página abre, **Then** a
   seção mostra "Não publicado" e a explicação de que só um produto ativo pode ser publicado, sem o
   botão de publicar.
4. **Given** um produto publicado que foi arquivado, **When** a página abre, **Then** a seção mostra
   "Publicado, mas oculto na loja" com a explicação de que o produto não está ativo, e "Retirar da
   vitrine" continua disponível para quem gere a vitrine.
5. **Given** o servidor recusa a publicação com `product_not_publishable`, **When** a resposta
   chega, **Then** aparece a mensagem própria ("Só um produto ativo pode ser publicado…") e o estado
   da seção é relido do servidor.
6. **Given** o servidor recusa a retirada com `invalid_transition` (o produto já não estava
   publicado), **When** a resposta chega, **Then** aparece mensagem própria e o estado é relido.
7. **Given** um usuário que vê a vitrine mas não a gere (por exemplo, auditor), **When** abre a
   página, **Then** vê o estado sem nenhum botão de publicar ou retirar.
8. **Given** um usuário sem permissão de ver a vitrine (por exemplo, gestor de estoque), **When**
   abre a página do produto, **Then** a seção "Vitrine" não aparece e nenhuma consulta à vitrine é
   feita.

---

### User Story 2 - Configurar o frete da loja (Priority: P1)

Quem pode ver o frete abre a área "Frete" no menu e vê os dias de preparo e as regiões de entrega
da loja: para cada região, o nome, a faixa de CEP (início e fim) e as modalidades, cada uma com nome,
tarifa em reais, frete grátis a partir de um subtotal (opcional) e prazo mínimo e máximo em dias.
Quem pode gerir o frete edita tudo isso — acrescenta e remove regiões e modalidades, muda valores — e
salva; o salvamento envia a configuração inteira de uma vez. Faixas de CEP que se sobrepõem são
apontadas nos campos das regiões envolvidas antes do envio; se o servidor recusar por sobreposição,
a recusa aparece com mensagem própria e nada é perdido do formulário.

**Why this priority**: sem regras de frete a loja pública não cota nem fecha um pedido; junto com a
publicação, é o que a loja precisa para vender.

**Independent Test**: como proprietário, configurar 2 dias de preparo e duas regiões (uma com duas
modalidades e frete grátis), salvar, recarregar e conferir os valores; criar duas faixas sobrepostas
e conferir a indicação nos campos; como auditor, conferir a leitura sem edição.

**Acceptance Scenarios**:

1. **Given** uma loja que nunca salvou frete, **When** o usuário abre "Frete", **Then** vê zero dias
   de preparo e a indicação de que nenhuma região está configurada (a loja não entrega em nenhum
   CEP).
2. **Given** um usuário que gere o frete, **When** ele acrescenta uma região com nome, faixa
   01000-000 a 01999-999 e uma modalidade "Padrão" de R$ 15,00 em 2 a 4 dias e salva, **Then** um
   único envio leva a configuração completa (preparo e todas as regiões com suas modalidades), a
   tela mostra a configuração devolvida pelo servidor e confirma o salvamento.
3. **Given** duas regiões cujas faixas compartilham ao menos um CEP (inclusive um CEP de borda),
   **When** o usuário tenta salvar, **Then** os campos de faixa das regiões envolvidas indicam a
   sobreposição, citando a outra região, e nada é enviado.
4. **Given** o servidor recusa com `shipping_regions_overlap`, **When** a resposta chega, **Then**
   aparece a mensagem própria de faixas sobrepostas e o formulário mantém tudo o que foi digitado.
5. **Given** um campo inválido (CEP sem 8 dígitos, início maior que o fim, tarifa com mais de duas
   casas, prazo mínimo maior que o máximo, nomes repetidos, limites excedidos), **When** o usuário
   tenta salvar, **Then** o campo é marcado com a mensagem do problema e nada é enviado.
6. **Given** o servidor recusa com `validation_error`, **When** a resposta chega, **Then** aparece
   uma mensagem geral (o servidor não indica o campo) e o formulário mantém os dados.
7. **Given** um usuário que só vê o frete (auditor), **When** abre "Frete", **Then** vê a
   configuração sem campos editáveis nem botão de salvar.
8. **Given** um usuário sem permissão de ver o frete (gestor de catálogo, gestor de clientes, gestor
   de estoque), **When** procura "Frete", **Then** não encontra a entrada no menu e, abrindo o
   endereço diretamente, recebe acesso negado sem consulta.
9. **Given** alterações não salvas no frete, **When** o usuário tenta sair da página ou trocar de
   loja, **Then** o painel pede confirmação antes de descartar, como nos demais formulários.

---

### User Story 3 - Ver os produtos publicados (Priority: P2)

Quem pode ver a vitrine abre a área "Vitrine" no menu e consulta a lista dos produtos publicados
da loja, do mais recente para o
mais antigo, com nome, estado no catálogo, se está visível na loja e quando foi publicado, e abre a
página de cada produto a partir dela.

**Why this priority**: ajuda o lojista a conferir o que a loja pública oferece, mas a publicação em
si (US1) já funciona sem a lista.

**Independent Test**: publicar dois produtos, arquivar um deles e conferir a lista: os dois
aparecem, o arquivado como oculto, o mais recente primeiro; a paginação aparece com mais de uma
página.

**Acceptance Scenarios**:

1. **Given** produtos publicados, **When** o usuário abre a lista, **Then** vê cada um com nome,
   estado no catálogo, "Visível" ou "Oculto" e a data da publicação, em páginas de 25.
2. **Given** nenhum produto publicado, **When** a lista abre, **Then** aparece a mensagem de lista
   vazia explicando que a loja pública não mostra nenhum produto.
3. **Given** um item da lista, **When** o usuário o escolhe, **Then** abre a página do produto.
4. **Given** um usuário sem permissão de ver a vitrine, **When** abre o endereço da lista, **Then**
   recebe acesso negado sem consulta.

---

### Edge Cases

- Troca de loja com a página do produto, a lista de publicados ou o frete abertos: respostas
  pendentes da loja anterior são descartadas, nada da loja anterior permanece na tela, e o frete
  e a lista são relidos para a nova loja (ou mostram acesso negado, se a nova loja não der a
  permissão).
- Publicar um produto que já está publicado (corrida entre duas abas): o servidor trata como no-op
  e devolve o estado; o painel mostra o estado devolvido sem erro.
- Clique repetido em publicar, retirar ou salvar: um único envio por intenção; os botões ficam
  bloqueados até a resposta.
- Resposta `401`: volta ao login, como nas demais telas; `403`: acesso negado sem revelar dados;
  `404` do produto: mensagem de produto não encontrado, sem distinguir de outra loja; `503`:
  serviço indisponível, com o formulário preservado; `413` no frete: mensagem de configuração grande
  demais.
- CEP digitado com ou sem hífen e com espaços nas pontas: aceito; exibido sempre como `00000-000`.
- Tarifa e subtotal de frete grátis: texto decimal exato em reais, de 0 a 9.999.999,99, até duas
  casas; vírgula ou ponto como separador decimal; nunca convertidos para número de ponto flutuante.
  Tarifa zero é aceita.
- Subtotal de frete grátis em branco: a modalidade não tem frete grátis (enviado como nulo).
- Remover a última modalidade de uma região não é possível (a região exige ao menos uma); remover a
  última região é possível e deixa a loja sem entrega.
- Duas abas salvando o frete: a última gravação vale (o contrato não oferece controle de versão na
  gravação); a tela sempre passa a mostrar o que o servidor devolveu.
- Configuração enviada igual à atual: o servidor não cria versão; o painel confirma o salvamento da
  mesma forma.
- Tela pequena (360 px): seções, listas e formulários sem rolagem horizontal.

## Requirements *(mandatory)*

### Functional Requirements

**Publicação na página do produto**

- **FR-001**: A página do produto MUST mostrar a seção "Vitrine" somente para quem tem
  `storefront.content.read`; sem essa permissão, a seção não aparece e o estado de publicação não é
  consultado.
- **FR-002**: A seção MUST mostrar um de três estados, conforme o servidor: "Não publicado";
  "Publicado e visível" (publicado e ativo); "Publicado, mas oculto na loja" (publicado e não ativo),
  com a data e hora da publicação quando publicado.
- **FR-003**: Com `storefront.content.manage`, a seção MUST oferecer "Publicar na vitrine" para
  produto ativo não publicado e "Retirar da vitrine" para produto publicado (visível ou oculto).
  Produto não ativo e não publicado MUST mostrar a explicação de que só um produto ativo pode ser
  publicado, sem o botão.
- **FR-004**: Publicar MUST ser direto, sem confirmação; retirar MUST pedir confirmação num diálogo
  que avisa que o produto deixa de aparecer na loja pública (cancelar não envia nada). Publicar e
  retirar MUST enviar uma única requisição por intenção, bloquear o botão até
  a resposta e, no sucesso, mostrar o estado devolvido pelo servidor com uma confirmação acessível.
- **FR-005**: A recusa `409 product_not_publishable` MUST aparecer com mensagem própria; `409
  invalid_transition` na retirada também; em ambos os casos o estado da seção MUST ser relido do
  servidor. Demais erros (`403`, `404`, `422`, `503`) seguem as mensagens padrão do painel.
- **FR-006**: Mudanças de estado do produto no catálogo feitas na mesma página (ativar, arquivar,
  reativar) MUST fazer a seção reler o estado de publicação, para que "visível/oculto" acompanhe o
  produto.

**Lista de produtos publicados**

- **FR-007**: O menu MUST mostrar a área "Vitrine" somente para quem tem `storefront.content.read`;
  ela abre a lista dos produtos publicados da loja ativa (o endereço aberto sem a permissão mostra
  acesso negado sem consulta), na ordem do servidor (publicação mais recente primeiro), com nome,
  estado no catálogo, "Visível"/"Oculto" e data da publicação, paginada de 25 em 25, com total.
- **FR-008**: Cada item da lista MUST levar à página do produto; a lista MUST tratar carregamento,
  erro, lista vazia e ausência de permissão.

**Frete**

- **FR-009**: O menu MUST mostrar a área "Frete" somente para quem tem `shipping.read`; o endereço
  aberto sem a permissão MUST mostrar acesso negado sem consultar o servidor.
- **FR-010**: A área MUST mostrar os dias de preparo e todas as regiões, cada uma com nome, faixa de
  CEP formatada e modalidades (nome, tarifa em BRL, frete grátis a partir de um subtotal ou "Sem
  frete grátis", prazo de trânsito mínimo e máximo em dias), e a data da última atualização quando
  houver.
- **FR-011**: Com `shipping.manage`, a página "Frete" MUST ser um formulário único, em que o
  usuário edita em linha os dias de preparo, acrescenta, edita e remove regiões e modalidades e salva
  tudo com um botão "Salvar" (remover não pede confirmação, pois nada é enviado até salvar); sem ela, a configuração MUST ser só leitura, sem
  campos editáveis nem botão de salvar.
- **FR-012**: Salvar MUST enviar a configuração inteira (dias de preparo e todas as regiões com
  todas as modalidades) numa única requisição, e a tela MUST passar a mostrar a configuração
  devolvida pelo servidor.
- **FR-013**: Antes do envio, o painel MUST validar e marcar no campo: dias de preparo inteiros de
  0 a 30; nome da região de 1 a 80 caracteres e único na loja; CEP com 8 dígitos (hífen opcional);
  início da faixa menor ou igual ao fim; nome da modalidade de 1 a 60 caracteres e único na região;
  tarifa e subtotal de frete grátis com até duas casas, de 0 a 9.999.999,99; prazos inteiros de 0 a
  60, mínimo menor ou igual ao máximo; de 1 a 5 modalidades por região; no máximo 200 regiões. Com
  algum problema, nada é enviado.
- **FR-014**: Antes do envio, o painel MUST detectar faixas de CEP sobrepostas (faixas fechadas; um
  CEP de borda compartilhado já é sobreposição) e marcar o campo de faixa de cada região envolvida,
  citando a(s) outra(s) região(ões). O servidor continua a autoridade: a recusa `422
  shipping_regions_overlap` MUST aparecer com mensagem própria.
- **FR-015**: As recusas do servidor (`422 validation_error`, `413`, `403`, `503`) MUST aparecer
  com mensagem compreensível sem perder o que foi digitado.
- **FR-016**: Valores em reais MUST trafegar como texto decimal exato com a moeda BRL, aceitando
  vírgula ou ponto na digitação, sem conversão para ponto flutuante nem arredondamento silencioso;
  o subtotal de frete grátis em branco MUST ser enviado como nulo.
- **FR-017**: Alterações não salvas no frete MUST pedir a confirmação de descarte já usada pelo
  painel ao trocar de loja, ao sair pela navegação do menu ou pelo logout, e o navegador MUST
  avisar ao recarregar ou fechar a página enquanto houver alterações.

**Comum**

- **FR-018**: Trocar de loja MUST descartar o estado de publicação, a lista de publicados e a
  configuração de frete da loja anterior, inclusive respostas pendentes, e bloquear ações durante a
  troca.
- **FR-019**: As permissões MUST apenas orientar a interface; a resposta real do servidor é o
  resultado definitivo (Princípio I).
- **FR-020**: A lista de permissões da página "Equipe" MUST mostrar nomes em português para
  `storefront.content.read`, `storefront.content.manage`, `shipping.read` e `shipping.manage`.
- **FR-021**: Toda tela nova ou seção nova MUST funcionar a partir de 360 px sem rolagem horizontal.
- **FR-022**: O aceite MUST incluir a validação manual no navegador com o backend local, por um
  roteiro no quickstart: publicar e retirar, configurar o frete (inclusive faixas sobrepostas),
  os papéis proprietário, gestor de catálogo e auditor e a troca de loja; o resultado é registrado
  nas evidências da etapa 20 do plano.

### Key Entities *(include if feature involves data)*

- **Estado de publicação do produto**: se o produto está publicado, quando foi publicado, seu estado
  no catálogo (rascunho, ativo, arquivado) e se está visível na loja (publicado e ativo). Pertence à
  vitrine, não ao catálogo.
- **Produto publicado (item da lista)**: produto, nome e identificador público (slug), estado no
  catálogo, data da publicação e visibilidade.
- **Configuração de frete**: dias de preparo (0–30), versão, data e autor da última atualização e a
  lista de regiões.
- **Região de entrega**: nome único na loja e faixa fechada de CEP (início e fim, 8 dígitos); tem de
  1 a 5 modalidades.
- **Modalidade de entrega**: nome único na região, tarifa em BRL, subtotal opcional para frete
  grátis e prazo de trânsito mínimo e máximo em dias; o código é a posição na região, atribuído pelo
  servidor.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Um lojista publica um produto ativo a partir da página do produto em no máximo dois
  cliques e vê o novo estado sem recarregar a página.
- **SC-002**: Um lojista configura do zero dois dias de preparo e uma região com uma modalidade e
  salva em menos de 3 minutos.
- **SC-003**: 100% das sobreposições de faixa de CEP são apontadas nos campos das regiões envolvidas
  antes do envio, nos casos cobertos pelos testes (sobreposição parcial, contida e por CEP de borda).
- **SC-004**: Salvar o frete e recarregar a página mostra exatamente os mesmos valores (tarifas,
  subtotais, prazos e faixas), sem diferença de arredondamento.
- **SC-005**: Em cada papel do painel (proprietário, administrador, gestor de catálogo, gestor de
  clientes, auditor, gestor de estoque), as ações e áreas visíveis correspondem à tabela de
  permissões da Parte 2, verificado por testes automatizados.
- **SC-006**: Depois de trocar de loja, nenhum dado de publicação ou frete da loja anterior aparece
  na tela.

## Assumptions

- O produto de que trata a seção é o da página atual; a página do produto já existe (etapa 5) e
  continua exigindo `catalog.products.read`.
- O estado de publicação vem da rota própria da vitrine; o catálogo não informa publicação.
- O painel não oferece a publicação em lote nem a publicação a partir da lista de produtos do
  catálogo; isso não está no plano.
- As datas da API (segundos Unix na vitrine, RFC 3339 no frete) são mostradas no fuso do navegador,
  como no restante do painel.
- O contrato de frete não tem `Idempotency-Key` nem controle de versão na gravação: o `PUT` é
  idempotente por substituição, e a última gravação vale.
- A ordem das regiões e das modalidades na tela é a da configuração; o código da modalidade é a
  posição dela e não é editado.
- A vitrine completa (informações, páginas, banners, coleções, homepage, domínios) é da etapa 22; a
  área de pedidos, da etapa 21. Nenhuma delas é antecipada aqui.
