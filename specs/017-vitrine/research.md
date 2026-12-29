# Research: Vitrine (etapa 22)

Cada item: **Decisão**, **Racional**, **Alternativas**.

## R1. Módulos de domínio

- **Decisão**: dois módulos, como os donos do backend (ADR-028): `src/content/` (informações da
  loja com logo, páginas, banners com imagem) e `src/storefront/` (já existente com a publicação de
  produto; ganha coleções, homepage, configurações e domínios). Um slice por módulo: `content` (novo)
  e `storefront` (estendido). Portas `ContentGateway` (nova) e `StorefrontGateway` (estendida), ambas
  sobre `createAuthorizedClient<StorefrontPaths>` (um único arquivo de tipos gerados).
- **Racional**: DDD do Princípio VIII; o ADR-028 separa Content de Storefront e diz que coleções não
  são categorias; cada módulo fica com tamanho gerenciável.
- **Alternativas**: um módulo `storefront/` único (mistura donos de dados distintos, o mesmo motivo
  rejeitado no ADR-028); um módulo por entidade (sete slices, fragmentação sem ganho).

## R2. Navegação da área

- **Decisão**: `app/(painel)/vitrine/layout.tsx` monta `StorefrontAreaNav` (lista de links com
  `aria-current="page"`, rolagem horizontal própria do componente em tela pequena — sem transbordar a
  página — ou quebra em linhas) acima do conteúdo. Abas: "Produtos publicados" (`/vitrine`),
  "Informações" (`/vitrine/informacoes`), "Páginas", "Banners", "Coleções", "Homepage",
  "Configurações". Todas visíveis com `storefront.content.read`; a área do menu continua exigindo a
  mesma permissão. Criar página, banner e coleção abre rotas `/nova`/`/novo` (formulários longos);
  editar e operar ficam no detalhe; seções da homepage usam diálogos.
- **Racional**: FR-001; formulários de página (corpo até 20.000) não cabem bem em diálogo; o padrão
  rota de criação + detalhe já é usado em produtos.
- **Alternativas**: uma tela única com tudo (longa e lenta); diálogos para criar página/banner
  (corpo longo e envio de imagem dentro de diálogo).

## R3. Rascunho × publicado (FR-004)

- **Decisão**: cada detalhe mostra dois blocos com títulos fixos: "Rascunho" (formulário, ou leitura
  sem permissão) e "Publicado" (somente leitura; "Nunca publicado" quando `published = null`), mais
  um `PublicationPanel` com a situação ("Rascunho", "Publicada", "Agendada"), "No ar"/"Fora do ar"
  (de `is_live`), datas (publicado em, agendamento de/até, retirado em) e o aviso "Alterações não
  publicadas" quando `hasUnpublishedChanges(draft, published)` (função pura em
  `content/domain/contentDiff.ts` e `storefront/domain/homepage.ts`) for verdadeira. A comparação é
  campo a campo depois de normalizar `undefined`/`null`; para a imagem compara o `id`; para a
  homepage compara a sequência de seções por tipo e conteúdo (sem `id` e `position`, pois o
  publicado é cópia com novos ids). Coleções não têm rascunho separado (edição direta, ADR-028):
  mostram só a situação.
- **Racional**: SC-002; o servidor não devolve um indicador de diferença.
- **Alternativas**: abas "Rascunho/Publicado" (esconde a comparação); só o rascunho com a situação
  (não atende "distinguíveis").

## R4. Transições oferecidas

- **Decisão**: funções puras em `content/domain/publication.ts` (só orientam; o `409` decide):
  `canOfferPublish` = sempre para página/banner (publicar `published` repete sem efeito, então é
  oferecido como "Publicar alterações" quando há alterações não publicadas e como "Publicar" em
  `draft`/`scheduled`; escondido em `published` sem alterações); para banner também exige
  `has_image`; `canOfferSchedule` = página sempre, banner com `has_image`; `canOfferUnpublish` =
  `published` ou `scheduled`; `canOfferDelete` = `draft`. Coleção: publicar em `draft`, retirar em
  `published`; excluir sempre (com confirmação; `409 collection_in_use` decide). Homepage: publicar
  com ao menos uma seção no rascunho; retirar em `published`. Informações: publicar com rascunho
  existente; sem retirada (o contrato não tem).
