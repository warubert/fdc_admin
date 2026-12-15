# fdc_admin

O frontend administrativo está em [frontend](frontend/README.md). O escopo e as
etapas estão documentados no [plano do Admin](docs/frontend_admin_plano.md).

## Contribuição

Alterações em `main` devem chegar por pull request, inclusive para
administradores. Antes do merge, a branch deve estar atualizada com `main` e os
checks `ESLint`, `Prettier`, `Testes` e `Build` precisam passar. A regra não
exige quantidade mínima de aprovações de revisores.

Para executar as verificações locais do frontend:

```bash
npm --prefix frontend ci
npm --prefix frontend run lint
npm --prefix frontend run format:check
npm --prefix frontend test
npm --prefix frontend run api:generate
npm --prefix frontend run build
```

Os contratos OpenAPI e os tipos gerados devem ser versionados juntos. A CI
confere se os tipos gerados estão atualizados.
