# Inventário da migração

- Origem: aplicação React/Vite em `frontend`; destino: Next.js no mesmo pacote.
- Rotas: `/` e página para rotas não encontradas; React Router fornece navegação.
- Cliente: três contratos OpenAPI gerados, com URL de API `VITE_API_BASE_URL`.
- Verificações existentes: build, lint e cinco testes Vitest; CI executa geração
  dos contratos, lint, testes e build. Node.js 24 é usado na CI e documentação.
- A aplicação usa servidor Vite com atualização durante desenvolvimento; não há
  configuração de deploy ou proxy no pacote.
- `npm ci --dry-run` não apontou inconsistência entre manifesto e lockfile.
- Não existe guia específico Vite para Next no plugin; a referência é a
  documentação oficial de migração do Next.js.
- Referência isolada: build, lint, cinco testes e HTTP 200 passaram; resultado
  preservado em `../runtime-validation/vite-baseline-result.json`.

## Alterações de contrato

| Contrato | Origem | Destino proposto | Motivo e alternativa | Validação | Aprovação |
| --- | --- | --- | --- | --- | --- |
| Servidor de desenvolvimento | Vite em 5173 | Next em 5173 | Troca solicitada e aprovada após prévia em 5175 | Inicialização, atualização, erro visível e saída | Mudança aprovada |
| Rotas | React Router; fallback HTML com HTTP 200 | Next App Router; HTTP 404 real | Usar roteamento nativo; alternativa é manter roteador anterior | Home, 404 e retorno no navegador | Mudança aprovada |
| URL da API | `VITE_API_BASE_URL` | `NEXT_PUBLIC_API_BASE_URL` | Prefixo de variáveis públicas do Next | Teste do cliente e configuração | Mudança aprovada |
| Build e CI | Vite | Next | Troca de framework; comandos públicos preservados | Build, lint e testes | Mudança aprovada |
| Node.js | Node 24 na CI | Node 24 | Preservar ambiente existente | Validar na máquina local | Preservado |