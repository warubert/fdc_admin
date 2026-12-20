# Quickstart: validação da Etapa 10 (Recursos produtivos)

## Pré-requisitos

- Backend local da `main` em `http://localhost:3000` (procedimento em
  [plano do Admin › Como repetir](../../docs/frontend_admin_plano.md#como-repetir)), com o
  contrato de recursos v1.0.0.
- `next dev` em `http://localhost:5173` a partir de `frontend/` (`npm run dev`).
- Contas da etapa 3: A (lojista `owner` na loja Alfa e `catalog_manager` na Beta) e B
  (`auditor` na Alfa). Credenciais fora do repositório; nunca registrá-las.
- Dados criados com um sufixo único (`QA<5 dígitos>`) para não colidir com execuções anteriores.

## Gates automatizados (a partir de `frontend/`)

```bash
npm ci            # conferir com --dry-run se não quiser recriar node_modules
npm run lint
npm run format:check
npm test
npm run api:generate
git ls-files --error-unmatch src/api/generated/identity.ts src/api/generated/catalog.ts src/api/generated/inventory.ts src/api/generated/materials.ts src/api/generated/resources.ts
git diff --exit-code -- src/api/generated
npm run build     # deve listar /recursos, /recursos/centros, /recursos/centros/[centroId],
                  # /recursos/maquinas, /recursos/maquinas/[maquinaId], /recursos/funcoes,
                  # /recursos/colaboradores
```

## Roteiro manual (backend local)

| #   | Passo                                                                       | Esperado                                                                                                                                                                         |
| --- | --------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Conta A na Alfa                                                             | Item "Recursos" na navegação; `/recursos` abre "Centros de trabalho" com as quatro entradas.                                                                                     |
| 2   | Criar centro "Costura QA" código "COSTQA"                                   | `POST` com `name`, `code`, `description: null`; página do centro; "Sem taxa vigente"; "Nenhuma taxa registrada.".                                                                |
| 3   | Criar outro centro com código "costqa"                                      | Mensagem de código repetido junto ao campo; dados mantidos.                                                                                                                      |
| 4   | Incluir taxa "25,5" desde uma data passada                                  | Um `POST` com `Idempotency-Key` UUID e corpo `{"hourly_rate":"25.5","effective_from":"AAAA-MM-DD"}`; "R$ 25,50 por hora desde …"; situação "Vigente", "sem fim".                 |
| 5   | Incluir taxa "27" a partir de amanhã (UTC)                                  | Histórico: primeira "até <hoje>", segunda "Futura" com "Cancelar taxa".                                                                                                          |
| 6   | Incluir taxa com início anterior a hoje                                     | Recusa "A nova taxa não pode começar antes de hoje." (ou "precisa começar depois do início da última taxa"); dados mantidos.                                                     |
| 7   | Cancelar a taxa futura                                                      | `POST .../cancel`; linha "Cancelada" com data; a primeira volta a "sem fim".                                                                                                     |
| 8   | Valores "1,1234567", "abc", "-1", "1.234", vazio e data vazia               | Bloqueados no campo, nenhum `POST`; "0" aceito.                                                                                                                                  |
| 9   | Resposta do `POST` de taxa perdida após gravar (interceptação)              | Aviso de resultado incerto; "Tentar de novo" usa a mesma chave e corpo; uma única taxa no histórico.                                                                             |
| 10  | Criar máquina "Reta QA" código "RTQA" no centro                             | Lista com o código do centro; filtro por centro no endereço.                                                                                                                     |
| 11  | Taxa de máquina 1,20 / 0,35 / 0,45                                          | "Total previsto: R$ 2,00 por hora"; corpo sem `hourly_rate`; total exibido = devolvido.                                                                                          |
| 12  | Inativar o centro com confirmação                                           | Estado "Inativo"; "Incluir taxa" ausente com a explicação; formulário de máquina não oferece o centro; editar "Reta QA" mostra o centro "(inativo)" e permite salvar mantendo-o. |
| 13  | Criar função "Costureira QA"; repetir com outra caixa                       | Recusa por nome repetido; inativar e reativar.                                                                                                                                   |
| 14  | Criar colaborador com função e matrícula "MQA"; repetir matrícula           | Recusa por matrícula repetida; matrícula vazia salva como ausente ("—").                                                                                                         |
| 15  | Conta B (auditor)                                                           | Centros, máquinas, funções e taxas visíveis sem ações de escrita; sem "Colaboradores"; `/recursos/colaboradores` direto: mensagem de permissão e nenhum `GET /employees`.        |
| 16  | Conta A na Beta (`catalog_manager`)                                         | Sem "Recursos"; endereço direto com permissão negada e nenhuma consulta de recursos.                                                                                             |
| 17  | Consultas de recursos atrasadas 3 s e troca para a Beta na página do centro | Volta à lista de centros, sem dados da Alfa.                                                                                                                                     |
| 18  | Id inválido (sem consulta) e inexistente                                    | "Este recurso não está disponível.".                                                                                                                                             |
| 19  | 320 px                                                                      | Listas, páginas, históricos e diálogos sem rolagem horizontal.                                                                                                                   |
| 20  | Console                                                                     | Nenhuma linha com token, senha, cabeçalho `Authorization`, nome ou matrícula de colaborador.                                                                                     |

Registrar o resultado de cada linha na seção "Evidências da etapa 10" do plano do Admin.
