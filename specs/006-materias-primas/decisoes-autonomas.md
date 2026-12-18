# Decisões autônomas — 006-materias-primas

Decisões tomadas sem consulta ao usuário depois do clarify (fase, contexto, opções, escolha e justificativa).

## D1 — Fase 4 (plan): reaproveitar as peças genéricas do catálogo

- **Contexto**: `materials` precisa de `Result`, erros, criador de thunk com `settle`, helpers HTTP, paginação, mensagens comuns e estilos de tabela, que vivem em `catalog`.
- **Opções**: (a) importar de `catalog`, como `inventory` já faz; (b) mover para `shared/`; (c) copiar.
- **Escolha**: (a), registrada no Complexity Tracking do plano (research R2).
- **Justificativa**: Princípio VII (menor mudança, sem refatoração ampla) e precedente da etapa 7.

## D2 — Fase 4 (plan): rótulos das unidades em português, próprios do painel

- **Contexto**: `GET /units` devolve `name` sem idioma documentado; o painel exige textos em português.
- **Opções**: (a) exibir `name` do servidor; (b) rótulos próprios por código, com dimensão vinda da API.
- **Escolha**: (b) (research R3).
- **Justificativa**: FR-016; a dimensão continua sendo autoridade do servidor.

## D3 — Fase 4 (plan): zeros à direita do fator

- **Contexto**: o fator chega como texto `NUMERIC` e pode trazer zeros à direita ("0.010000").
- **Escolha**: a exibição remove zeros à direita da fração (não muda o valor) e usa formato brasileiro só por manipulação de texto (research R4).
- **Justificativa**: Princípio V (sem ponto flutuante) e legibilidade ("1 cm = 0,01 m").

## D4 — Fase 4 (plan): regras do analisador de quantidade antecipado

- **Contexto**: o clarify pediu o analisador sem definir sinal, zero e ponto ambíguo.
- **Escolha**: modos `positive` e `signed`; zero recusado nos dois; ponto seguido de três dígitos recusado pedindo vírgula, como o custo unitário da etapa 7 (D2/D8 da etapa 7) (research R5).
- **Justificativa**: ADR-007 (entrada/saída positivas, ajuste não nulo) e a regra mais conservadora para quantidades.

## D5 — Fase 4 (plan): teto do índice de categorias de material

- **Contexto**: a spec citava o deslocamento máximo como teto, mas a etapa 4 usa teto de 1.000 categorias.
- **Escolha**: teto de 1.000 (10 consultas de 100) com aviso de truncamento; spec ajustada (Edge Cases).
- **Justificativa**: consistência com a regra já aceita na etapa 4 (research R6).

## D6 — Fase 4 (plan): `503` em rotas de materiais

- **Contexto**: o contrato de materiais não documenta `503`, mas a constituição manda exibi-lo.
- **Escolha**: tratar `503` como indisponível em todas as rotas (`COMMON_ERRORS`), como nas etapas anteriores.
- **Justificativa**: Princípio V; comportamento já existente nos gateways do catálogo e do estoque.

## D7 — Fase 6 (analyze): `404` na edição do material

- **Contexto**: o `PUT /admin/materials/{id}` responde `404` tanto para categoria quanto para material inexistente, sem distinguir.
- **Opções**: (a) tratar sempre como categoria indisponível; (b) tratar sempre como material indisponível; (c) mostrar categoria indisponível, recarregar o índice e consultar o material de novo, mostrando "Este material não está disponível." se ele sumiu.
- **Escolha**: (c); spec FR-010, contrato de UI e T031 ajustados.
- **Justificativa**: Princípio II (não inferir formato) com a menor perda de informação para o usuário; usa só consultas documentadas.

## D8 — Fase 6 (analyze): resultado do loop

- Duas rodadas: a 1ª com 3 MEDIUM e 5 LOW (corrigidos), a 2ª com 1 LOW (corrigido). Nenhum item pendente.

## D9 — Fase 8 (implement): aviso "Material criado." guardado no slice

- **Contexto**: o contrato de UI manda navegar para `/materiais/{id}` com o aviso "Material criado." após a criação; a lista e a página são telas diferentes.
- **Opções**: (a) aviso em parâmetro do endereço; (b) aviso no slice `materials`, lido e limpo pela página, como em produtos.
- **Escolha**: (b) (`notice` no slice, `selectMaterialNotice`, `materialNoticeShown`).
- **Justificativa**: precedente da etapa 5 (`productNoticeShown`); não deixa estado no endereço nem recarrega o aviso ao atualizar a página.

## D10 — Fase 8 (implement): gateway completo já na história 2

- **Contexto**: T034 previa `setStatus`, `addConversion` e `removeConversion` devolvendo `unexpected` até as histórias 3 e 4.
- **Opções**: (a) stubs temporários; (b) implementar e testar as oito operações de uma vez.
- **Escolha**: (b); os testes do gateway cobrem todas as operações antes da implementação.
- **Justificativa**: evita código descartável; a UI das histórias 3 e 4 continua entregue nas fases próprias.

