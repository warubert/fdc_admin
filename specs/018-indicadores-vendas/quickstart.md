# Quickstart: validar os indicadores de vendas (etapa 23)

## Automatizado (a partir de `frontend/`)

```bash
npm ci
npm run lint
npm run format:check
npm test
npm run api:generate
git ls-files --error-unmatch src/api/generated/identity.ts src/api/generated/catalog.ts src/api/generated/inventory.ts src/api/generated/materials.ts src/api/generated/storefront.ts src/api/generated/shipping.ts src/api/generated/orders.ts src/api/generated/notifications.ts
git diff --exit-code -- src/api/generated
npm run build
```

Nenhum contrato muda: `api:generate` não deve produzir diff.

Testes focados: `npx vitest run src/salesMetrics src/shared/domain src/identity/domain src/store`.
Se o filtro do vitest criar `frontend/.vitest/`, apague-o antes do `format:check`.

## Manual com backend local (aceite, SC-007)

Pré-requisitos: backend em `http://localhost:3000` (`main`, migrações da Parte 2 aplicadas com
`sqlx migrate run`), painel em `http://localhost:5173` (`npm run dev`; limpar `.next/dev` após
`npm ci`). Usar a base dedicada e as contas de validação mantidas fora do repositório (ver
"Preparação local" no [plano do Admin](../../docs/frontend_admin_plano.md)): proprietário, auditor,
gestor de catálogo e gestor de clientes da Loja Alfa, e a Loja Beta para a troca. Nunca rodar
bootstrap em base compartilhada. Não registrar credenciais, tokens nem dados de compradores.

Massa: pedidos da etapa 21 na Loja Alfa (ou novos, pela API pública), com ao menos um confirmado,
um cancelado e um aguardando, de dois produtos diferentes.

1. **Menu e padrão**: como proprietário, "Indicadores" aparece após "Pedidos". Abrir: período dos
   últimos 30 dias até hoje (fuso da loja) no formulário e no endereço após a consulta; linha
   "Período … · Fuso: America/Sao_Paulo".
2. **Números**: conferir quantidade de vendas, total, subtotal, descontos, frete e ticket médio
   contra `GET /api/v1/admin/sales/metrics` com o mesmo período (mesmos valores, formato BRL).
3. **Estados e diário**: quatro estados com as contagens da API; um dia por linha, barra maior no
   dia de maior total, barras vazias nos dias sem venda.
4. **Produtos**: ordem igual à da API; trocar "Produtos na lista" para 5 e ver `produtos=5` no
   endereço; o nome leva à página do produto.
5. **Período vazio**: escolher um período antigo sem pedidos. Esperado: zeros, "Sem vendas no
   período" no ticket médio, "Nenhuma venda no período.", "Nenhum produto vendido no período.",
   nenhum erro.
6. **Validação**: data final anterior à inicial e período de 367 dias mostram o erro no campo sem
   consultar (conferir na aba Rede).
7. **Termos**: ler a página inteira; nenhum texto diz recebido, pago, faturado, receita ou lucro,
   exceto a negação do aviso.
8. **Papéis**: gestor de clientes vê o painel, com nomes de produto sem link; auditor vê o painel;
   gestor de catálogo não vê "Indicadores" no menu e `/indicadores` mostra a falta de permissão.
9. **Troca de loja**: com o painel aberto na Loja Alfa, trocar para a Loja Beta. Esperado: os
   números da Alfa somem e aparecem os da Beta (provavelmente período sem vendas).
10. **Tela pequena**: a 360 px de largura, com período de 366 dias, a página não rola na
    horizontal.

Registrar o resultado de cada passo nas evidências da etapa 23 do plano do Admin. Se o backend
local não estiver disponível, registrar o bloqueio e o que ficou sem validar.