- **Racional**: ADR-028 (transições e no-op); FR-005 a FR-007.

## R5. Fuso da loja e agendamento

- **Decisão**: o fuso vem de `GET /admin/storefront/settings` (`timezone`), lido uma vez pelo layout
  da vitrine (thunk `loadStorefrontSettings`, no slice `storefront`). Enquanto não carregar, datas
  são formatadas com `STORE_TIME_ZONE` (`America/Sao_Paulo`) e o diálogo de agendamento fica
  desabilitado com "Carregando o fuso da loja…"; se a leitura falhar, o diálogo usa
  `STORE_TIME_ZONE` e informa o fuso usado. `ScheduleDialog` usa `datetime-local` para "Início" e
  "Fim (opcional)", converte com `storeLocalToUnixSeconds(text, timeZone)` e valida no domínio:
  início obrigatório e válido; fim, quando presente, posterior ao início e ao momento atual (relógio
  injetado). Exibição: `formatStoreUnix(seconds, timeZone)` novo em `shared/domain/storeTime.ts`
  (dateStyle/timeStyle `short`, pt-BR).
- **Racional**: constituição (datas em UTC, conversão só na apresentação); o contrato de identidade
  não traz fuso, mas as configurações da vitrine trazem.
- **Alternativas**: sempre `STORE_TIME_ZONE` (erra para lojas em outro fuso); fuso do navegador
  (diverge do servidor e de quem compra).

## R6. Produtos em coleções e destaques

- **Decisão**: o seletor (`ProductPickerDialog`) lista os produtos publicados
  (`GET /admin/storefront/products`, paginado em 25, com "Página anterior/Próxima" e total),
  marcando os não visíveis ("Não aparece na loja") e desabilitando os já incluídos. Para mostrar os
  nomes dos produtos já referenciados, `loadProductNames(ids)` resolve cada id: primeiro pela lista
  de publicados (lida em páginas de 100 até o `total`, no máximo 10 páginas, uma vez por abertura de
  coleção ou homepage e guardada em `storefront.productNames`); ids não encontrados são lidos no
  catálogo (`GET /admin/catalog/products/{id}`, já na porta do catálogo) quando o usuário tem
  `catalog.products.read`; sem nome, mostra "Produto fora da vitrine". Os não encontrados na lista
  de publicados são marcados "Não aparece na loja" (FR-014). Para os publicados, `visible = false`
  também marca.
- **Racional**: clarify (escolha entre publicados); a coleção e a seção só trazem `product_ids`;
  `GET /storefront/products/{id}` não traz nome.
- **Alternativas**: ler o catálogo para todos (N requisições); mostrar só ids (ilegível).

## R7. Imagens (logo e banner)

- **Decisão**: `shared/domain/imageFile.ts` com `checkImageFile(file)` → `ok` | `unsupported_type`
  | `too_large` (tipos `image/jpeg`, `image/png`, `image/webp`; até 5 242 880 bytes), usado antes do
  envio. Envio com o arquivo cru como corpo (`rawBody` de `src/media/` extraído para
  `shared/infrastructure/rawBody.ts` e reutilizado pelos dois), `PUT .../logo` e `PUT .../banners/{id}/image`;
  remoção por `DELETE`. Download do rascunho por `GET` com `parseAs: 'blob'` e token, exibido por URL
  de objeto (`objectUrls` do store), revogada ao desmontar, ao trocar a imagem e na troca de loja
  (`useContentImageUrl`, mesmo desenho de `media/ui/useEntityPhotoUrl.ts`). A versão publicada mostra
  só "Com imagem (enviada em …)" ou "Sem imagem": o contrato admin não tem rota para baixar a imagem
  publicada. `409 store_information_draft_missing` e `422 photo_too_large`/`unsupported_photo_type`
  têm mensagem própria.
  Respostas: `PUT` de imagem devolve só a `ContentImage`; o thunk então relê o recurso dono
  (informações ou banner) para atualizar `has_image`/`draft.image`. `DELETE` responde `204` (logo
  ausente responde `404`, tratado como "já removido" com releitura).
