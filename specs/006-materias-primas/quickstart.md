# Quickstart: validação da etapa 8 (matérias-primas)

## Pré-requisitos

- Backend local da `main` em `http://localhost:3000` (prefixo `/api/v1`), com as migrations
  aplicadas na base dedicada de validação e `CORS_ALLOWED_ORIGINS=http://localhost:5173`
  ([Preparação local](../../docs/frontend_admin_plano.md#preparação-local)).
- Contas da etapa 3: A (proprietário na Alfa, com `materials.manage`; `catalog_manager` na Beta,
  sem `materials.read`) e B (auditor, só leitura). As credenciais ficam no arquivo local da etapa 3,
  fora do repositório (`contas.txt` com blocos `A — ...` e `B — ...`, linhas `e-mail:` e
  `senha:`), lido pelo roteiro automatizado sem imprimir os valores. Não registrar senhas nem
  tokens.
- `frontend/`: `npm ci`; `npm run dev` (porta 5173).

## Gates automatizados (em `frontend/`)

```bash
npm ci
npm run lint
npm run format:check
npm test
npm run api:generate
git ls-files --error-unmatch src/api/generated/identity.ts src/api/generated/catalog.ts src/api/generated/inventory.ts src/api/generated/materials.ts
git diff --exit-code -- src/api/generated
npm run build   # deve listar /materiais, /materiais/categorias e /materiais/[materialId]
```

## Roteiro manual (backend local)

| # | Passo | Esperado |
| - | ----- | -------- |
| 1 | Conta A, loja Alfa: navegação | Item "Materiais"; `/materiais` sem materiais mostra "Nenhum material cadastrado." |
| 2 | "Novo material" sem categorias | Aviso para criar categoria antes, com link "Categorias de material" |
| 3 | Categorias: criar "Tecidos QA" e "Aviamentos QA"; criar "tecidos qa" | Criadas; a terceira mostra "Já existe uma categoria de material com esse nome." junto ao campo |
| 4 | Renomear "Aviamentos QA" para "Aviamentos QA 2" | Nome atualizado na lista |
| 5 | Criar material "Tecido algodão QA", "Tecidos QA", unidade-base "Metro (m)" | Um `POST` com `name`, `category_id`, `base_unit: "m"`; leva à página do material; "1 m = 1 m" marcada como unidade-base |
| 6 | "Habilitar unidade" | Só "Centímetro (cm)" oferecida; corpo `{"unit_code":"cm"}`; lista mostra "1 cm = 0,01 m" |
| 7 | Material "Linha QA" com unidade-base "Quilograma (kg)"; habilitar "Grama (g)" | "1 g = 0,001 kg" |
| 8 | Material com unidade-base "Unidade (un)" | Sem botão de habilitar; "Não há outras unidades compatíveis com a unidade-base." |
| 9 | Remover "cm" do tecido | Confirmação; "Unidade removida." |
| 10 | Habilitar "cm" de novo; registrar via API (`POST /inventory/materials/{id}/movements`, unidade `cm`) e tentar remover "cm" | Mensagem de unidade em uso; "cm" permanece |
| 11 | Excluir "Tecidos QA" (tem material) | "Só é possível excluir categorias sem materiais."; excluir "Aviamentos QA 2" funciona |
| 12 | Editar material: nome e categoria | `PUT` sem `base_unit`; unidade-base exibida como texto |
| 13 | Inativar e reativar | Confirmações com os textos do contrato de UI; filtro "Inativos" mostra o material inativo |
| 14 | Recarregar `/materiais/{id}`, `/materiais?estado=inativo&pagina=1`, id inválido e inexistente | Mesma visão; inválido/inexistente "Este material não está disponível." |
| 15 | Conta B (auditor) | Vê listas, página e conversões; nenhuma ação de escrita |
| 16 | Conta sem `materials.read` (ex.: `catalog_manager`) | Sem "Materiais" na navegação; endereço direto mostra acesso negado sem consulta |
| 17 | Consultas atrasadas 3 s e troca para a Beta na página do material | Volta a `/materiais` sem dados da Alfa |
| 18 | 320 px: lista, página, categorias e diálogos | Sem rolagem horizontal |
| 19 | Console | Nenhum token, senha ou cabeçalho `Authorization` |

O passo 10 usa a API diretamente porque o registro de movimentos de materiais é da etapa 9; se a
conta não tiver `inventory.stock.adjust`, registrar como não executado e cobrir o `409` por
testes.
