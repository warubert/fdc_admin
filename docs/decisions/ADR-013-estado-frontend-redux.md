# ADR-013: Gerenciamento de estado do frontend administrativo

## Status

Accepted

## Contexto

A partir da Etapa 3 do [plano do Admin](../frontend_admin_plano.md), o
frontend precisa compartilhar entre telas a sessão, a identidade, a loja ativa
e as permissões, além de dados de catálogo, preço e estoque nas etapas
seguintes. A troca de loja deve descartar os dados da loja anterior, e o token
administrativo fica somente em memória. O app usa Next.js com App Router, que
renderiza componentes no servidor, onde estado global de módulo seria
compartilhado entre requisições.

## Decisão

- O estado global do app usa Redux Toolkit (`@reduxjs/toolkit`) com
  `react-redux`.
- O store é criado por `makeStore` em `frontend/src/store/store.ts`, com uma
  instância por requisição no servidor e por sessão no navegador, fornecida por
  um Client Component (`StoreProvider`) no layout raiz. Não há store
  singleton de módulo.
- Os slices são definidos por domínio com `createSlice` e registrados em
  `combineSlices`. Os componentes usam os hooks tipados de
  `frontend/src/store/hooks.ts`.
- O estado é mantido somente em memória, sem persistência no navegador. As
  Redux DevTools ficam desativadas em produção.
- Slices com dados de uma loja são limpos na troca de loja e no encerramento da
  sessão.
- Este ADR não adota RTK Query. As chamadas continuam usando o cliente tipado
  gerado dos contratos OpenAPI; adotar cache de dados do servidor exige
  decisão própria.

## Consequências

- Estado compartilhado e transições, como troca de loja e logout, ficam
  centralizados e testáveis com reducers puros.
- Componentes que leem ou alteram o store precisam ser Client Components.
- O estado é perdido ao recarregar a página, o que é coerente com o token
  somente em memória. Desde o
  [ADR-014](ADR-014-sessao-renovavel-refresh-cookie.md), a sessão é restaurada
  pelo cookie `HttpOnly` de refresh do backend, e a identidade é carregada de
  novo da API; nada do store é persistido.
- O estado deve conter somente dados serializáveis; valores monetários
  continuam como strings decimais exatas.
