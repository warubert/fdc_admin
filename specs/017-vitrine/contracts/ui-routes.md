# Contrato de interface: rotas e telas da Vitrine

Regras comuns a todas as telas:

- Sem `storefront.content.read`: `AccessDenied`, nenhuma consulta.
- Ações de conteúdo só com `storefront.content.manage`; ações de configurações e domínios só com
  `storefront.settings.manage`. Sem a permissão, a ação não aparece (nem desabilitada) e os
  formulários aparecem como leitura.
- Estados: "Carregando…" (`role=status`); erro com "Tentar de novo" (`role=alert`); `404` "…não
  encontrada." com link de volta; listas vazias com mensagem própria e, com permissão, o link de
  criar.
- Botões de ação desabilitados durante a operação (`aria-busy`); `429` "Muitas requisições. Tente
  de novo em N s." com os envios bloqueados até lá; `503` "Serviço indisponível. Tente de novo em
  instantes."; rede "Não foi possível falar com o servidor. Verifique a conexão."; os formulários
  mantêm o que foi digitado.
- Formulários com alterações não salvas (inclusive ordem não salva) registram `useUnsavedChanges`.
- Datas no fuso da loja (research R5), formato `dd/mm/aaaa, hh:mm`.
- Tela de 360 px sem rolagem horizontal (listas viram cartões com `data-label`).

## Layout `/vitrine/**` — `StorefrontAreaNav`

Navegação `<nav aria-label="Seções da vitrine">` com links, `aria-current="page"` na seção atual:
"Produtos publicados" (`/vitrine`), "Informações" (`/vitrine/informacoes`), "Páginas"
(`/vitrine/paginas`), "Banners" (`/vitrine/banners`), "Coleções" (`/vitrine/colecoes`), "Homepage"
(`/vitrine/homepage`), "Configurações" (`/vitrine/configuracoes`). O layout dispara
`loadStorefrontSettings` uma vez por loja (fuso). A tela de produtos publicados não muda.

## Componentes compartilhados

- **`PublicationPanel`**: "Situação: Rascunho | Publicada | Agendada"; "No ar" / "Fora do ar"
  (páginas e banners); "Publicada em …"; "Agendada de … até …" ou "Agendada a partir de …";
  "Retirada em …"; aviso `role=status` "Alterações não publicadas" quando houver. Botões conforme
  research R4: "Publicar" / "Publicar alterações", "Agendar…", "Retirar da vitrine…" (confirmação
  em diálogo), "Excluir…" (confirmação em diálogo).
- **`PublishedBlock`**: seção "Publicado" em leitura; "Nunca publicado." quando não há versão
  publicada.
- **`ScheduleDialog`**: "Início" e "Fim (opcional)" (`datetime-local`), texto "Horários no fuso
  {rótulo do fuso}."; erros no campo: "Informe o início.", "Data inválida.", "O fim deve ser
  depois do início.", "O fim deve ser no futuro."; botões "Agendar" e "Cancelar".
- **`ContentImageField`**: prévia da imagem do rascunho (baixada com o token, `alt` próprio),
  "Enviar imagem"/"Trocar imagem" (input `file`, `accept="image/jpeg,image/png,image/webp"`),
  "Remover imagem" (confirmação). Recusas antes do envio: "Use uma imagem JPEG, PNG ou WebP." e "A
  imagem deve ter no máximo 5 MB."; do servidor: as mesmas mensagens para `unsupported_photo_type`
  e `photo_too_large`.
- **`SortableList`**: lista ordenável; cada item com alça "Mover {nome}" (botão focável). Teclado:
  espaço/Enter pega e solta, setas movem, Esc cancela; anúncios em português ("{nome} pego.",
  "{nome} movido para a posição N de M.", "{nome} solto na posição N.", "Movimento cancelado.").
  A tela mostra "Salvar ordem" e "Descartar ordem" quando a ordem local difere da do servidor.
- **`ProductPickerDialog`**: "Escolher produtos"; lista paginada (25) dos produtos publicados com
  nome e "Não aparece na loja" quando `visible = false`; itens já incluídos aparecem desabilitados
  com "Já incluído"; vazio: "Nenhum produto publicado. Publique produtos na aba Produtos
  publicados."; botões "Acrescentar" por item (coleção, um por vez) ou seleção múltipla com
  "Confirmar" (seção de destaques, respeitando o máximo de 24).