- **Racional**: FR-016 a FR-018; ADR-029.
- **Alternativas**: baixar a imagem publicada pela API pública (outra superfície; a loja pode estar
  fechada).

## R8. Erros

- **Decisão**: `ContentError`/`StorefrontError` = `{ kind: CatalogErrorKind; reason?: ...;
  retryAfterSeconds?: number }`. Motivos: `store_information_draft_missing`, `page_slug_taken`,
  `page_slug_locked`, `content_published`, `invalid_transition`, `banner_image_required`,
  `photo_too_large`, `unsupported_photo_type` (content); `collection_slug_taken`,
  `collection_slug_locked`, `collection_in_use`, `collection_product_duplicate`, `homepage_empty`,
  `domain_taken`, `invalid_transition`, `product_not_publishable` (storefront). Mapa de status:
  `401 unauthorized`, `403 forbidden`, `404 not_found`, `409 conflict` (com `reason` só quando o
  código é conhecido para a operação), `413`/`422 validation`, `503 unavailable`, rede `network`,
  outro `unexpected`. `429` vira `kind: 'unavailable'` com `retryAfterSeconds`
  (`parseRetryAfter`), como na etapa 21 (o contrato não documenta `429`, a constituição exige
  `Retry-After`). `StorefrontError` existente é estendido com os motivos novos sem mudar o
  comportamento da publicação de produto.
- **Racional**: reaproveita `settle`/`catalogThunkCreator`; SC-004.
- **Alternativas**: novo `kind` `rate_limited` (refatoração fora do escopo).

## R9. Criação não idempotente

- **Decisão**: criar banner e criar seção nunca são repetidos. Se o resultado for `network` ou
  `unexpected`, a tela recarrega a lista de banners (ou a homepage) e mostra "Não foi possível
  confirmar a criação. Confira a lista antes de tentar de novo."; o botão de criar só volta a
  ficar ativo depois da releitura. Para páginas e coleções, a mesma regra vale (o slug único evita
  duplicata, e `409 *_slug_taken` após resposta ambígua orienta a conferir a lista).
- **Racional**: FR-015; contrato ("a retry creates another draft").

## R10. Ordenação por arraste (clarify)

- **Decisão**: `shared/ui/SortableList.tsx` sobre `@dnd-kit/core` + `@dnd-kit/sortable`:
  `PointerSensor` (mouse), `TouchSensor` (com pequeno atraso para não brigar com a rolagem) e
  `KeyboardSensor` com `sortableKeyboardCoordinates`; alça de arraste com rótulo "Mover {nome}";
  anúncios em português (`announcements` e `screenReaderInstructions`). O componente só recebe
  `items` e emite `onReorder(ids)`; a tela guarda a ordem local, mostra "Salvar ordem" e
  "Descartar" quando difere da ordem do servidor, envia a permutação completa
  (`PUT .../products/order`, `PUT .../sections/order`) e aplica a resposta. Função pura
  `moveItem(ids, from, to)` e `sameOrder(a, b)` no domínio compartilhado. Ordem não salva conta como
  alteração não salva (`useUnsavedChanges`). Em jsdom, os testes usam o teclado (espaço, setas,
  espaço) e verificam o `onReorder`.
- **Racional**: clarify; SC-008; `arrayMove` do dnd-kit não entra no domínio (domínio sem
  dependência de UI).
- **Alternativas**: ver Complexity Tracking do plano.

## R11. Homepage

