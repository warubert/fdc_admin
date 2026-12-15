# FDC Admin

Fundação do painel administrativo em Next.js, React e TypeScript. Esta etapa ainda
não implementa login, seleção de loja ou operações de catálogo e estoque.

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
`http://127.0.0.1:3000`. Configure no backend `CORS_ALLOWED_ORIGINS` com a
origem exata do frontend. Se outra porta for usada, ajuste também o CORS. O
backend e as instruções de bootstrap estão descritos no
[plano do Admin](../docs/frontend_admin_plano.md).

A variável é pública e incorporada ao build. Quem usava `VITE_API_BASE_URL`
precisa atualizar seu arquivo de ambiente local para `NEXT_PUBLIC_API_BASE_URL`.

O cliente usa tipos gerados dos contratos OpenAPI de identidade, catálogo e
estoque. Após alterar qualquer um deles, regenere e versione os tipos:

```bash
npm run api:generate
```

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
tipos OpenAPI gerados não são formatados automaticamente. Os testes do cliente
usam respostas simuladas; a autenticação e a integração pelo navegador serão
implementadas nas próximas etapas.

## Execução de produção local

Após gerar o build, execute:

```bash
npm run build
npm start
```

`npm run preview` também inicia o servidor de produção após o build. O login
continua fora do escopo atual.