## D11 — Fase 8 (implement): ordem teste → código nas camadas de estado e UI

- **Contexto**: os testes de domínio, gateways e thunks foram escritos e vistos falhando antes do código. Os testes de slices, seletores e de UI foram escritos na mesma sessão logo depois do código correspondente, não antes.
- **Opções**: (a) apagar o código e refazer na ordem estrita; (b) manter e registrar o desvio, com testes que cobrem cada regra do contrato de UI.
- **Escolha**: (b); o desvio fica registrado no relatório do implement.
- **Justificativa**: nenhum teste foi enfraquecido nem removido, e a execução dos testes de UI encontrou um defeito de teste (identidade falsa não acompanhava a loja ativa) em vez de defeito do produto. Princípio VI continua exigindo teste primeiro nas próximas etapas.

## D12 — Fase 8 (implement): categoria atual sempre selecionável na edição

- **Contexto**: na edição, a categoria do material pode não estar no índice (teto de 1.000 ou exclusão concorrente).
- **Escolha**: o select inclui a categoria atual do material (nome devolvido pelo servidor) quando ela não está no índice.
- **Justificativa**: o formulário não deve descartar a categoria atual por falha do índice; o servidor continua decidindo (`404`).

## D13 — Fase 8 (implement): unidades de habilitação e `409`/`422`

- **Contexto**: o diálogo "Habilitar unidade" mostra só as unidades compatíveis do estado atual.
- **Escolha**: após `409` ou `422` o diálogo mostra a mensagem e a página consulta o material de novo (FR-015); a escolha do select só vale enquanto a unidade continua compatível, senão passa para a primeira compatível.
- **Justificativa**: evita reenvio da mesma unidade já habilitada em outra aba e mantém os dados do servidor como autoridade.

## D14 — Fase 8 (implement): sinal "+" no modo `positive` do analisador

- **Contexto**: R5 define `negative` para sinal "-" no modo `positive`, sem tratar "+".
- **Escolha**: "+" em `positive` é `invalid`; em `signed` é aceito e removido. "-" sozinho ou "--2" é `invalid`.
- **Justificativa**: regra mais conservadora; o modo `signed` cobre o ajuste da etapa 9.

## D15 — Fase 8 (implement): validação de 320 px e git diff dos tipos

- **Contexto**: (1) o sandbox não tem navegador para medir 320 px; (2) `git diff --exit-code -- src/api/generated` falha para um arquivo novo marcado com `git add -N`, pois o diff mostra o arquivo inteiro como adição.
- **Escolha**: (1) T058 foi feito por revisão: tabelas empilhadas e diálogos reaproveitam as classes do catálogo, sem larguras fixas; a medição visual fica no roteiro do lojista (linha 18). (2) O `git diff` foi executado nos três tipos já versionados (sem diferença) e `materials.ts` foi comparado por `sha256sum` antes e depois do `api:generate` (idêntico).
- **Justificativa**: o efeito do gate é preservado (tipos gerados e versionados em dia) sem criar commit.

## D16 — Validação manual: unidade-base ausente nas conversões do backend

- **Contexto**: no roteiro manual, a seção "Unidades e conversões" não mostrava a unidade-base. O backend devolve em `conversions` só as unidades habilitadas (`NOT is_base` em `src/materials/infrastructure.rs`), enquanto a spec (FR-012) exige listar a base.
- **Opções**: (a) esperar mudança no backend; (b) montar a linha da base no painel a partir de `material.base_unit`, com fator 1, sem duplicar se o servidor a incluir.
- **Escolha**: (b), em `conversionRows` (`frontend/src/materials/domain/conversion.ts`), com testes de domínio e de UI escritos antes e vistos falhando.
- **Justificativa**: o ADR-007 garante que a base é sempre permitida e tem fator 1 para si mesma, então não se presume dado do servidor. A divergência de descrição do contrato fica registrada no plano do Admin.

## D17 — Validação manual: sinal de volta à lista após a seleção da loja no login

- **Contexto**: a seleção da loja no login emite `tenantContextReset({ reason: 'switch' })`, que liga `materials.listRequired`. A lista não descartava o sinal, então a primeira página de material aberta pela lista voltava a `/materiais`.
- **Opções**: (a) a página de detalhe ignorar o sinal já ligado ao montar. Foi rejeitada porque o `SessionGate` desmonta a página durante a troca, e ela remonta com o sinal ligado, o que quebra a saída após a troca (3 testes falharam). (b) A lista de materiais descartar o sinal, porque quem está nela já cumpriu o "voltar à lista".
- **Escolha**: (b), em `MaterialsScreen`, com teste de regressão em `MaterialsScreens.tenantSwitch.test.tsx` escrito antes e visto falhando.
- **Justificativa**: menor mudança que preserva a saída após a troca de loja. O mesmo defeito existe na página do produto (anterior à etapa) e fica registrado no plano do Admin, fora do escopo da etapa 8.
