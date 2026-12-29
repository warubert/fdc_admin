# Feature Specification: Vitrine

**Feature Branch**: `main` (sem branch dedicada; nenhuma branch foi solicitada)

**Created**: 2026-12-29

**Status**: Draft

**Input**: User description: "Etapa 22 do plano do Admin: informações da loja e logo, homepage
(seções e ordem), banners e imagem, páginas, coleções e ordem dos produtos, configurações públicas e
domínios, com rascunho, publicação, agendamento e retirada. Rascunho e versão publicada são
distinguíveis; imagens conferidas antes do envio e baixadas com o token; configurações só com
`storefront.settings.manage`."

**Referências**: [plano do Admin](../../docs/frontend_admin_plano.md) (etapa 22; seção "Parte 2:
loja e vendas", que chama a vitrine de "a maior área, com 51 rotas"),
[mudanças de API da Parte 2](../../docs/frontend_simplificacao.md#parte-2-loja-e-vendas) (vitrine
com rascunho e publicação; páginas e banners agendáveis; imagens no padrão das fotos; tabela de
permissões por papel), [ADR-028](../../docs/decisions/ADR-028-conteudo-e-identidade-publica-da-vitrine.md)
(entidades, limites, estados e transições, slug público fixo, domínios `pending`, configurações,
permissões), [ADR-029](../../docs/decisions/ADR-029-midia-e-leitura-publica-da-vitrine.md) (logo e
imagem do banner: 5 MiB, JPEG/PNG/WebP, envio e remoção mudam só o rascunho),
[ADR-030](../../docs/decisions/ADR-030-catalogo-publico-e-publicacao-de-produto.md) (produto visível
= publicado e ativo; vale para homepage e coleções), [contrato da vitrine](../../docs/openapi-admin-storefront.yaml)
(v1.0.0), [spec da etapa 20](../015-publicacao-frete/spec.md) (publicação de produto e a área
"Vitrine" já existente), [fotos da variante](../../frontend/README.md) (padrão de envio e leitura de
imagens com o token), [constituição](../../.specify/memory/constitution.md) (v1.3.0; Princípios I a
VIII; UX mínima; datas em UTC convertidas só na apresentação),
[frontend/AGENTS.md](../../frontend/AGENTS.md).

## Clarifications

### Session 2026-12-29

- Q: Como entregar a etapa, que tem cerca de 45 rotas novas? → A: Tudo nesta feature, com as seis
  histórias implementadas em ordem de prioridade, cada uma testável sozinha.
- Q: De onde o lojista escolhe os produtos de uma coleção e da seção "produtos em destaque"? → A: Da
  lista de produtos publicados na vitrine (nome e se estão visíveis); produtos já referenciados que
  deixaram de estar publicados ou ativos continuam listados e marcados.
- Q: Como o lojista muda a ordem dos produtos da coleção e das seções da homepage? → A: Arrastando e
  soltando os itens, com mouse, toque e teclado; a nova ordem completa é enviada ao salvar.
- Q: Como o arraste funciona em toque e teclado? → A: Com a biblioteca dnd-kit (núcleo e lista
  ordenável), dependência nova justificada no plano.
- Q: O aceite inclui validação manual no navegador com o backend local? → A: Sim: roteiro no
  quickstart com proprietário, gestor de catálogo e auditor, e troca de loja.

## User Scenarios & Testing *(mandatory)*

A área "Vitrine" já existe (etapa 20) e lista os produtos publicados. Esta etapa a transforma num
conjunto de seções da vitrine: produtos publicados (existente), informações da loja, páginas,
banners, coleções, homepage e configurações (com domínios). Quem tem `storefront.content.read` vê
tudo; quem tem `storefront.content.manage` edita e publica o conteúdo; só quem tem
`storefront.settings.manage` altera configurações e domínios.

### User Story 1 - Informações da loja e logo (Priority: P1)

O lojista abre "Informações da loja" e edita o rascunho: nome de exibição, descrição, e-mail e
telefone de contato, endereço (rua, número, complemento, bairro, cidade, UF e CEP), links das redes
sociais (Instagram, Facebook, TikTok, WhatsApp e YouTube) e SEO (título e descrição). Envia, troca ou
remove o logo do rascunho. Publica o rascunho e vê, separadamente, o que está publicado e quando foi
publicado. Enquanto o rascunho for diferente do publicado, a tela avisa que há alterações não
publicadas.

**Why this priority**: sem informações publicadas a loja pública não tem nome nem contato; é o
mínimo para a vitrine existir.

**Independent Test**: com o backend local, o proprietário preenche as informações, envia um logo e
publica; a versão publicada passa a mostrar os mesmos dados e o logo, e uma edição seguinte aparece
só no rascunho até nova publicação.

**Acceptance Scenarios**:

1. **Given** uma loja sem informações e um usuário com `storefront.content.manage`, **When** abre
   "Informações da loja", **Then** vê o formulário vazio, a indicação "Nunca publicado" e a ação de
   enviar logo indisponível até o primeiro rascunho ser salvo, com a explicação.
2. **Given** o formulário preenchido, **When** salva, **Then** o rascunho é gravado por inteiro e a
   tela indica que há alterações não publicadas.
3. **Given** um rascunho salvo, **When** publica, **Then** a versão publicada passa a refletir o
   rascunho, com data e hora de publicação no fuso da loja.
4. **Given** um link de rede social sem `https://`, UF com tamanho diferente de 2, cidade sem UF ou
   CEP fora do formato, **When** tenta salvar, **Then** a interface aponta o campo e não envia; se o
   servidor recusar (`422`), a mensagem aparece sem perder o que foi digitado.
5. **Given** um arquivo que não é JPEG, PNG ou WebP, ou maior que 5 MiB, **When** escolhe o logo,
   **Then** a interface recusa antes do envio com mensagem própria.
6. **Given** um logo no rascunho, **When** o remove, **Then** o rascunho fica sem logo e o publicado
   não muda até nova publicação.
7. **Given** um usuário só com `storefront.content.read` (auditor), **When** abre a tela, **Then**
   vê rascunho e publicado sem ações de edição, envio ou publicação.

---

### User Story 2 - Páginas institucionais (Priority: P2)

O lojista lista as páginas (filtráveis por situação: rascunho, publicada, agendada), cria uma página
com endereço (slug), título, corpo em texto e SEO, edita o rascunho, publica, agenda (início
obrigatório, fim opcional) e retira de publicação. Exclui páginas que estão em rascunho. Vê para cada
página a situação, se está no ar agora e as datas de agendamento.

**Why this priority**: páginas como "Trocas e devoluções" e "Sobre" são esperadas por quem compra,
mas a loja vende sem elas.

**Independent Test**: com o backend local, cria uma página, publica, edita o rascunho (o publicado
não muda), agenda outra para o futuro (aparece "Agendada", fora do ar), retira a primeira e exclui a
segunda depois de retirá-la.

**Acceptance Scenarios**:

1. **Given** páginas na loja, **When** abre "Páginas", **Then** vê a lista da mais nova para a mais
   antiga com título, endereço, situação e "No ar" ou "Fora do ar".
2. **Given** uma página publicada, **When** edita o rascunho e salva, **Then** a versão publicada
   continua a mesma e a tela mostra que há alterações não publicadas.
3. **Given** uma página publicada ou agendada, **When** tenta mudar o endereço (slug), **Then** o
   campo aparece bloqueado com a explicação (o endereço só muda em rascunho); se o servidor recusar (`409 page_slug_locked`), a
   mensagem própria aparece.
4. **Given** outro endereço já usado, **When** salva, **Then** aparece no campo "Já existe uma página
   com este endereço" (`409 page_slug_taken`).
5. **Given** uma página, **When** agenda com início e fim, **Then** o fim deve ser posterior ao início
   e ao momento atual; datas são informadas e exibidas no fuso da loja.
6. **Given** uma página em rascunho, **When** tenta retirar, **Then** a ação não é oferecida; se o
   servidor responder `409 invalid_transition`, a mensagem própria aparece.
7. **Given** uma página publicada ou agendada, **When** tenta excluir, **Then** a ação não é
   oferecida; `409 content_published` tem mensagem própria.

---

### User Story 3 - Banners e imagem (Priority: P2)

O lojista lista os banners ordenados por posição (principal da home, secundário da home) e ordem,
cria um banner com posição, ordem (0 a 1000), título, subtítulo e destino (endereço `https` ou
caminho da loja iniciado por `/`), envia, troca ou remove a imagem do rascunho, publica, agenda e
retira. Exclui banners em rascunho.

**Why this priority**: os banners dão a cara da homepage, mas dependem da homepage para aparecer.

**Independent Test**: com o backend local, cria um banner, tenta publicar sem imagem (recusado com
mensagem), envia a imagem, publica, agenda outro e retira o primeiro.

**Acceptance Scenarios**:

1. **Given** um banner sem imagem no rascunho, **When** abre o banner, **Then** publicar e agendar
   aparecem indisponíveis com a explicação "Envie uma imagem para publicar"; se o servidor responder
   `409 banner_image_required`, a mesma mensagem aparece.
2. **Given** um destino que não começa com `https://` nem com um único `/`, **When** salva, **Then**
   a interface aponta o campo.
3. **Given** um banner com imagem, **When** abre o banner, **Then** vê a imagem do rascunho baixada
   com a sessão (nunca por endereço público) e, separada, a versão publicada com a indicação de
   imagem enviada e a data do envio (o painel não baixa a imagem publicada).
4. **Given** a criação de um banner, **When** a resposta é ambígua (falha de rede), **Then** a
   interface não repete o envio sozinha e orienta a conferir a lista antes de tentar de novo, porque
   a criação não é idempotente.

---

### User Story 4 - Coleções e ordem dos produtos (Priority: P2)

O lojista lista as coleções (situação e número de produtos), cria uma coleção com nome, endereço
(slug) e descrição, edita, acrescenta e remove produtos (até 200), reordena os produtos, publica e
retira a coleção. Exclui coleções que nenhuma seção da homepage usa.

**Why this priority**: coleções organizam a vitrine ("Verão", "Lançamentos") e alimentam a homepage.

**Independent Test**: com o backend local, cria uma coleção, acrescenta três produtos, muda a ordem,
publica, tenta acrescentar um produto repetido (recusado) e tenta excluir uma coleção usada na
homepage (recusado com mensagem).

**Acceptance Scenarios**:

1. **Given** uma coleção, **When** acrescenta um produto já presente, **Then** a interface não o
   oferece de novo; `409 collection_product_duplicate` tem mensagem própria.
2. **Given** uma coleção com produtos, **When** muda a ordem, **Then** a nova ordem é enviada inteira
   e a lista mostra a ordem devolvida pelo servidor.
3. **Given** um produto da coleção que não está visível na loja (não publicado ou não ativo),
   **When** vê a lista de produtos da coleção, **Then** o produto aparece marcado "Não aparece na
   loja".
4. **Given** uma coleção publicada, **When** tenta mudar o endereço, **Then** o campo aparece
   bloqueado; `409 collection_slug_locked` tem mensagem própria.
5. **Given** uma coleção usada por uma seção da homepage, **When** tenta excluir, **Then** aparece
   "A coleção é usada na homepage" (`409 collection_in_use`).

---

### User Story 5 - Homepage: seções e ordem (Priority: P2)

O lojista vê a composição em rascunho e a publicada em blocos separados, acrescenta seções (até
30) de quatro tipos — banners de uma posição, coleção em destaque (com título opcional), produtos em
destaque (1 a 24, com título opcional) e texto (título opcional e corpo) —, edita uma seção mantendo
o tipo, exclui, reordena e publica a composição. Retira a homepage de publicação.

**Why this priority**: é a primeira tela da loja pública, mas a loja abre sem ela (homepage vazia).

**Independent Test**: com o backend local, monta uma homepage com banners principais, uma coleção em
destaque e um texto, muda a ordem, publica e confere que o publicado é igual ao rascunho; tenta
publicar uma homepage sem seções (recusado com mensagem).

**Acceptance Scenarios**:

1. **Given** uma homepage sem seções no rascunho, **When** tenta publicar, **Then** a ação aparece
   indisponível; `409 homepage_empty` tem mensagem própria.
2. **Given** 30 seções no rascunho, **When** tenta acrescentar outra, **Then** a ação aparece
   indisponível com a explicação do limite.
3. **Given** a seção de produtos em destaque, **When** escolhe produtos, **Then** pode escolher de 1
   a 24 produtos distintos.
4. **Given** o rascunho reordenado, **When** salva a ordem, **Then** a ordem completa é enviada e a
   tela mostra a ordem devolvida pelo servidor.
5. **Given** a criação de uma seção com resposta ambígua, **When** a falha acontece, **Then** a
   interface não repete o envio sozinha e recarrega a composição antes de permitir nova tentativa.

---

### User Story 6 - Configurações públicas e domínios (Priority: P3)

Quem tem `storefront.settings.manage` abre "Configurações", vê o endereço público fixo da loja (slug,
sem edição), abre ou fecha a vitrine, escolhe o fuso horário (fusos brasileiros) e vê a moeda (BRL).
Lista os domínios próprios com situação (`pending` aparece como "Aguardando verificação"), cadastra
um domínio (até 5) e remove domínios. A tela deixa claro que domínio aguardando verificação não
abre a loja.

**Why this priority**: a vitrine nasce fechada e precisa ser aberta para vender, mas abrir é uma ação
rara e restrita a proprietário e administrador.

**Independent Test**: com o backend local, o proprietário abre a vitrine e muda o fuso; o gestor de
catálogo vê as configurações sem poder alterá-las; um domínio repetido em outra loja é recusado sem
revelar o dono.

**Acceptance Scenarios**:

1. **Given** um usuário com `storefront.content.read` mas sem `storefront.settings.manage` (gestor
   de catálogo ou auditor), **When** abre "Configurações", **Then** vê os valores e os domínios sem
   ações de alteração, cadastro ou remoção.
2. **Given** a vitrine fechada, **When** o proprietário a abre, **Then** a interface pede
   confirmação e, após a resposta, mostra "Aberta".
3. **Given** 5 domínios, **When** tenta cadastrar outro, **Then** a ação aparece indisponível com a
   explicação do limite; um `422` do servidor aparece no campo.
4. **Given** um domínio já usado por outra loja, **When** cadastra, **Then** aparece "Este domínio já
   está em uso" (`409 domain_taken`), sem indicar qual loja.
5. **Given** um nome de domínio com esquema, caminho, porta, IP, curinga ou `localhost`, **When**
   tenta cadastrar, **Then** a interface aponta o campo antes do envio.

---

### Edge Cases

- **Troca de loja** durante a edição de qualquer seção da vitrine: pede confirmação se houver
  alterações não salvas, descarta dados, imagens baixadas e respostas pendentes da loja anterior.
- **Sessão expirada** (`401`) volta ao login; **sem permissão** (`403`) mostra o aviso padrão e
  reavalia a identidade; **item de outra loja ou removido** (`404`) mostra "não encontrado" sem
  revelar existência.
- **`429`** respeita `Retry-After`; **`503`** informa indisponibilidade; os formulários mantêm o que
  foi digitado.
- **Publicar sem mudanças** é aceito pelo servidor sem efeito; a interface mostra o estado devolvido,
  sem mensagem de erro.
- **Banner ou página agendados cuja janela terminou** aparecem como "Agendada" e "Fora do ar",
  conforme o servidor calcula; a interface não recalcula a vigência.
- **Imagem baixada** (logo, banner) é liberada ao sair da tela e ao trocar de loja.
- **Produto arquivado** em coleção ou destaque continua referenciado e aparece marcado como "Não
  aparece na loja".
- **Listas vazias** de páginas, banners, coleções, seções e domínios mostram mensagem própria e, com
  permissão, a ação de criar.
- **Tela pequena**: listas, formulários e ordenação funcionam sem transbordamento horizontal.

## Requirements *(mandatory)*

### Functional Requirements

**Navegação e permissões**

- **FR-001**: A área "Vitrine" MUST oferecer navegação entre as seções: Produtos publicados (etapa
  20), Informações da loja, Páginas, Banners, Coleções, Homepage e Configurações.
- **FR-002**: Todas as seções MUST ser legíveis com `storefront.content.read`; criar, editar,
  excluir, enviar imagem, ordenar, publicar, agendar e retirar conteúdo MUST exigir
  `storefront.content.manage`; alterar configurações e cadastrar ou remover domínios MUST exigir
  `storefront.settings.manage`. Sem a permissão, a ação não é oferecida; a resposta do servidor
  continua definitiva.
- **FR-003**: `401`, `403`, `404`, `409`, `422`, `429` e `503` MUST ser tratados conforme a
  constituição, com mensagem em português por código de erro documentado no contrato.

**Rascunho e publicação**

- **FR-004**: Informações da loja, páginas, banners e homepage MUST mostrar o rascunho e a versão
  publicada como coisas distintas, com a situação, a data da última publicação e a indicação de
  alterações não publicadas quando o rascunho diferir do publicado.
- **FR-005**: Páginas e banners MUST permitir publicar, agendar (início obrigatório, fim opcional e
  posterior ao início e ao momento atual) e retirar, oferecendo só as transições válidas para a
  situação atual; a situação "no ar" MUST vir do servidor.
- **FR-006**: Coleções MUST permitir publicar e retirar; homepage MUST permitir publicar e retirar.
- **FR-007**: Excluir página ou banner MUST ser oferecido só em rascunho; excluir coleção MUST pedir
  confirmação e tratar a recusa por uso na homepage.
- **FR-008**: Datas de agendamento MUST ser informadas e exibidas no fuso da loja e enviadas como
  instantes UTC.

**Conteúdo**

- **FR-009**: Informações da loja MUST aceitar os campos e limites do contrato (nome obrigatório até
  120, descrição até 500, e-mail até 254, telefone no formato do contrato, endereço com UF de 2
  letras exigida com a cidade, CEP no formato do contrato, links `https://` até 2048, SEO título até
  70 e descrição até 160) e salvar o rascunho inteiro.
- **FR-010**: Páginas MUST aceitar endereço (slug) até 80, título até 120, corpo até 20.000 e SEO; o
  endereço MUST aparecer bloqueado enquanto a página não estiver em rascunho (publicada ou agendada).
- **FR-011**: Banners MUST aceitar posição (principal ou secundário da home), ordem de 0 a 1000,
  título até 120, subtítulo até 500 e destino `https://` ou caminho iniciado por um único `/`.
- **FR-012**: Coleções MUST aceitar nome até 120, endereço até 80 e descrição até 500; o endereço
  MUST aparecer bloqueado enquanto a coleção estiver publicada; MUST permitir acrescentar e remover
  produtos da loja (até 200, sem repetição) e reordená-los enviando a ordem completa.
- **FR-013**: A homepage MUST permitir acrescentar (até 30), editar mantendo o tipo, excluir e
  reordenar seções dos tipos banners de uma posição, coleção em destaque, produtos em destaque (1 a
  24 distintos) e texto (corpo até 20.000), com títulos opcionais até 120.
- **FR-013a**: Os produtos oferecidos para acrescentar a uma coleção ou a uma seção de produtos em
  destaque MUST vir da lista de produtos publicados na vitrine, sem os que já estão na coleção ou na
  seção.
- **FR-013b**: Reordenar produtos da coleção e seções da homepage MUST ser feito arrastando e
  soltando, com mouse, toque e teclado (com anúncio para leitores de tela); a ordem só é enviada ao
  salvar, inteira, e descartar volta à ordem do servidor.
- **FR-014**: Produtos referenciados em coleções e seções MUST ser exibidos pelo nome e marcados
  quando não estiverem visíveis na loja (não publicados ou não ativos).
- **FR-015**: Criar banner e criar seção não são idempotentes: a interface MUST NOT repetir esses
  envios sozinha e MUST recarregar a lista antes de permitir nova tentativa após resposta ambígua.

**Imagens**

- **FR-016**: Logo e imagem do banner MUST ser conferidos antes do envio (JPEG, PNG ou WebP, até
  5 MiB), enviados como arquivo, e as recusas `photo_too_large` e `unsupported_photo_type` MUST ter
  mensagem própria.
- **FR-017**: Imagens do rascunho MUST ser baixadas com a sessão autenticada, exibidas a partir da
  cópia local e liberadas ao sair da tela ou trocar de loja; MUST NOT ser expostas por endereço
  público.
- **FR-018**: O envio de logo MUST exigir rascunho das informações salvo; `409
  store_information_draft_missing` MUST ter mensagem própria.

**Configurações e domínios**

- **FR-019**: Configurações MUST mostrar o endereço público fixo (slug), a situação aberta/fechada,
  o fuso horário e a moeda; abrir ou fechar a vitrine MUST pedir confirmação.
- **FR-020**: O fuso MUST ser escolhido entre os fusos IANA brasileiros; a moeda MUST permanecer BRL.
- **FR-021**: Domínios MUST ser listados com a situação; o cadastro MUST conferir o formato (sem
  esquema, caminho, porta, IP, curinga ou `localhost`, minúsculo) e o limite de 5 antes do envio;
  remover MUST pedir confirmação; a tela MUST explicar que domínio aguardando verificação não abre a
  loja.

**Contexto de loja e estado**

- **FR-022**: Trocar de loja ou encerrar a sessão MUST descartar todos os dados da vitrine, imagens
  baixadas e respostas pendentes; formulários com alterações não salvas MUST pedir confirmação de
  descarte.
- **FR-023**: Listas MUST tratar carregamento, erro, lista vazia e ausência de permissão, e
  funcionar em tela pequena sem transbordamento horizontal.

### Key Entities

- **Informações da loja**: rascunho e versão publicada de nome, descrição, contato, endereço, redes
  sociais, SEO e logo; data e autor da publicação.
- **Página**: endereço (slug), rascunho e publicado (título, corpo, SEO), situação (rascunho,
  publicada, agendada), janela de agendamento e indicação "no ar".
- **Banner**: posição, ordem, rascunho e publicado (título, subtítulo, destino, imagem), situação,
  agendamento e "no ar".
- **Coleção**: nome, endereço, descrição, produtos ordenados e situação (rascunho, publicada).
- **Homepage**: seções do rascunho e seções publicadas, cada uma com tipo, posição e conteúdo.
- **Configurações**: endereço público fixo, aberta/fechada, moeda e fuso.
- **Domínio**: nome e situação (aguardando verificação, verificado).

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: O lojista prepara e publica as informações da loja com logo, uma página, um banner com
  imagem, uma coleção com produtos e uma homepage, e abre a vitrine, numa única sessão no painel, sem
  recorrer a outra ferramenta.
- **SC-002**: Em 100% das telas de conteúdo, um observador distingue sem ambiguidade o rascunho da
  versão publicada e sabe se há alterações não publicadas.
- **SC-003**: 100% dos arquivos de imagem fora do tipo ou acima de 5 MiB são recusados antes do
  envio, com mensagem em português.
- **SC-004**: 100% dos códigos de erro documentados no contrato da vitrine têm mensagem própria em
  português, e nenhuma recusa apaga o que foi digitado.
- **SC-005**: Usuários sem a permissão correspondente não veem nenhuma ação de edição, publicação ou
  configuração indisponível para eles, nos papéis proprietário, gestor de catálogo e auditor.
- **SC-006**: Depois de uma troca de loja, nenhum dado ou imagem da loja anterior aparece em
  qualquer seção da vitrine.
- **SC-007**: O roteiro do quickstart é executado no navegador com o backend local, nos papéis
  proprietário, gestor de catálogo e auditor e com troca de loja, sem problema bloqueante em aberto.
- **SC-008**: A reordenação de produtos e seções é concluída só com teclado e numa tela de toque
  pequena, além do mouse.

## Assumptions

- O backend da Parte 2 e o contrato da vitrine v1.0.0 estão em `docs/` e os tipos já são gerados
  (etapa 19); nenhuma mudança de contrato é necessária.
- A publicação de produto e a lista de produtos publicados (etapa 20) permanecem como estão e passam
  a ser uma das seções da área "Vitrine".
- O painel não mostra quem publicou pelo nome: o contrato traz só o identificador do usuário, e a
  tela mostra apenas a data.
- Os corpos de página e de seção de texto são texto puro; o painel não oferece editor rico nem
  prévia renderizada.
- A verificação de posse de domínio não existe no backend; o painel só cadastra, lista e remove.
- Auditoria, convites e outras áreas ficam fora; a loja pública é de outro repositório.
