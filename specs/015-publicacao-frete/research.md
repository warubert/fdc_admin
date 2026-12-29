# Research: Publicação de produto e frete

Sem `NEEDS CLARIFICATION` no contexto técnico; as decisões abaixo resolvem as escolhas de desenho.

## R1 — Módulos por domínio

- **Decision**: dois módulos novos, `frontend/src/storefront/` (publicação de produto; a etapa 22
  acrescenta o restante da vitrine) e `frontend/src/shipping/` (regras de entrega), com as camadas
  `domain`, `application`, `infrastructure`, `state` e `ui`, como `team/` e `materials/`.
- **Rationale**: publicação pertence ao contexto Storefront e frete ao contexto Shipping no
  backend (ADR-030, ADR-033); a constituição (V) exige publicação distinta do produto. Pôr a
  publicação no `catalog/` misturaria os conceitos.
- **Alternatives considered**: estender `catalog/` com o estado de publicação (rejeitado: mistura
  conceitos); um módulo único `sales/` (rejeitado: as etapas 21–23 têm contratos próprios).

## R2 — Erros e códigos refinados

- **Decision**: cada módulo define seu tipo de erro `{ kind: CatalogErrorKind; reason?: … }`, com
  `reason` restrito aos códigos do próprio contrato: vitrine `product_not_publishable` e
  `invalid_transition` (ambos com `kind = 'conflict'`); frete `shipping_regions_overlap` (com
  `kind = 'validation'`). Os gateways usam `errorWithCode`/`errorCode` de `catalogHttp.ts` com o
  conjunto conhecido do módulo; os thunks usam `catalogThunkCreator<Deps, E>()` com o tipo próprio.
- **Mapas de status**: vitrine leitura `{401,403,404:not_found,422:validation,503}`; publicar e
  retirar `{…,404,409:conflict,422,503}`; lista `{401,403,422,503}`; frete `GET {401,403,503}`,
  `PUT {401,403,413:validation (reason payload_too_large),422:validation,503}`. Status fora do mapa
  → `unexpected`.
- **Rationale**: não acoplar o catálogo a códigos da vitrine ou do frete; `catalogThunkCreator`
  já aceita o tipo de erro como parâmetro.
- **Alternatives considered**: acrescentar os códigos a `CatalogErrorReason` (rejeitado:
  acoplamento entre domínios).

## R3 — Faixas sobrepostas "no campo"

- **Decision**: o domínio `shipping/domain/shippingSettings.ts` detecta sobreposição localmente:
  as faixas válidas são ordenadas pelo início (CEP de 8 dígitos comparado como texto de tamanho
  fixo, sem conversão numérica) e cada par em que `inicio_b <= fim_a` é sobreposição (faixas
  fechadas; borda compartilhada conta). Cada região envolvida recebe o erro `overlap` com os nomes
  das outras regiões, exibido no campo da faixa. Com qualquer erro local, nada é enviado. A recusa
  do servidor `422 shipping_regions_overlap` (corrida ou divergência) mostra uma mensagem geral
  própria, sem apagar o formulário.
- **Rationale**: o aceite pede a sobreposição "no campo", mas o servidor não informa as regiões
  (ADR-033: os nomes vão só para o log). A detecção local orienta; o servidor continua a
  autoridade (Princípio I).
- **Alternatives considered**: só a mensagem geral do servidor (rejeitado: não cumpre o aceite);
  detectar só pares adjacentes sem listar todas as regiões (rejeitado: uma faixa larga pode
  sobrepor várias).

## R4 — Formulário único e estado

- **Decision**: o slice `shipping` guarda só a configuração lida/salva (`settings`, status, erro,
  `requestId`) e o estado da gravação; o rascunho do formulário (texto digitado) fica no
  componente `ShippingSettingsForm`, criado a partir da configuração (`toShippingDraft`) e
  convertido para o corpo do `PUT` por `toShippingInput` só quando a validação local passa. Depois
  do `200`, o formulário é reiniciado com a configuração devolvida. Identificadores locais
  (`key`) das regiões e modalidades no rascunho servem para chaves React e erros por campo e não
  vão no corpo.
- **Rationale**: AGENTS.md — estado de formulário fica no componente; o store guarda o que é
  compartilhado (o dado lido).
