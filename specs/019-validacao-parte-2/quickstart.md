# Quickstart: validar a Parte 2 (etapa 24)

`VAL_DIR` e `SEC_DIR` estão definidos em [plan.md](plan.md); passos e resultados esperados, em
[roteiro-jornadas.md](contracts/roteiro-jornadas.md).

## 1. Verificações da CI (antes e depois da sessão)

Numa cópia da árvore, para não derrubar o `next dev` em 5173 (R4):

```bash
rsync -a --delete --exclude node_modules --exclude .next --exclude .vitest \
  /home/will/projetos/fdc/fdc_admin/ "$VAL_DIR/gates/"
cd "$VAL_DIR/gates/frontend"
npm ci
npm run lint
npm run format:check
npm test
npm run api:generate
git ls-files --error-unmatch src/api/generated/identity.ts src/api/generated/catalog.ts src/api/generated/inventory.ts src/api/generated/materials.ts src/api/generated/storefront.ts src/api/generated/shipping.ts src/api/generated/orders.ts src/api/generated/notifications.ts
git diff --exit-code -- src/api/generated
npm run build
```

Esperado: todos sem erro.

## 2. Ambiente

1. `SEC_DIR` com permissão 700. `backend.env` (600) a partir do `.env.example` do backend, com
   `DATABASE_URL` para `fdc_admin_stage24`, `JWT_SECRET` e `RATE_LIMIT_SECRET` aleatórios e
   `CORS_ALLOWED_ORIGINS` e `ADMIN_APP_URL` = `http://localhost:5173`.
2. Criar a base (se já existir, parar e escolher outro nome; nunca apagar), `sqlx migrate run`,
   confirmar zero usuários e lojas e rodar `bootstrap-owner`, com a senha só no ambiente do processo.
3. Trocar o processo da porta 3000 conforme R3. Conferir `/api/v1/health/ready` e o CORS de
   `http://localhost:5173`.
4. Loja Beta por SQL, convites pela "Equipe", aceite pela API e cupom ativo de 10% pela API.

## 3. Execução

Ordem: V → L → papéis → B → X. Cada passo vai para `VAL_DIR/resultado.md` com o observado. Problemas
vão para `problemas.md`; um bloqueante do painel interrompe a sequência até a correção com TDD.

## 4. Fechamento

1. Repetir as verificações da CI (§1).
2. Encerrar só o backend iniciado aqui e subir o original com
   `/home/will/.local/share/fdc-validacao/backend.env`; conferir `health/ready`. A base
   `fdc_admin_stage24` permanece.
3. Registrar evidências e pendências no plano do Admin. A etapa só é marcada como concluída após o
   aceite do lojista.
