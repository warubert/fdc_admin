# Migração Vite para Next.js

O corte foi aprovado pelo usuário. Next.js e App Router são os padrões da
aplicação; React Router, configuração Vite e suas dependências diretas foram
removidos. Vite continua apenas como dependência transitiva do Vitest.

## Evidências

- Referência: build, lint, cinco testes e HTTP 200 no Vite; resultado em
  `../runtime-validation/vite-baseline-result.json`.
- Destino: build, lint, seis testes e HTTP 200 no Next; resultado em
  `../runtime-validation/standalone-result.json`. Os dois testes de rotas do
  Vite foram substituídos pelos equivalentes do App Router; há um teste adicional
  para a configuração pública da API.
- Navegador: home, 404, retorno, tela pequena sem transbordamento, atualização
  automática e apresentação/recuperação de erro de compilação.
- Os comandos `start` e `preview` responderam na porta 5173 após o build. A
  geração OpenAPI foi repetida com resultados idênticos.
- O workflow da CI usa os comandos preservados `build`, `lint` e `test`, mas
  ainda não foi executado no GitHub. Integração autenticada com o backend real
  permanece para a etapa de identidade, fora desta migração.

## Alterações de contrato

| Contrato | Origem | Destino | Motivo e alternativa | Validação | Aprovação |
| --- | --- | --- | --- | --- | --- |
| Desenvolvimento | Vite em 5173 | Next em 5173 | Troca de framework; Vite foi mantido na revisão | Startup, recarga, erros e recuperação | Aprovado |
| Rotas | React Router; fallback HTTP 200 | App Router; HTTP 404 real | Roteamento nativo Next | Home, 404 e retorno | Aprovado |
| URL da API | `VITE_API_BASE_URL` | `NEXT_PUBLIC_API_BASE_URL` | Prefixo público do Next | Teste do cliente | Aprovado |
| Build e CI | Vite | Next | Scripts conhecidos preservados | Build e testes locais; CI remota pendente | Aprovado |
| Node | 24 | 24 | Preservado | Node 24.13.1 | Preservado |