- **Alternatives considered**: rascunho no Redux (rejeitado: estado local de formulário);
  diálogo por região (rejeitado no clarify).

## R5 — Alterações não salvas

- **Decision**: o formulário registra `useUnsavedChanges(dirty)`, comparando o rascunho
  normalizado com o inicial. O `UnsavedChangesProvider` já protege a troca de loja e o logout.
  Para "sair da página", os links do menu em `AdminShell` passam a chamar `confirmDiscard()` antes
  de navegar (sem efeito quando nada está sujo), e o formulário registra `beforeunload` enquanto
  está sujo.
- **Rationale**: os formulários anteriores são diálogos modais, que bloqueiam o menu; o frete é a
  primeira página-formulário, e a spec (US2 cenário 9) pede a confirmação ao sair.
- **Alternatives considered**: só troca de loja e logout (rejeitado: não cobre o cenário 9);
  interceptar toda navegação do Next (rejeitado: sem API estável no App Router; especulativo).

## R6 — Publicação na página do produto

- **Decision**: `ProductPublicationSection` recebe `productId` e `catalogStatus` (do produto já
  carregado) e despacha `loadPublication` ao montar e quando `catalogStatus` muda (FR-006). O
  slice `storefront.publication` guarda o estado de um produto (`productId`, status, dado, erro,
  `requestId`); respostas de outro produto ou de pedido anterior são ignoradas. Sem
  `storefront.content.read`, a seção não é renderizada (nenhuma consulta). Publicar é direto;
  retirar abre `UnpublishDialog` (`Dialog` compartilhado). Em `409` com os dois códigos, mostra a
  mensagem própria e relê. O sucesso vai para a região de status da página (`onStatus`).
- **Rationale**: reaproveita o padrão das seções da página (`EntityPhotoSection`,
  `ProductVariantsSection`) e mantém produto e publicação em slices distintos.
- **Alternatives considered**: estado local na seção (rejeitado: as respostas precisam do
  descarte por troca de loja, já feito pelos slices + `settle`).

## R7 — Lista de publicados

- **Decision**: `/vitrine` mostra título "Vitrine", subtítulo "Produtos publicados" e a lista
  (nome com link para `/produtos/{id}`, estado no catálogo em português, "Visível"/"Oculto", data e
  hora da publicação), com `ListPagination` (25 por página; página na URL como `?pagina=`, lida por
  `parsePageParam`, como a lista de produtos), mostrando também o total devolvido pelo servidor
  ("N produtos publicados"). Sem `storefront.content.read`: `AccessDenied`, sem consulta.
- **Rationale**: escolha do clarify; reaproveita componentes de paginação.

## R8 — Datas

- **Decision**: `published_at` (segundos Unix) e `updated_at` (RFC 3339) são formatados com
  `Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' })` no fuso do navegador,
  por funções puras `formatUnixDateTime` e `formatIsoDateTime` em `shared/domain/dateTime.ts`, no
  mesmo formato de `inventory/domain/stockFormat.ts` (que já usa `Intl.DateTimeFormat('pt-BR')`).
- **Rationale**: o restante do painel mostra datas no fuso local (spec, Assumptions).

## R9 — Valores em reais e CEP

- **Decision**: tarifa e subtotal de frete grátis usam `parsePriceInput` (até duas casas,
  vírgula ou ponto, sem ponto flutuante) e um limite de 9.999.999,99 comparado como texto
  (inteiro de até 7 dígitos). Subtotal em branco → `null`. CEP: aceita espaços nas pontas e hífen
  opcional (`^\s*\d{5}-?\d{3}\s*$`), normalizado para 8 dígitos no corpo; exibido como
  `00000-000`.
- **Rationale**: contrato do frete (`Money` 0–9999999.99; `PostalCodeInput`), Princípio V.

## R10 — Rótulos de permissão e navegação

- **Decision**: `ADMIN_AREAS` ganha `{ id: 'storefront', label: 'Vitrine', href: '/vitrine',
  requiredPermission: 'storefront.content.read' }` e `{ id: 'shipping', label: 'Frete', href:
  '/frete', requiredPermission: 'shipping.read' }`, depois de "Materiais" e antes de "Equipe";
  ícones `Store` e `Truck` (lucide-react). `PERMISSION_LABELS` ganha "Ver a vitrine", "Gerir a
  vitrine", "Ver o frete" e "Gerir o frete".
