# Quickstart: validar a página de equipe

## Automatizado (a partir de `frontend/`)

```bash
npm ci
npm run lint
npm run format:check
npm test
npm run api:generate
git ls-files --error-unmatch src/api/generated/identity.ts src/api/generated/catalog.ts src/api/generated/inventory.ts src/api/generated/materials.ts
git diff --exit-code -- src/api/generated
npm run build
```

Testes focados: `npx vitest run src/team src/identity/domain/navigation.test.ts`.

## Manual com backend local (aceite)

Pré-requisitos: backend em `http://localhost:3000` (com `sqlx migrate run`), MailCatcher em
`http://localhost:1080`, painel em `http://localhost:5173` (`npm run dev`; limpar `.next/dev` após
`npm ci`). Usar a base dedicada e as contas de validação mantidas fora do repositório (ver
"Preparação local" no [plano do Admin](../../docs/frontend_admin_plano.md)); nunca rodar bootstrap
em base compartilhada.

1. **Proprietário — lista**: entrar como proprietário, abrir "Equipe". Esperado: membros com
   papel, selo "Proprietário" na própria linha com "(você)"; expandir permissões de um membro.
2. **Convite**: "Convidar membro" com um e-mail novo e "Gestor de estoque". Esperado: aviso com a
   validade; e-mail no MailCatcher. Repetir com o e-mail de um membro atual → "Esta pessoa já faz
   parte da equipe.".
3. **Aceite fora do painel**: aceitar o convite pela API (`POST /api/v1/identity/invitations/accept`
   com o token do e-mail e `new_password`); recarregar "Equipe" → novo membro listado.
4. **Troca de papel**: alterar o novo membro para "Auditor". Esperado: aviso e papel novo na lista;
   permissões expandidas refletem o novo papel.
5. **Remoção**: remover o membro, cancelar uma vez (nada muda), depois confirmar. Esperado: aviso e
   membro fora da lista.
6. **Somente leitura**: entrar como administrador ou auditor. Esperado: lista sem "Convidar
   membro", "Alterar papel" ou "Remover".
7. **Sem permissão**: entrar como gestor de catálogo. Esperado: sem "Equipe" no menu; `/equipe`
   mostra acesso negado.
8. **Duas lojas** (se a conta tiver duas): trocar de loja com a página aberta. Esperado: só a
   equipe da nova loja.
9. **Tela pequena**: largura de 360 px. Esperado: sem rolagem horizontal da página.

Registrar o resultado (data, contas usadas sem credenciais, problemas) na etapa do plano do Admin.
