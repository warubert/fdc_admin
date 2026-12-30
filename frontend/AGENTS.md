<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

# Instruções para Agentes de Desenvolvimento

Este arquivo reúne as instruções operacionais do frontend administrativo. Leia
o [plano do Admin](../docs/frontend_admin_plano.md), a
[arquitetura](../docs/arquitetura_plano.md) e os contratos OpenAPI relevantes
antes de implementar uma etapa. Se houver divergência com uma decisão posterior,
esclareça antes de escolher uma regra silenciosamente.

## Escopo e fluxo de trabalho

- Trabalhe somente na etapa ou tarefa solicitada; não antecipe login, catálogo,
  estoque ou outras telas de etapas futuras sem autorização.
- Preserve alterações existentes. Não faça commit, push, crie branch ou execute
  limpeza destrutiva sem solicitação explícita.
- Quando uma nova branch for solicitada, confira a árvore de trabalho, a base
  `origin/main` e as dependências da etapa; não descarte mudanças nem mude de
  base silenciosamente. A `main` é protegida e recebe alterações por PR.
- Antes de editar, identifique o comportamento, a fronteira responsável, os
  riscos de autorização e tenant, e uma verificação focada que possa falhar.
- Faça a menor alteração coerente com o aceite. Atualize testes e documentação
  quando necessário, sem enfraquecer verificações para obter um resultado verde.
- Marque uma etapa concluída somente depois de validar seu aceite. Informe os
  arquivos alterados, verificações realizadas, bloqueios e trabalho restante.

## Práticas de desenvolvimento

Sempre que possível, desenvolva com TDD, DDD, Clean Architecture e SOLID. Isso
vale também para trabalho conduzido pelo Spec Kit (`/speckit-plan`,
`/speckit-tasks`, `/speckit-implement`): o plano e as tarefas geradas devem
refletir essas práticas, e a implementação deve segui-las.

- **TDD:** cada tarefa começa por um teste que falha; implemente a menor
  solução e refatore com os testes verdes. No Spec Kit, as tarefas de teste
  vêm antes das de implementação.
- **DDD:** organize o código por domínio do negócio (identidade, catálogo,
  estoque, matérias-primas) e use a linguagem dos contratos e do plano.
  Mantenha produto, variante, preço e estoque como conceitos distintos; o
  preço pertence ao catálogo (preço do produto e preço próprio opcional da
  variante), e o custo da variante é calculado pelo backend.
- **Clean Architecture:** regras e transformações do domínio não dependem de
  React, Next, Redux ou HTTP. Componentes cuidam da apresentação, slices e
  hooks orquestram o estado, e o acesso à API fica isolado no cliente tipado.
