# Quickstart: validar categorias do catálogo

Roteiro para provar a Etapa 4 de ponta a ponta. Detalhes de comportamento em
[spec.md](spec.md) e [contracts/ui-routes.md](contracts/ui-routes.md).

## Pré-requisitos

- Ambiente local da [preparação](../../docs/frontend_admin_plano.md#preparação-local): backend
  irmão em `http://localhost:3000`, frontend em `http://localhost:5173`, mesmo site.
- Base dedicada com as contas da Etapa 3 (ou equivalentes, criadas sem registrar credenciais):
  - **A**: proprietária da "Loja Alfa" e `catalog_manager` da "Loja Beta";
  - **B**: `auditor` da "Loja Alfa".
- Nunca registrar senhas, tokens ou o cabeçalho `Authorization` em comandos, logs ou evidências.

## Verificações automatizadas (gates da CI)

No diretório `frontend/`:

```bash
npm ci
npm run api:generate && git diff --exit-code src/api/generated
npm run lint
npm run format:check
npm test
npm run build
```

Resultado esperado: tudo passa; os tipos gerados não mudam (o contrato de catálogo não foi
alterado nesta etapa).

## Roteiro com o backend local

Execute com a conta A na Loja Alfa, salvo indicação. Registre o resultado de cada linha.

| # | Ação | Esperado |
|---|------|----------|
| 1 | Abrir "Categorias" sem categorias | Estado de lista vazia com "Nova categoria" |
| 2 | Criar "Roupas" só com o nome, cronometrando do clique em "Nova categoria" à confirmação | Sucesso em menos de 1 min (SC-001); lista na página 1 com slug `roupas` e coluna pai "—" ("Sem categoria pai") |
| 3 | Criar "Camisetas" com pai "Roupas", cronometrando como na linha 2 | Menos de 1 min (SC-001); coluna pai mostra "Roupas" |
| 4 | Criar outra categoria com slug `roupas` | Mensagem de slug em uso no campo; dados mantidos |
| 5 | Editar "Camisetas" para "Camisetas e regatas" | Slug continua `camisetas`; pai continua "Roupas" |
| 6 | Criar "Básicas" com pai "Camisetas e regatas"; editar "Roupas" | Opções de pai de "Roupas" não incluem "Camisetas e regatas" nem "Básicas" |
| 7 | Mover "Básicas" para "Sem categoria pai" | Coluna pai de "Básicas" mostra "—" ("Sem categoria pai") |
| 8 | Excluir "Roupas" (tem subcategoria) | Mensagem de recusa; "Roupas" continua na lista |
| 9 | Criar e excluir "Teste" confirmando | Confirmação com o nome; "Categoria excluída."; some da lista e das opções de pai |
| 10 | Criar 26+ categorias (pela interface ou pela API com a mesma conta) e paginar | "Próxima página" leva a `?pagina=2`; recarregar mantém a página; `?pagina=abc` volta à página 1; `?pagina=99` mostra o aviso de fim |
| 11 | Abrir edição, alterar o nome e tentar trocar para a Loja Beta | Confirmação de descarte; ao confirmar, só categorias da Beta aparecem, na página 1 |
| 12 | Com rede lenta emulada, abrir Categorias na Alfa e trocar para a Beta antes da resposta | Nenhuma categoria da Alfa aparece na Beta |
| 13 | Conta B (auditor) | Lista visível; sem "Nova categoria", "Editar" ou "Excluir" |
| 14 | Parar o backend e tentar salvar uma edição | Mensagem de resultado incerto; dados mantidos; nenhum reenvio automático |
| 15 | Tela de 320 px: lista, diálogo de formulário e confirmação | Sem rolagem horizontal |
| 16 | Console do navegador durante o roteiro | Sem tokens, senhas ou cabeçalho `Authorization` |

A tentativa de ciclo pelo servidor (edição concorrente que torna a opção inválida) e o teto de
1.000 categorias são cobertos por testes automatizados com API simulada; no roteiro real,
verifique apenas que a opção inválida não é oferecida (linha 6).

## Encerramento

- Registrar as evidências em `docs/frontend_admin_plano.md` (seção "Evidências da etapa 4"),
  atualizar a linha da Etapa 4 (inclui exclusão, Clarifications 2026-12-15) e marcá-la concluída
  só após o aceite.
- Encerrar o backend usado e não preservar senhas de teste.