## `/vitrine/informacoes` — `StoreInformationScreen`

- Título "Informações da loja" (eyebrow "VITRINE"), `PublicationPanel` (sem retirar/agendar/
  excluir).
- "Rascunho": campos "Nome de exibição" (obrigatório), "Descrição", "E-mail de contato", "Telefone
  de contato", grupo "Endereço" ("Rua", "Número", "Complemento", "Bairro", "Cidade", "UF", "CEP"),
  grupo "Redes sociais" ("Instagram", "Facebook", "TikTok", "WhatsApp", "YouTube"), grupo "SEO"
  ("Título para buscadores", "Descrição para buscadores"), contador de caracteres nos limitados;
  botão "Salvar rascunho". Erros no campo: "Informe o nome de exibição.", "Use no máximo N
  caracteres.", "Telefone inválido.", "Informe a UF com 2 letras.", "Informe a UF junto com a
  cidade.", "CEP inválido.", "O link deve começar com https://.", "E-mail inválido.".
- "Logo" (`ContentImageField`): sem rascunho salvo, envio indisponível com "Salve o rascunho antes
  de enviar o logo."; `409 store_information_draft_missing` → mesma mensagem.
- "Publicado" (`PublishedBlock`): os mesmos campos em leitura e "Logo: enviado em …"/"Sem logo".
- Publicar sem rascunho → botão ausente; `409 store_information_draft_missing` → "Salve o rascunho
  antes de publicar.".

## `/vitrine/paginas` — `PagesScreen`

- Título "Páginas"; filtro "Situação" (Todas, Rascunho, Publicada, Agendada) no endereço
  (`situacao`), página no endereço (`pagina`); link "Nova página" (com permissão).
- Tabela: "Título" (link para o detalhe), "Endereço" (`/{slug}`), "Situação", "No ar",
  "Atualizada em".
- Vazio sem filtro: "Nenhuma página ainda."; com filtro: "Nenhuma página com essa situação.".

## `/vitrine/paginas/nova` — `PageCreateScreen` e `/vitrine/paginas/[paginaId]` — `PageDetailScreen`

- Campos: "Endereço" (slug; ajuda "Letras minúsculas, números e hífens."), "Título", "Conteúdo"
  (textarea, texto puro, contador até 20.000), "Título para buscadores", "Descrição para
  buscadores". Criar: "Criar página" → navega ao detalhe. Detalhe: "Salvar rascunho",
  `PublicationPanel`, `PublishedBlock`.
- Endereço bloqueado (leitura, com "Retire a página da vitrine para mudar o endereço.") quando a
  situação não é rascunho (`status !== 'draft'`); `409 page_slug_locked` → mesma mensagem; `409 page_slug_taken` → "Já existe uma página com este endereço." no campo.
- `409 content_published` → "Retire a página da vitrine antes de excluir."; `409
  invalid_transition` → "A página já está em rascunho." e releitura.

## `/vitrine/banners` — `BannersScreen`

- Título "Banners"; filtros "Situação" e "Posição" (Todas, Principal da home, Secundário da home)
  no endereço (`situacao`, `posicao`); link "Novo banner".
- Tabela: "Título" (link), "Posição", "Ordem", "Imagem" (Sim/Não), "Situação", "No ar".
- Vazio: "Nenhum banner ainda." / "Nenhum banner com esses filtros.".

## `/vitrine/banners/novo` — `BannerCreateScreen` e `/vitrine/banners/[bannerId]` — `BannerDetailScreen`

- Campos: "Posição" (select), "Ordem" (0 a 1000, inteiro), "Título", "Subtítulo", "Destino"
  (ajuda "Endereço https:// ou caminho da loja começando com /."). Erro: "Use um endereço https://
  ou um caminho começando com uma única /.", "A ordem deve ser um inteiro de 0 a 1000.".
- Criar: "Criar banner"; resposta ambígua → "Não foi possível confirmar a criação. Confira a lista
  de banners antes de tentar de novo." com link para a lista, sem reenvio.
- Detalhe: `ContentImageField`, "Salvar rascunho", `PublicationPanel`, `PublishedBlock` (com
  "Imagem: enviada em …"/"Sem imagem").
- Sem imagem: "Publicar" e "Agendar…" indisponíveis com "Envie uma imagem para publicar ou
  agendar."; `409 banner_image_required` → mesma mensagem.

