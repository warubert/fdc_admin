# Quickstart: validar a publicação de produto e o frete

## Automatizado (a partir de `frontend/`)

```bash
npm ci
npm run lint
npm run format:check
npm test
npm run api:generate
git ls-files --error-unmatch src/api/generated/identity.ts src/api/generated/catalog.ts src/api/generated/inventory.ts src/api/generated/materials.ts src/api/generated/storefront.ts src/api/generated/shipping.ts src/api/generated/orders.ts
git diff --exit-code -- src/api/generated
npm run build
```

Testes focados: `npx vitest run src/storefront src/shipping src/catalog/ui/ProductDetailScreen
src/identity src/team/domain`.

Se o filtro do vitest criar `frontend/.vitest/`, apague-o antes do `format:check`.

## Manual com backend local (aceite, FR-022)

Pré-requisitos: backend em `http://localhost:3000` em `main` com as migrações da Parte 2
aplicadas (`sqlx migrate run`), painel em `http://localhost:5173` (`npm run dev`; limpar
`.next/dev` após `npm ci`). Usar a base dedicada e as contas de validação mantidas fora do
repositório (proprietário, auditor e gestor de catálogo da Loja Alfa; ver "Preparação local" no
[plano do Admin](../../docs/frontend_admin_plano.md)); nunca rodar bootstrap em base compartilhada.
Não registrar credenciais nem tokens.

1. **Menu**: como proprietário, "Vitrine" e "Frete" aparecem no menu.
2. **Publicar**: abrir um produto ativo não publicado. Esperado: seção "Vitrine" com "Não
   publicado" e "Publicar na vitrine"; publicar → "Publicado e visível" com a data e o aviso; um
   único `POST …/publish` na aba de rede.
3. **Lista**: abrir "Vitrine". Esperado: o produto no topo, "Ativo", "Visível"; o link abre a
   página do produto.
4. **Oculto**: arquivar o produto na própria página. Esperado: a seção passa a "Publicado, mas
   oculto na loja"; na lista, "Arquivado" e "Oculto". Reativar → "Publicado e visível".
5. **Retirar**: "Retirar da vitrine", cancelar (nada enviado), depois confirmar. Esperado: "Não
   publicado" e o produto fora da lista.
6. **Rascunho**: abrir um produto em rascunho. Esperado: "Só um produto ativo pode ser publicado."
   e nenhum botão de publicar.
7. **Frete — leitura atual**: abrir "Frete". Esperado: dias de preparo e a região existente com as
   modalidades, CEPs formatados `00000-000`, tarifa em reais.
8. **Frete — edição**: acrescentar uma região "Interior" 13000-000 a 13999-999 com duas
   modalidades ("Padrão" R$ 12,50 em 3 a 6 dias, frete grátis a partir de R$ 199,90; "Expressa"
   R$ 29,90 em 1 a 2 dias); mudar os dias de preparo para 2; salvar. Esperado: um único `PUT` com
   a configuração inteira (corpo com as duas regiões), "Frete salvo." e, ao recarregar, os mesmos
   valores.
9. **Sobreposição**: mudar o CEP inicial da região "Interior" para 01999-999 (borda da faixa
   existente, que termina em 01999-999). Esperado: os campos de
   faixa das duas regiões apontam a sobreposição, citando a outra; nada é enviado.
10. **Validação local**: prazo mínimo maior que o máximo, tarifa "1,234" e CEP com 7 dígitos.
    Esperado: mensagens nos campos, foco no primeiro inválido, nada enviado.
11. **Não salvo**: com uma alteração pendente, clicar em "Produtos" no menu e depois trocar de
    loja. Esperado: a confirmação de descarte nos dois casos; cancelar mantém a alteração.
12. **Gestor de catálogo**: entrar como gestor de catálogo. Esperado: "Vitrine" no menu, publicar
    e retirar disponíveis; sem "Frete" no menu e `/frete` com acesso negado.
13. **Auditor**: entrar como auditor. Esperado: "Vitrine" e "Frete" no menu; seção "Vitrine" sem
    botões; "Frete" só leitura, sem campos nem "Salvar".
14. **Troca de loja**: com "Vitrine" ou "Frete" abertos, trocar para a Loja Beta. Esperado: nada
    da Loja Alfa permanece; acesso negado ou os dados da Beta, conforme o papel nela.
15. **Equipe**: na página "Equipe", as permissões novas aparecem como "Ver a vitrine", "Gerir a
    vitrine", "Ver o frete" e "Gerir o frete".
16. **Tela pequena**: 360 px na página do produto, em "Vitrine" e em "Frete". Esperado: sem
    rolagem horizontal da página.

Ao final, restaurar a configuração de frete usada pelas validações (região 01000000–01999999) e
deixar o produto de teste publicado, como estava. Registrar o resultado (data, papéis usados sem
credenciais, problemas) em "Evidências da etapa 20" no plano do Admin e marcar a etapa como
concluída somente após o aceite.