- **Redux:** o estado compartilhado fica em slices por domínio. Escreva
  primeiro os testes de reducers e selectors, que são funções puras; mantenha
  regras de domínio em funções puras usadas pelos reducers e chamadas à API
  fora deles. Detalhes em [Estado da aplicação](#estado-da-aplicação).
- **SOLID:** prefira módulos e componentes com uma responsabilidade, dependa de
  abstrações nas fronteiras (por exemplo, o cliente da API) e não altere
  comportamento existente para acomodar casos novos.
- Essas práticas não justificam camadas ou abstrações especulativas: aplique-as
  na medida da necessidade concreta da tarefa. Quando não for possível
  segui-las, registre o motivo no plano ou no relato final.

## Arquitetura e contratos

- O frontend usa Next.js, React, TypeScript e Tailwind CSS. Siga os blocos de instruções do
  Next acima e consulte a documentação instalada antes de alterar código Next.
- O backend é a autoridade para tenant, permissões, preço efetivo, estoque,
  custo, margem e regras de negócio. A interface orienta o usuário, mas não substitui essas
  validações; trate respostas de autenticação, autorização e erro da API.
- Use os contratos OpenAPI em `../docs` e o cliente tipado existente. Após
  alterar contratos, regenere os tipos com `npm run api:generate` e versione
  contratos e tipos gerados juntos; não edite os tipos manualmente.
- A seleção de tenant é validada pelo backend. Ao trocar de loja, descarte dados
  e respostas pendentes do contexto anterior e não envie um tenant arbitrário
  como autoridade em operações de negócio.
- Mantenha credenciais e tokens fora de logs, código e arquivos versionados. O
  token de acesso fica somente em memória; a sessão é restaurada e renovada pelo
  cookie `HttpOnly` de refresh do backend
  ([ADR-014](../docs/decisions/ADR-014-sessao-renovavel-refresh-cookie.md)),
  que o frontend nunca lê nem grava. Envie credenciais só às rotas de
  autenticação e mantenha o Admin _same-site_ com a API (localmente,
  `localhost` nos dois lados). Variáveis `NEXT_PUBLIC_` são públicas e nunca
  devem conter segredos.
- Preserve valores monetários como decimais exatos conforme o contrato e não
  arredonde silenciosamente. Respeite idempotência e `Idempotency-Key` quando
  exigidos; não repita mutações ambiguamente. Trate `429` e `Retry-After`.

## Estado da aplicação

- O estado global do app usa Redux Toolkit com `react-redux`, conforme o
  [ADR-013](../docs/decisions/ADR-013-estado-frontend-redux.md). A configuração
  fica em `src/store`: `store.ts` (`makeStore` e tipos), `hooks.ts` e
  `StoreProvider.tsx`, montado no layout raiz.
- Antes de criar ou alterar slices, selectors ou efeitos, consulte os guias que
  acompanham o Redux Toolkit instalado em
  `node_modules/@reduxjs/toolkit/skills/` (por exemplo,
  `model-redux-state/design-state-ownership` e
  `model-redux-state/build-slices-and-selectors`). Siga este arquivo quando
  houver divergência; RTK Query não foi adotado (ADR-013).
- Coloque no store somente estado compartilhado entre telas, como sessão, loja
  ativa e permissões; estado de formulário e de interação local fica no
  componente, e dados derivados são calculados por selectors.
- Crie slices com `createSlice`, um por domínio, e registre-os em
  `combineSlices` no `store.ts`. Nos componentes, use somente os hooks
  tipados `useAppDispatch`, `useAppSelector` e `useAppStore`.
- Não crie um store global de módulo: `makeStore` gera uma instância por
  requisição no servidor e por sessão no navegador. Server Components não leem
  nem alteram o store; componentes que o usam são Client Components.
- O estado fica somente em memória: não use `redux-persist`, `localStorage` ou
  cookies para persisti-lo, não registre o estado ou ações em logs e mantenha
  as DevTools desativadas em produção.
- Dados de uma loja devem ser descartados ao trocar de loja ou encerrar a
  sessão; slices com dados por tenant precisam reagir a essas ações.
- Guarde somente dados serializáveis. Valores monetários permanecem como
  strings decimais exatas; produto e variante (com seus preços), estoque,
  custos e fotos ficam em estados distintos.

## Estilos

- Os estilos usam Tailwind CSS v4, conforme o
  [ADR-024](../docs/decisions/ADR-024-estilos-frontend-tailwind.md). Antes de
  mudar a integração, consulte o guia de CSS da documentação instalada do Next
  (`node_modules/next/dist/docs/app/getting-started/css.md`).
- Estilize com utilitários no `className`. Não crie arquivos CSS por componente
  nem classes globais novas; `src/app/globals.css` contém somente o import do
  Tailwind, os tokens em `@theme` e regras de `@layer base` para o documento
  inteiro.
- Use os tokens de cor e fonte (`bg-brand`, `text-ink-soft`, `border-line`,
  `font-display`). Para uma cor nova, crie um token em `@theme` em vez de usar
  valores arbitrários como `bg-[#304c42]`.
- Reutilize os módulos de estilos antes de repetir combinações:
  `src/shared/ui/styles.ts` (botões, campos, diálogos, títulos) e os módulos de
  cada domínio, como `src/identity/ui/styles.ts`. Uma combinação usada em mais
  de um lugar deve ir para esses módulos ou virar componente.
- Variantes devem ser mapas completos e exclusivos (veja `buttonClass`): não
  concatene classes que definem a mesma propriedade, porque a ordem no
  `className` não decide qual vence.
- Expresse estados com variantes ligadas a atributos semânticos e de
  acessibilidade (`aria-invalid:`, `aria-busy:`, `aria-[current=true]:`,
  `disabled:`, `empty:`) e preserve o foco visível definido em `globals.css`.
- Testes não localizam elementos por classe CSS; use papéis, rótulos e
  elementos semânticos.
- Mantenha as classes ordenadas pelo `prettier-plugin-tailwindcss`
  (`npm run format`); o `format:check` da CI falha se a ordem divergir.

## Qualidade e validação

- Use a versão de Node definida em [`.nvmrc`](../.nvmrc) e as dependências do
  lockfile; não atualize versões sem necessidade da tarefa.
- Para comportamento novo ou correção, escreva ou adapte primeiro um teste que
  demonstre o comportamento, confirme a falha, implemente a menor solução e
  execute o teste novamente. Mantenha os testes próximos dos módulos, conforme
  o padrão existente; para documentação, use uma verificação objetiva.
- Cubra permissões, troca de tenant, erros e estados de carregamento quando
  fizerem parte da alteração. Testes com mocks não substituem integração real
  quando a integração for parte do aceite.
- Antes de cada push solicitado, execute os comandos correspondentes ao workflow
  [Frontend](../.github/workflows/frontend.yml), a partir de `frontend`:

```bash
npm ci
npm run lint
npm run format:check
npm test
npm run api:generate
git ls-files --error-unmatch src/api/generated/identity.ts src/api/generated/catalog.ts src/api/generated/inventory.ts src/api/generated/materials.ts src/api/generated/storefront.ts src/api/generated/shipping.ts src/api/generated/orders.ts src/api/generated/notifications.ts src/api/generated/promotions.ts
git diff --exit-code -- src/api/generated
npm run build
```

- Se algum gate falhar ou estiver bloqueado, não faça push; informe o motivo e
  corrija apenas o que estiver dentro do escopo autorizado. Verifique também o
  resultado dos checks na PR; a CI é executada em pull requests.