## `/vitrine/colecoes` — `CollectionsScreen`

- Título "Coleções"; filtro "Situação" (Todas, Rascunho, Publicada); link "Nova coleção".
- Tabela: "Nome" (link), "Endereço", "Produtos" (quantidade), "Situação", "Atualizada em".
- Vazio: "Nenhuma coleção ainda.".

## `/vitrine/colecoes/nova` e `/vitrine/colecoes/[colecaoId]` — `CollectionDetailScreen`

- Campos: "Nome", "Endereço", "Descrição"; "Salvar". Endereço bloqueado enquanto publicada ("Retire
  a coleção da vitrine para mudar o endereço."); `409 collection_slug_locked` → mesma mensagem;
  `409 collection_slug_taken` → "Já existe uma coleção com este endereço.".
- Situação "Rascunho"/"Publicada" com "Publicar" ou "Retirar da vitrine…"; nota "As alterações da
  coleção valem na hora, sem rascunho." (ADR-028).
- "Produtos (N de 200)": `SortableList` com nome e "Não aparece na loja" quando aplicável, botão
  "Remover {nome}"; "Acrescentar produtos" abre o `ProductPickerDialog` (indisponível com 200);
  `409 collection_product_duplicate` → "Este produto já está na coleção.". Vazio: "Nenhum produto
  na coleção.".
- "Excluir coleção…" (confirmação); `409 collection_in_use` → "A coleção é usada na homepage.
  Remova a seção antes de excluir.".

## `/vitrine/homepage` — `HomepageScreen`

- Título "Homepage"; `PublicationPanel` (situação Rascunho/Publicada, "Publicar"/"Publicar
  alterações", "Retirar da vitrine…").
- "Rascunho (N de 30 seções)": `SortableList` de seções com resumo: "Banners — Principal da home",
  "Coleção em destaque — {nome da coleção ou 'Coleção removida'}", "Produtos em destaque — N
  produtos", "Texto — {título ou início do corpo}"; botões "Editar" e "Excluir" (confirmação).
  "Acrescentar seção" (indisponível com 30: "A homepage aceita no máximo 30 seções."). Vazio:
  "Nenhuma seção no rascunho.".
- `SectionFormDialog`: tipo (só ao criar) "Banners", "Coleção em destaque", "Produtos em destaque",
  "Texto"; campos conforme research R11; erros: "Escolha uma coleção.", "Escolha de 1 a 24
  produtos.", "Escreva o texto.". Resposta ambígua na criação → recarrega a homepage e mostra "Não
  foi possível confirmar a criação. Confira as seções antes de tentar de novo.".
- "Publicado": lista em leitura com os mesmos resumos; "Nunca publicado." / "Homepage retirada da
  vitrine.".
- `409 homepage_empty` → "Acrescente ao menos uma seção antes de publicar."; `409
  invalid_transition` → "A homepage já está fora da vitrine.".

## `/vitrine/configuracoes` — `SettingsScreen`

- "Endereço público": slug em leitura com "O endereço público não pode ser alterado.".
- "Vitrine": "Aberta"/"Fechada"; botão "Abrir a vitrine"/"Fechar a vitrine" com diálogo
  ("Abrir a vitrine? Os produtos publicados ficam visíveis para qualquer pessoa." / "Fechar a
  vitrine? A loja deixa de aparecer para os clientes.").
- "Fuso horário": select com os fusos brasileiros (rótulos como "Brasília (America/Sao_Paulo)");
  "Salvar fuso". "Moeda: Real (BRL)".
- "Domínios (N de 5)": lista com hostname, "Aguardando verificação"/"Verificado" e "Cadastrado em
  …"; "Remover {hostname}" (confirmação). Formulário "Domínio" + "Cadastrar domínio" (indisponível
  com 5: "A loja aceita no máximo 5 domínios."). Erros: "Informe só o domínio, como
  loja.exemplo.com.br (sem https://, caminho ou porta).", "Endereços IP e localhost não são
  aceitos."; `409 domain_taken` → "Este domínio já está em uso."; `422` → "Domínio inválido ou
  limite atingido.". Nota fixa: "Um domínio aguardando verificação não abre a loja. A verificação
  ainda não está disponível." Vazio: "Nenhum domínio cadastrado.".
- Sem `storefront.settings.manage`: tudo em leitura, sem botões nem formulário.
