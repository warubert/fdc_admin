# Quickstart: validação da Etapa 11 (Ficha técnica e roteiro)

## Pré-requisitos

- Backend local da `main` em `http://localhost:3000` (procedimento em
  [plano do Admin › Como repetir](../../docs/frontend_admin_plano.md#como-repetir)), com o
  contrato de engenharia v1.0.0.
- `next dev` em `http://localhost:5173` a partir de `frontend/` (`npm run dev`).
- Contas da etapa 3: A (`owner` na Alfa e `catalog_manager` na Beta) e B (`auditor` na Alfa).
  Credenciais fora do repositório; nunca registrá-las. Opcional: uma conta `production_manager`.
- Na Alfa: um produto com duas variantes (V1, V2) e um segundo produto com uma variante (V3); dois
  materiais ativos (M1 com unidade-base `m` e conversão `cm`; M2 em `unit`) e um terceiro
  material (M3) que será inativado; um centro de trabalho ativo (C1) com uma máquina ativa (MQ1),
  um segundo centro (C2) e uma máquina de C2 (MQ2). Sufixo único (`QA<5 dígitos>`) nos nomes.

## Gates automatizados (a partir de `frontend/`)

```bash
npm ci            # conferir com --dry-run se não quiser recriar node_modules
npm run lint
npm run format:check
npm test
npm run api:generate
git ls-files --error-unmatch src/api/generated/identity.ts src/api/generated/catalog.ts src/api/generated/inventory.ts src/api/generated/materials.ts src/api/generated/resources.ts src/api/generated/engineering.ts
git diff --exit-code -- src/api/generated
npm run build     # deve listar .../variantes/[varianteId]/ficha-tecnica e .../ficha-tecnica/[versaoId]
```

Varredura em `frontend/src/engineering` (fora de testes): nenhuma ocorrência de `console.`,
`Number(`, `parseFloat`, `parseInt`, `toFixed` ou `Intl.NumberFormat`.

## Roteiro manual (backend local)

| #   | Passo                                                                                 | Esperado                                                                                                                                |
| --- | ------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Conta A na Alfa, página do produto                                                    | Coluna "Ficha técnica" com o link em cada variante; nenhuma requisição de engenharia na página do produto.                              |
| 2   | Abrir a ficha de V1                                                                   | "Esta variante não tem ficha técnica vigente. Ela continua podendo ser vendida."; "Nenhuma versão cadastrada.".                         |
| 3   | "Novo rascunho vazio"                                                                 | Um `POST` com `Idempotency-Key` UUID e `{"source_version_id":null,"notes":null}`; página da "Versão 1" "Rascunho"; "Rascunho criado.".  |
| 4   | Adicionar item M1, "1,5" `m`, perda "5"                                               | `PUT` com o conteúdo inteiro e `revision` 1; item com "1,5 m", base "1,5 m", necessidade bruta do servidor ("1,575 m"); "Ficha salva.". |
| 5   | Adicionar item M1 de novo                                                             | Bloqueado no campo ("Este material já está na ficha."), nenhum `PUT`.                                                                   |
| 6   | Adicionar item M2 "2" `unit`; adicionar operação 10 "Corte" C1 MQ1, 5 / 1,5 min       | Dois `PUT`s, cada um com tudo; operação listada com códigos de C1 e MQ1.                                                                |
| 7   | Operação 20 com MQ2 (de C2) escolhida antes de trocar o centro para C1                | Trocar o centro limpa a máquina; nenhuma máquina de outro centro é enviada.                                                             |
| 8   | Valores "0", "-1", "1,1234567", "abc", perda "100", tempos 0/0, sequência 10 repetida | Bloqueados no campo, nenhum `PUT`.                                                                                                      |
| 9   | Abrir "Adicionar item" e escolher M3 (ativo); inativar M3 em outra aba; salvar        | Recusa `inactive_reference` com a mensagem em português; diálogo mantém os dados; conteúdo salvo inalterado.                            |
| 10  | Salvar em uma aba após salvar em outra                                                | "Esta versão foi alterada em outro lugar…" com "Recarregar versão".                                                                     |
| 11  | "Aprovar"                                                                             | `POST .../approve` com `{"revision":N}`; "Aprovada — vigente"; nenhuma ação de edição; nota de imutabilidade.                           |
| 12  | "Criar revisão" da versão 1                                                           | Versão 2 "Rascunho", origem "Revisão", mesmos itens e operações.                                                                        |
| 13  | Na versão 2 com referência inativada depois (inativar C1 em outra aba), "Aprovar"     | Recusa `inactive_reference` com a mensagem em português; rascunho continua editável.                                                    |
| 14  | Reativar C1 e aprovar a versão 2                                                      | Versão 2 vigente; versão 1 "Obsoleta" na lista.                                                                                         |
| 15  | Ficha de V3: "Copiar de outra variante" → produto 1 → V1 → versão 1 (obsoleta)        | Vigente no topo da lista de versões do diálogo; cria versão com origem "Cópia".                                                         |
| 16  | Excluir o rascunho de V3                                                              | Confirmação; volta à ficha com "Rascunho excluído."; a próxima criação recebe o número seguinte.                                        |
| 17  | Na ficha de V1, "Tornar obsoleta" a vigente                                           | Variante sem vigente, mensagem de variante vendável; preço e estoque de V1 continuam acessíveis.                                        |
| 18  | Resposta do `POST` de criação perdida após gravar (interceptação)                     | Aviso de resultado incerto; "Tentar de novo" com a mesma chave e o mesmo corpo; uma única versão criada.                                |
| 19  | Conta B (auditor) na Alfa                                                             | Consulta tudo; nenhuma ação de escrita.                                                                                                 |
| 20  | Conta A na Beta (`catalog_manager`)                                                   | Sem coluna "Ficha técnica"; endereço direto com acesso negado e nenhuma consulta de engenharia.                                         |
| 21  | Consultas de engenharia atrasadas 3 s e troca para a Beta na página da versão         | Volta a `/produtos`, sem dados da Alfa.                                                                                                 |
| 22  | Id inválido (sem consulta), variante inexistente, versão de outra variante            | "Esta variante não está disponível." / "Esta versão não está disponível.".                                                              |
| 23  | 320 px                                                                                | Ficha, versão, tabelas e diálogos sem rolagem horizontal.                                                                               |
| 24  | Console                                                                               | Nenhuma linha com senha, e-mail, token ou cabeçalho `Authorization`.                                                                    |
