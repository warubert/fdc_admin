# FDC Admin

Painel administrativo em Next.js, React, TypeScript e Tailwind CSS. Inclui login, sessão,
logout e seleção e troca de loja; operações de catálogo e estoque ainda não
foram implementadas.

## Desenvolvimento

Pré-requisitos: NVM e npm. A versão exata do Node está definida em
[`.nvmrc`](../.nvmrc). Na pasta `frontend`:

```bash
nvm install
nvm use
npm ci
cp .env.example .env.local
npm run dev
```

O endereço local padrão é `http://localhost:5173`. `NEXT_PUBLIC_API_BASE_URL` define a
origem do backend, sem `/api/v1` e sem segredos; o padrão é
`http://localhost:3000`. Use `localhost`, não `127.0.0.1`: o cookie de refresh
da sessão é `SameSite=Strict` e só acompanha chamadas entre origens do mesmo
site. Configure no backend `CORS_ALLOWED_ORIGINS` com a origem exata do
frontend. Se outra porta for usada, ajuste também o CORS. O
backend e as instruções de bootstrap estão descritos no
[plano do Admin](../docs/frontend_admin_plano.md).

A variável é pública e incorporada ao build. Quem usava `VITE_API_BASE_URL`
precisa atualizar seu arquivo de ambiente local para `NEXT_PUBLIC_API_BASE_URL`.

O cliente usa tipos gerados dos contratos OpenAPI de identidade, catálogo,
estoque, matérias-primas, vitrine, frete, pedidos, notificações e cupons. Após
alterar qualquer um deles, regenere e versione os tipos:

```bash
npm run api:generate
```

## Estado da aplicação

