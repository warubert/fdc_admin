# Quickstart: validar o estoque de materiais (etapa 9)

## Pré-requisitos

- Backend local da `main` em `http://localhost:3000` (prefixo `/api/v1`), base dedicada já usada
  nas etapas anteriores, conforme "Preparação local" do
  [plano do Admin](../../docs/frontend_admin_plano.md). Contas A e B da etapa 3 (lojas Alfa e
  Beta); credenciais fora do repositório.
- `cd frontend && npm ci && npm run dev` (origem `http://localhost:5173`).

## Gates automáticos (a partir de `frontend/`)

```bash
npm run lint
npm run format:check
npm test
npm run api:generate
git ls-files --error-unmatch src/api/generated/identity.ts src/api/generated/catalog.ts src/api/generated/inventory.ts src/api/generated/materials.ts
git diff --exit-code -- src/api/generated
npm run build   # a rota /materiais/[materialId]/estoque deve ser listada
grep -rnE "console|Number\(|parseFloat|parseInt|toFixed|Intl\.NumberFormat" src/materialStock  # vazio
```

## Roteiro manual (conta A na Alfa, salvo indicação)

| # | Passo | Esperado |
| - | ----- | -------- |
| 1 | Abrir um material em metros com cm habilitado | Link "Estoque" visível |
| 2 | Abrir "Estoque" de material sem movimentos | Saldo "0 m"; "Nenhum movimento registrado."; disponibilidade 0/0/0 e "Nenhuma reserva ativa." |
| 3 | Registrar entrada de `150` cm, "Estoque inicial", custo `12,345678` | Um `POST` com `Idempotency-Key` UUID e corpo `{"movement_type":"inbound","quantity":"150","unit_code":"cm","reason":"opening_stock","unit_cost":"12.345678"}`; saldo "1,5 m"; linha "+150 cm" / "= +1,5 m" |
| 4 | Recarregar | Mesmo saldo, histórico e disponibilidade |
| 5 | Saída de `5` m | `409`; mensagem de conflito; dados mantidos; saldo inalterado |
| 6 | Ajuste `-0,25` m | "Saldo previsto: 1,25 m"; corpo `quantity: "-0.25"`; saldo "1,25 m" |
| 7 | `0`, `1,1234567`, `abc`, `1.234`, vazio, "Outro" sem observação | Bloqueados com mensagem no campo; nenhum `POST` |
| 8 | Campo de custo em Entrada; ausente em Saída e Ajuste negativo; select só com os sete motivos manuais | Conforme |
| 9 | Resposta do `POST` perdida (bloquear a resposta no navegador) e nova tentativa | Aviso de resultado incerto; nova tentativa com a mesma chave e o mesmo corpo; um único movimento |
| 10 | 30 movimentos | Paginação 25 + 5 |
| 11 | Disponibilidade negativa (simular resposta com `available: "-2.5"` ou usar ordem liberada se existir) | "−2,5 m" com "Falta", sem erro |
| 12 | Motivos `production_*`/`purchase_receipt` (simulados se a base não tiver) | Rótulos próprios no histórico |
| 13 | Material inativo | Saldo e histórico visíveis; sem "Registrar movimento" |
| 14 | Conta B (auditor) | Página visível, sem "Registrar movimento", sem campo de custo |
| 15 | Conta A na Beta (sem `materials.read`) | Sem "Materiais"; endereço direto com acesso negado e nenhuma consulta |
| 16 | Consultas atrasadas 3 s e troca para a Beta | Volta a `/materiais`, sem dados da Alfa |
| 17 | Id inválido e inexistente | "Este material não está disponível." |
| 18 | 320 px | Página e diálogo sem rolagem horizontal |
| 19 | Console | Nenhuma linha com token, senha ou cabeçalho `Authorization` |
