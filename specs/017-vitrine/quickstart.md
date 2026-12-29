# Quickstart: validar a vitrine (etapa 22)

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

Nenhum tipo gerado muda nesta etapa (o `git diff` de `src/api/generated` deve sair vazio). As
dependências `@dnd-kit/*` entram em `package.json` e `package-lock.json` (`npm install` uma vez;
depois, `npm ci` precisa passar).

Testes focados: `npx vitest run src/content src/storefront src/shared src/team/domain
src/identity`. Se o filtro do vitest criar `frontend/.vitest/`, apague-o antes do `format:check`.

## Manual com backend local (aceite, SC-007)

Pré-requisitos: backend em `http://localhost:3000` em `main` com as migrações da Parte 2 aplicadas
(`sqlx migrate run`), painel em `http://localhost:5173` (`npm run dev`; limpar `.next/dev` após
`npm ci`). Usar a base dedicada e as contas de validação mantidas fora do repositório (ver
"Preparação local" no [plano do Admin](../../docs/frontend_admin_plano.md)): proprietário, auditor e
gestor de catálogo da Loja Alfa e a Loja Beta para a troca. Nunca rodar bootstrap em base
compartilhada. Não registrar credenciais nem tokens. Ter ao menos três produtos publicados na Loja
Alfa (aba "Produtos publicados") e duas imagens válidas (JPEG ou PNG, < 5 MB), um arquivo `.gif` ou
`.txt` e uma imagem > 5 MB.

1. **Navegação**: como proprietário, abrir "Vitrine". Esperado: abas Produtos publicados,
   Informações, Páginas, Banners, Coleções, Homepage, Configurações; a aba atual destacada; a lista
   de publicados igual à da etapa 20.
2. **Informações**: preencher nome, contato, endereço, redes e SEO; tentar link sem `https://` e UF
   com 3 letras (erros no campo, nada enviado); salvar. Esperado: "Alterações não publicadas";
   "Publicado: Nunca publicado.". Enviar o `.gif` e a imagem > 5 MB (recusados antes do envio) e
   depois um logo válido (prévia aparece). Publicar. Esperado: bloco "Publicado" com os mesmos
   dados, "Logo: enviado em …", data de publicação; aviso some. Editar a descrição e salvar: só o
   rascunho muda.
3. **Páginas**: criar "Trocas e devoluções" (`trocas`); criar outra com o mesmo endereço (erro "Já
   existe uma página com este endereço."). Publicar a primeira; o endereço fica bloqueado (volta a ser editável depois de retirar). Editar o
   corpo e salvar: o publicado não muda. Criar "Sobre" e agendar para daqui a 1 hora (situação
   "Agendada", "Fora do ar"); tentar fim anterior ao início (erro no campo). Retirar "Trocas" e
   excluir "Sobre" depois de retirá-la. Filtrar por situação.
4. **Banners**: criar um banner principal; "Publicar" indisponível com "Envie uma imagem para
   publicar ou agendar."; destino `www.x.com` recusado no campo. Enviar imagem, publicar; criar
   outro secundário e agendar. Retirar o primeiro.
5. **Coleções**: criar "Verão"; acrescentar três produtos pelo seletor (o já incluído aparece "Já
   incluído"); reordenar arrastando com o mouse e salvar a ordem; recarregar (ordem mantida).
   Publicar; o endereço fica bloqueado. Num produto, arquivar no catálogo e voltar: aparece "Não
   aparece na loja".
6. **Homepage**: tentar publicar sem seções (indisponível). Acrescentar "Banners — Principal",
   "Coleção em destaque — Verão", "Produtos em destaque" (2 produtos) e "Texto". Reordenar só com o
   teclado (Tab até a alça, espaço, setas, espaço) e salvar. Publicar: o bloco "Publicado" mostra as
   mesmas seções e o aviso some. Tentar excluir a coleção "Verão" (recusado: usada na homepage).
7. **Criação ambígua**: com o DevTools em "Offline" no envio, criar um banner. Esperado: mensagem
   para conferir a lista, sem reenvio automático; de volta a "Online", a lista mostra se o banner
   foi criado.
8. **Configurações**: ver o endereço público fixo; fechar e reabrir a vitrine (diálogos de
   confirmação); mudar o fuso para `America/Recife` e voltar; conferir que o agendamento do passo 3
   aparece no fuso escolhido. Cadastrar `loja-alfa.exemplo.com.br` ("Aguardando verificação");
   tentar `https://x.com/a` e `localhost` (erros no campo); remover o domínio.
9. **Gestor de catálogo**: entrar como gestor de catálogo. Esperado: edita e publica conteúdo,
   coleções e homepage; em Configurações, tudo em leitura, sem formulário de domínio.
10. **Auditor**: entrar como auditor. Esperado: todas as abas em leitura, sem nenhum botão de
    edição, envio, ordem, publicação ou configuração; imagens de rascunho visíveis.
11. **Troca de loja**: com uma página em edição (alteração não salva), trocar para a Loja Beta.
    Esperado: pedido de confirmação; depois, nada da Loja Alfa aparece em nenhuma aba (detalhe
    aberto mostra "não encontrada"; imagens somem).
12. **Tela pequena e toque**: em 360 px (emulação de toque), abas, listas, formulários e diálogos
    sem rolagem horizontal; reordenar produtos da coleção arrastando com toque.

Registrar o resultado de cada passo nas evidências da etapa 22 no plano do Admin.
