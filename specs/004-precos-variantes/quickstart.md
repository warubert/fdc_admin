# Quickstart: validar a Etapa 6 (Preços)

## Pré-requisitos

- Node conforme `.nvmrc`; dependências do lockfile (`npm --prefix frontend ci`).
- Para o roteiro manual: backend local (`../fdc_backend`) em `http://localhost:3000`, preparado
  conforme "Preparação local" do [plano do Admin](../../docs/frontend_admin_plano.md), com as contas
  A (lojista, escrita de catálogo) e B (somente leitura) da etapa 3 e duas lojas (Alfa e Beta).
  Nunca executar bootstrap em base compartilhada.
- Frontend: `npm --prefix frontend run dev` (`http://localhost:5173`).

## Gates automatizados (a partir de `frontend/`)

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

Esperado: todos passam; `api:generate` não altera os tipos gerados (a etapa não muda contratos).

## Arquivo de exclusões (raiz)

```bash
git status --short                      # sem node_modules/, .vite, .vitest-cache, .next etc.
git ls-files -ci --exclude-standard     # saída vazia: nenhum arquivo versionado ignorado
```

## Roteiro manual (contra o backend local)

Comportamentos esperados: [contracts/ui-price.md](contracts/ui-price.md). Dados de teste com um
sufixo único (ex.: `QA6xxxx`).

| #  | Passo                                                                                  | Esperado |
| -- | -------------------------------------------------------------------------------------- | -------- |
| 1  | Conta A, Loja Alfa: abrir um produto com variante nova                                 | Coluna "Preço" com "Sem preço" (não "R$ 0,00") |
| 2  | "Definir preço" → digitar `129,90` → Salvar                                            | "Preço salvo."; linha "R$ 129,90"; no DevTools, corpo `{"amount":"129.90"}` |
| 3  | Recarregar a página                                                                    | "R$ 129,90" |
| 4  | "Alterar preço" → campo com `129,90`; trocar para `1.234,5` → Salvar                    | corpo `{"amount":"1234.5"}`; linha "R$ 1.234,50" |
| 5  | Digitar `10,999`, `-5`, `abc`, vazio, `1,2,3`                                          | bloqueados junto ao campo, nenhuma requisição |
| 6  | Digitar `0` → Salvar                                                                   | pede confirmação "R$ 0,00"; "Voltar" mantém o valor; "Confirmar preço zero" salva e a linha mostra "R$ 0,00" |
| 7  | Alterar o valor e fechar o diálogo / trocar de loja                                    | pede descarte |
| 8  | Arquivar uma variante com preço                                                         | preço continua exibido, sem ações |
| 9  | Conta B (somente leitura)                                                               | vê preços; nenhum "Definir/Alterar preço" |
| 10 | Atrasar as consultas de preço (DevTools, throttling) e trocar para a Loja Beta          | nenhum preço da Alfa aparece |
| 11 | Cortar a rede e salvar                                                                  | aviso de resultado incerto, valor mantido, um único envio |
| 12 | Largura de 320 px                                                                       | tabela e diálogo sem rolagem horizontal |
| 13 | Console                                                                                 | nenhum token, senha ou cabeçalho `Authorization` |

Registrar resultado e desvios em "Evidências da etapa 6" no plano do Admin. A etapa só é marcada
como concluída depois do aceite do lojista.
