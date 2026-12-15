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

## Arquitetura e contratos

- O frontend usa Next.js, React e TypeScript. Siga os blocos de instruções do
  Next acima e consulte a documentação instalada antes de alterar código Next.
- O backend é a autoridade para tenant, permissões, preço, disponibilidade e
  regras de negócio. A interface orienta o usuário, mas não substitui essas
  validações; trate respostas de autenticação, autorização e erro da API.
- Use os contratos OpenAPI em `../docs` e o cliente tipado existente. Após
  alterar contratos, regenere os tipos com `npm run api:generate` e versione
  contratos e tipos gerados juntos; não edite os tipos manualmente.
- A seleção de tenant é validada pelo backend. Ao trocar de loja, descarte dados
  e respostas pendentes do contexto anterior e não envie um tenant arbitrário
  como autoridade em operações de negócio.
- Mantenha credenciais e tokens fora de logs, código e arquivos versionados. O
  token administrativo fica somente em memória nesta versão; variáveis
  `NEXT_PUBLIC_` são públicas e nunca devem conter segredos.
- Preserve valores monetários como decimais exatos conforme o contrato e não
  arredonde silenciosamente. Respeite idempotência e `Idempotency-Key` quando
  exigidos; não repita mutações ambiguamente. Trate `429` e `Retry-After`.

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
git ls-files --error-unmatch src/api/generated/identity.ts src/api/generated/catalog.ts src/api/generated/inventory.ts
git diff --exit-code -- src/api/generated
npm run build
```

- Se algum gate falhar ou estiver bloqueado, não faça push; informe o motivo e
  corrija apenas o que estiver dentro do escopo autorizado. Verifique também o
  resultado dos checks na PR; a CI é executada em pull requests.