- **Decisão**: `HomepageScreen` mostra "Rascunho" (lista ordenável de seções com resumo por tipo e
  ações Editar/Excluir) e "Publicado" (leitura). `SectionFormDialog` com tipo escolhido só na
  criação: "Banners" (posição: principal/secundário), "Coleção em destaque" (select das coleções da
  loja, lidas por `loadCollectionOptions`: `GET /collections?limit=100` em páginas até esgotar, no
  máximo 10 páginas; + título opcional), "Produtos em destaque" (seletor de publicados, 1 a 24, com ordem por
  arraste + título opcional), "Texto" (título opcional + corpo até 20.000). Editar mantém o tipo
  (`PUT` de seção do mesmo tipo). Respostas, conferidas no contrato: criar (`201`) e editar (`200`)
  devolvem a `Section`, que o slice acrescenta ao fim ou substitui em `draftSections`; excluir
  responde `204` e o slice remove a seção do rascunho; ordem, publicar e retirar devolvem a
  `Homepage` inteira, que substitui o estado. Depois de criar, editar ou excluir, o aviso de
  alterações não publicadas é recalculado localmente.
  O resumo da seção de coleção usa o nome dessa mesma lista; id ausente aparece como "Coleção
  removida".
- **Racional**: FR-013, FR-013a/b.

## R12. Configurações e domínios

- **Decisão**: `SettingsScreen` com "Endereço público" (slug, leitura), "Vitrine" (Aberta/Fechada,
  botão "Abrir a vitrine"/"Fechar a vitrine" com diálogo de confirmação), "Fuso horário" (select de
  `BRAZIL_TIME_ZONES` com rótulos em português; botão "Salvar fuso") e "Moeda: Real (BRL)". O `PUT`
  envia `{ is_open, timezone, currency: 'BRL' }` completo. "Domínios": lista com hostname, situação
  ("Aguardando verificação"/"Verificado") e data; formulário "Cadastrar domínio" com validação em
  `storefront/domain/domain.ts` (minúsculo após aparar, 4–253 caracteres, rótulos `[a-z0-9-]`, sem
  `://`, `/`, `:`, `*`, IP ou `localhost`, com ponto) e limite de 5; "Remover" com confirmação; nota
  fixa "Um domínio aguardando verificação não abre a loja. A verificação ainda não está
  disponível." Ações só com `storefront.settings.manage`.
- `BRAZIL_TIME_ZONES`: `America/Noronha`, `America/Belem`, `America/Fortaleza`, `America/Recife`,
  `America/Araguaina`, `America/Maceio`, `America/Bahia`, `America/Sao_Paulo`,
  `America/Campo_Grande`, `America/Cuiaba`, `America/Santarem`, `America/Porto_Velho`,
  `America/Boa_Vista`, `America/Manaus`, `America/Eirunepe`, `America/Rio_Branco`. Um fuso vindo do
  servidor fora da lista é exibido como está e mantido no select.
- **Racional**: FR-019 a FR-021; ADR-028.

## R13. Listas e paginação

- **Decisão**: páginas, banners e coleções usam `limit=25` e `offset`, com página no endereço
  (`?pagina=N`) e filtro de situação no endereço (`?situacao=draft|published|scheduled`, só páginas
  e banners; coleções `draft|published`); o contrato não traz total, então "Próxima página" usa
  `hasNextPage` de `catalog/domain/listPagination.ts`. Banners exibem a posição e a ordem como
  colunas (a lista vem ordenada por posição e ordem). Domínios vêm todos (até 5).
- **Racional**: padrão das listas existentes (pedidos).

## R14. Permissões e rótulos

- **Decisão**: selectors `selectCanReadStorefront` (`storefront.content.read`),
  `selectCanManageContent` (`storefront.content.manage`), `selectCanManageStorefrontSettings`
  (`storefront.settings.manage`). Sem `storefront.content.read`, cada tela mostra `AccessDenied` sem
  consultar. `team/domain/permissionLabels.ts` ganha `storefront.settings.manage` → "Gerir
  configurações da vitrine" (os dois rótulos de conteúdo já existem).
- **Racional**: FR-002; tabela de permissões por papel (frontend_simplificacao.md).

## R15. Documentação

- **Decisão**: após o aceite, o plano do Admin marca a etapa 22 como concluída com "Evidências da
  etapa 22"; `frontend/README.md` ganha a seção "Vitrine" (módulos, rotas, permissões, dnd-kit).
- **Racional**: constituição (encerramento com evidências); padrão das etapas anteriores.