O estado global usa [Redux Toolkit](https://redux-toolkit.js.org/) e
`react-redux`. O store é criado em `src/store/store.ts` por `makeStore`, uma
instância por requisição no servidor e por sessão no navegador, e é fornecido
pelo `StoreProvider` no layout raiz. Use os hooks tipados de
`src/store/hooks.ts`. O estado fica somente em memória e as Redux DevTools
ficam ativas apenas fora de produção. As regras estão nas
[instruções do frontend](AGENTS.md#estado-da-aplicação) e no
[ADR-013](../docs/decisions/ADR-013-estado-frontend-redux.md).

## Estilos

Os estilos usam [Tailwind CSS](https://tailwindcss.com/) v4, integrado ao
Turbopack pelo loader `@tailwindcss/turbopack` em `next.config.mjs`. A única
folha de estilos é `src/app/globals.css`, que importa o Tailwind e define:

- em `@theme`, os tokens visuais (cores como `brand`, `ink`, `line`, `danger`
  e as fontes `sans` e `display`), que geram utilitários como `bg-brand`,
  `text-ink-soft` e `font-display`;
- em `@layer base`, só regras do documento inteiro (fonte, cores e foco
  visível).

Os componentes usam utilitários direto no `className`. Combinações repetidas
ficam em módulos de estilos: `src/shared/ui/styles.ts` (por exemplo,
`buttonClass({ variant, size })`, `inputClass`, `dialogPanelClass(size)`),
`src/identity/ui/styles.ts` e `src/catalog/ui/categoriesStyles.ts`. Use os
tokens em vez de cores arbitrárias e não crie novas classes globais. O
`prettier-plugin-tailwindcss` ordena as classes ao rodar `npm run format`. As
regras estão nas [instruções do frontend](AGENTS.md#estilos) e no
[ADR-024](../docs/decisions/ADR-024-estilos-frontend-tailwind.md).

## Identidade administrativa

O módulo `src/identity/` concentra login, sessão, logout e seleção de loja,
organizado em camadas:

- `domain/`: tipos e funções puras (`toIdentity`, `resolveTenantEntry`,
  `navigationAreas`, `sanitizeReturnTo`, `parseRetryAfter`, `isSessionExpired`,
  `isRenewalDue`),
  sem React, Next, Redux ou HTTP.
- `application/`: portas (`IdentityGateway`, `CredentialStore`, `RequestScope`,
  `Clock`) e os thunks `login`, `restoreSession`, `renewSession`,
  `loadIdentity`, `enterAfterLogin`, `selectTenant`, `handleForbidden`, `logout`
  e `endSession`. Os thunks recebem
  as dependências como `extraArgument` de `makeStore(deps)`; os testes injetam
  o fake de `application/testing/`.
- `infrastructure/`: `httpIdentityGateway`, que converte as respostas do
  cliente tipado em `Result` com `IdentityError` e nunca lança exceções.
- `state/`: slices `session` e `identity`, selectors e os eventos
  compartilhados.
- `ui/`: Client Components (`LoginForm`, `SessionGate`, `TenantPicker`,
  `TenantSwitcher`, `AdminShell`, `LogoutButton`, `SessionExpiryWatcher`,
  `UnsavedChangesProvider` e avisos).

As rotas são `/login` (pública) e o grupo `(painel)`, cujo layout envolve as
páginas com `SessionGate`, que decide no navegador entre login, carregamento,
seleção de loja e a página. Novas áreas autenticadas entram nesse grupo e em
`ADMIN_AREAS` (`domain/navigation.ts`), com a permissão exigida.

O token bearer de acesso (15 minutos) fica só em memória, no `CredentialStore`
de cada store, fora do estado Redux. Nenhuma ação despachada carrega senha ou
token. A continuidade da sessão usa o refresh token que o backend mantém no
cookie `HttpOnly` `fdc_admin_refresh`
([ADR-014](../docs/decisions/ADR-014-sessao-renovavel-refresh-cookie.md)); o
frontend nunca o lê nem grava:

- ao carregar a página sem sessão em memória, `SessionGate` e a tela de login
  despacham `restoreSession` uma única vez (`session.restore`). Com o cookie
  válido, a sessão volta com a loja ativa; sem ele, o gate redireciona ao login;
- `SessionExpiryWatcher` despacha `renewSession` um minuto antes de
  `expiresAt`. Recusa (`401`/`403`) encerra a sessão como expirada; falha de rede
  tenta de novo a cada 15 s até expirar;
- `gateway.refresh()` é _single-flight_: o token é de uso único, e duas
  renovações simultâneas fariam o backend revogar a sessão por reuso. Login,
  refresh e logout usam `credentials: 'include'`; as demais rotas, não.

### Cliente autenticado

`createAuthorizedClient` (`src/api/client.ts`) injeta `Authorization: Bearer`
a partir do `CredentialStore` e, ao receber `401`, chama `onUnauthorized` uma
vez por token; chamadas simultâneas compartilham o resultado. O `makeStore`
tenta `renewSession` e, se o servidor recusar, encerra a sessão como revogada.
Com a sessão renovada, o cliente repete uma vez as consultas `GET`/`HEAD` com o
novo token; mutações devolvem o `401` original, sem repetição implícita. Os
`401` de `POST /api/v1/auth/logout` e `/refresh` são tratados pelos próprios
thunks. O cliente não
registra URLs, cabeçalhos ou corpos. Gateways das próximas etapas devem usá-lo
com o `CredentialStore` e o sinal do `RequestScope` do store.

### Dados por loja: `tenantContextReset` e `sessionEnded`

Os eventos de `src/identity/state/events.ts` avisam os outros domínios:

- `tenantContextReset({ reason: 'switch' | 'lost' })`: a loja ativa mudou ou
  deixou de valer; incrementa `tenantContextVersion`.
- `sessionEnded({ reason })`: a sessão terminou (`logout`,
  `logout_unconfirmed`, `expired` ou `revoked`).

Todo slice com dados de uma loja (catálogo, preço, estoque) deve voltar ao
estado inicial nos dois eventos, em `extraReducers`, e seus thunks devem
capturar `selectTenantContextVersion` no início e descartar o resultado se a
versão mudou. A troca de loja também aborta as requisições abertas pelo
`RequestScope`. Cada slice deve ter um teste que prove esse comportamento
(exemplo em `src/identity/state/us3.test.ts`).

Formulários com alterações não salvas registram-se com
`useUnsavedChanges(isDirty)`; a troca de loja e o botão Sair pedem confirmação
por `useConfirmDiscard()`.

## Catálogo: categorias

A área "Categorias" (`/categorias?pagina=N`, permissão `catalog.products.read`;
criar, editar e excluir exigem `catalog.products.write`) fica em `src/catalog/`,
nas mesmas camadas da identidade:

- `domain/`: `Category`, rascunho e conversões para a API (`toCreateInput`,
  `toUpdateInput`), paginação (25 por página) e hierarquia (`parentOptions`
  exclui a categoria em edição e suas descendentes).
- `application/`: porta `CategoryGateway` e os thunks `loadCategoryPage`,
  `loadCategoryIndex` (até 1.000 categorias para as opções de pai),
  `createCategory`, `updateCategory` e `deleteCategory`, que descartam
  respostas de outro contexto de loja e chamam `handleForbidden` no `403`.
- `infrastructure/`: `httpCategoryGateway`, sobre `createAuthorizedClient`.
- `state/`: slice `categories` (limpo em `tenantContextReset` e `sessionEnded`)
  e selectors.
- `ui/`: `CategoriesScreen`, tabela, paginação e os diálogos de formulário e
  de exclusão, sobre o `Dialog` acessível de `src/shared/ui/`.

Formulários e mensagens seguem
[`specs/002-categorias-catalogo/contracts/ui-routes.md`](../specs/002-categorias-catalogo/contracts/ui-routes.md).

## Vitrine

A área "Vitrine" (`/vitrine`, etapas 20 e 22) reúne, sob uma navegação própria,
o que a loja pública mostra. Os dados ficam em dois módulos, nas mesmas camadas
do restante (`domain/`, `application/`, `infrastructure/`, `state/`, `ui/`):

- `src/content/`: informações da loja com logo, páginas e banners com imagem.
- `src/storefront/`: produtos publicados, coleções, homepage, configurações e
  domínios.

| Rota                                         | Conteúdo                               |
| -------------------------------------------- | -------------------------------------- |
| `/vitrine`                                   | produtos publicados                    |
| `/vitrine/informacoes`                       | informações da loja e logo             |
| `/vitrine/paginas`, `/nova`, `/[paginaId]`   | páginas                                |
| `/vitrine/banners`, `/novo`, `/[bannerId]`   | banners                                |
| `/vitrine/colecoes`, `/nova`, `/[colecaoId]` | coleções e ordem dos produtos          |
| `/vitrine/homepage`                          | seções em rascunho e publicadas        |
| `/vitrine/configuracoes`                     | vitrine aberta/fechada, fuso, domínios |

Permissões: `storefront.content.read` permite ver todas as telas;
`storefront.content.manage`, alterar o conteúdo; `storefront.settings.manage`,
alterar configurações e domínios. A permissão só orienta a interface: o backend
é a autoridade.

- Rascunho e publicado são separados; publicar, agendar e retirar ficam
  indisponíveis enquanto há alteração não salva.
- Imagens (JPEG, PNG ou WebP até 5 MB) são baixadas com o token e exibidas por
  URL de objeto, revogada ao trocar a imagem, sair da tela ou trocar de loja.
- A ordem (produtos de coleção e de seção, seções da homepage) usa `dnd-kit`,
  com mouse, toque e teclado (`src/shared/ui/SortableList.tsx`), e só vai ao
  servidor em "Salvar ordem".
- Criações não são repetidas: numa resposta ambígua a tela relê a lista.
- Datas usam o fuso das configurações da vitrine.

Contratos em
[`specs/017-vitrine/contracts/`](../specs/017-vitrine/contracts/) e roteiro
manual em
[`specs/017-vitrine/quickstart.md`](../specs/017-vitrine/quickstart.md).

## Frete

A área "Frete" (`/frete`) fica em `src/shipping/` e tem duas partes:

- **SuperFrete**: conexão por token colado pelo lojista, ativação, CEP de origem
  e mínimo do frete grátis. Some quando a API responde `available: false`.
- **Tabela por região**: usada sozinha ou como reserva, quando o SuperFrete não
  pode cotar ([ADR-039](../docs/decisions/ADR-039-frete-pelo-superfrete-com-tabela-de-reserva.md)).

O token só existe no campo do formulário até a resposta: vai ao thunk dentro de
uma função, como a senha do login, e não passa pelo store nem pelas ações. Ver
exige `shipping.read`; alterar, `shipping.manage`.

O peso e as medidas do produto embalado ficam no formulário do produto. O `PUT`
do produto apaga o que não for enviado, então `package` vai sempre.

## Cupons

A área "Cupons" (etapa 25) fica em `src/promotions/`, nas mesmas camadas do
restante.

| Rota                | Conteúdo                                    |
| ------------------- | ------------------------------------------- |
| `/cupons`           | lista, filtro por situação e paginação      |
| `/cupons/novo`      | criação                                     |
| `/cupons/[cupomId]` | edição e arquivamento; arquivado só leitura |

`promotions.read` permite ver a área; `promotions.manage`, criar, editar e
arquivar. As datas usam o fuso das configurações da Vitrine; sem acesso a elas,
valem no fuso de Brasília, com aviso. "Programado", "Vencido" e "Esgotado" são
calculados na tela.

## Verificações

```bash
npm run lint
npm test
npm run build
```

A verificação de lint executa Oxlint e ESLint. O ESLint usa as regras do Next,
TypeScript e React Hooks; arquivos OpenAPI gerados são ignorados.

Para verificar ou aplicar a formatação com Prettier:

```bash
npm run format:check
npm run format
```

A CI executa checks separados de lint, Prettier, testes e build. Ela também
regenera os tipos e verifica se os arquivos versionados estão atualizados; os
tipos OpenAPI gerados não são formatados automaticamente. Testes de domínio,
slices, thunks e gateway rodam no ambiente `node`; testes de componentes
interativos usam Testing Library com `// @vitest-environment jsdom` no início
do arquivo. Os testes usam respostas simuladas; a integração real com o backend
é validada pelos roteiros de
[`specs/001-identidade-admin/quickstart.md`](../specs/001-identidade-admin/quickstart.md)
e [`specs/002-categorias-catalogo/quickstart.md`](../specs/002-categorias-catalogo/quickstart.md).

## Execução de produção local

Após gerar o build, execute:

```bash
npm run build
npm start
```

`npm run preview` também inicia o servidor de produção após o build.
