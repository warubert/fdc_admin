# Decisões autônomas — 005-estoque-variantes

Decisões tomadas sem consulta ao usuário depois do clarify (fase, contexto, opções, escolha e justificativa).

## D1 — Fase 4 (plan): `409` genérico no registro de movimento

- **Contexto**: o spec previa mensagens distintas para saldo insuficiente e chave reutilizada; o contrato documenta um único `409` ("Insufficient stock, overflow, or idempotency key reused with different data") e o backend (`presentation/inventory.rs`) devolve o código genérico de conflito para os três casos.
- **Opções**: (a) distinguir pelo texto da mensagem do servidor; (b) uma única mensagem de conflito que cita saldo negativo/fora do limite e manda conferir saldo e histórico.
- **Escolha**: (b). Spec ajustado (US3 cenários 6 e 9, FR-014).
- **Justificativa**: Princípio II (não inferir formatos) e FR-021 (não exibir texto do servidor); o painel nunca reutiliza a chave com dados diferentes, então o caso real é o de saldo.

## D2 — Fase 4 (plan): ponto seguido de três dígitos no custo unitário

- **Contexto**: o campo de preço trata "1.234" como milhar; com seis casas, "0.125" pode ser custo fracionário.
- **Opções**: (a) milhar, como no preço; (b) decimal; (c) recusar como ambíguo e pedir vírgula.
- **Escolha**: (c) — "Use vírgula para separar as casas decimais."
- **Justificativa**: a opção mais conservadora para dinheiro (Princípio V): evita erro de mil vezes no custo sem mudar a regra do preço.

## D3 — Fase 4 (plan): localizar a variante na página de estoque

- **Contexto**: o contrato de catálogo não tem `GET` individual de variante, e a página precisa mostrar SKU e estado.
- **Opções**: (a) SKU na URL; (b) percorrer a lista paginada de variantes do produto (`limit` 100) até achar; (c) mostrar a página sem identificar a variante.
- **Escolha**: (b), parando em página incompleta ou no deslocamento máximo.
- **Justificativa**: Princípio II (sem presumir endpoint) e dado confiável vindo da API; produtos têm poucas variantes.

## D4 — Fase 4 (plan): fuso da loja

- **Contexto**: datas do histórico devem aparecer no fuso da loja, mas o contrato de identidade não expõe fuso.
- **Escolha**: constante única `America/Sao_Paulo` na formatação (troca simples quando o contrato expuser o fuso).
- **Justificativa**: Restrições técnicas (UTC na API, conversão só na apresentação); o fuso do navegador não é o da loja.

## D5 — Fase 4 (plan): extração do analisador decimal

- **Contexto**: o custo unitário (6 casas) precisa do mesmo analisador do formato brasileiro do preço (2 casas).
- **Opções**: (a) copiar em `inventory`; (b) extrair para `shared/domain/decimalInput.ts` e fazer `parsePriceInput` delegar.
- **Escolha**: (b), registrada no Complexity Tracking do plano.
- **Justificativa**: evita duplicar regra monetária; os testes existentes de `money.test.ts` garantem comportamento igual do preço.

## D6 — Fase 7 (implement): sobretítulo da página de estoque

- **Contexto**: contracts/ui-stock.md pede o sobretítulo "Estoque"; as demais páginas (produto, categoria) escrevem o sobretítulo em maiúsculas literais (`PRODUTO`), pois `eyebrowClass` não aplica `uppercase`.
- **Opções**: (a) "Estoque" em caixa mista; (b) "ESTOQUE", como as outras páginas.
- **Escolha**: (b).
- **Justificativa**: consistência visual com a página do produto; o texto continua sendo o mesmo para quem lê (o rótulo acessível não muda).

## D7 — Fase 7 (implement): localização da variante e limite de deslocamento

- **Contexto**: `locateVariant` percorre `GET /products/{id}/variants` com `limit` 100 (D3); o deslocamento máximo do contrato é 10.000.
- **Escolha**: pede os deslocamentos 0, 100, … até 10.000 inclusive (no máximo 101 consultas) e rejeita com `not_found` se a variante não aparecer; erros da lista (inclusive `not_found` do produto) interrompem a busca e são repassados.
- **Justificativa**: usa só o que o contrato documenta (Princípio II); `isBeyondOffsetLimit` do catálogo trata 10.000 como válido.

## D8 — Fase 7 (implement): ponto ambíguo no custo só com 1 a 3 dígitos antes

- **Contexto**: D2 recusa "1.234"/"0.125". Um valor como "1234.567" não pode ser milhar (mais de três dígitos antes do ponto).
- **Escolha**: `ambiguous_dot` só vale quando a parte antes do ponto tem de 1 a 3 dígitos e a parte depois tem exatamente três; "1234.567" é decimal.
- **Justificativa**: mesma regra de reconhecimento de milhar do preço; sem ambiguidade real não há motivo para recusar.

## D9 — Fase 7 (implement): saldo previsto só no ajuste

- **Contexto**: o clarify (3) fala do saldo previsto no ajuste; o contrato de UI o descreve só para ajuste válido.
- **Escolha**: exibir "Saldo previsto" e o aviso "O saldo ficaria negativo." só no tipo Ajuste, sem bloquear o envio.
- **Justificativa**: escopo do spec (Princípio VII); o servidor decide (Princípio I).

## D10 — Fase 7 (implement): contadores separados de recarga de saldo e histórico

- **Contexto**: R5 manda gravar o saldo com `balance_after` e recarregar só o histórico no sucesso; uma recarga do saldo logo depois sobrescreveria o valor confirmado com um valor possivelmente anterior.
- **Escolha**: a página tem um contador de recarga do histórico (sucesso, nova tentativa) e outro do saldo (só resultado incerto, nova tentativa do saldo).
- **Justificativa**: evita sobrescrever o saldo autoritativo; cobre SC-005.

## D11 — Fase 7 (implement): diálogo continua aberto durante a recarga do saldo

- **Contexto**: no resultado incerto o saldo é recarregado (estado `loading`) com o diálogo aberto; desmontá-lo perderia os dados e a intenção (chave).
- **Escolha**: a página guarda o último saldo confirmado (`knownBalance`, ajuste de estado durante o render) e mantém o diálogo montado.
- **Justificativa**: Princípio V (nova tentativa com os mesmos dados e a mesma chave) e FR-014.

## D12 — Fase 7 (implement): alterações em testes e auxiliares existentes

- **Contexto**: a regra permite ajustar testes existentes só para acrescentar expectativas.
- **Alterações**: `store.test.tsx` (chave `stock` e dois casos novos); `variantsSlice.test.ts` (estado inicial com `located`, mais um bloco novo); `variantThunks.test.ts` e `VariantTable.test.tsx` (blocos novos); auxiliares `recordingStore.ts` (`stockGateway`, `newIdempotencyKey` sequencial, `sequentialKeys`), `renderProducts.tsx` e `twoStores.tsx` (`stockGateway`, chave determinística, `permissions`, `varianteId`). `money.test.ts` ficou intacto e passa com `parsePriceInput` delegando ao `parseDecimalInput`.
- **Justificativa**: nenhuma verificação foi removida ou enfraquecida.

## D13 — Fase 7 (implement): T046 sem mudança de código

- **Contexto**: T046 previa ajustar a saída da página de estoque após a troca de loja e o que os testes T043–T045 exigissem.
- **Resultado**: a saída para a lista (mesmo mecanismo da página do produto) já nasceu em T035; os testes T043–T045 passaram sem mudança de código. O teste de registro em andamento durante a troca confirma o descarte pelo diálogo "Descartar alterações?" (o diálogo tem dados digitados), como nos outros formulários.

## D14 — Fase 8 (polish): roteiro manual e 320 px sem credenciais (T052, T049)

- **Contexto**: `http://localhost:3000/api/v1/health/ready` respondeu `200`, mas não há credenciais das contas A e B disponíveis no ambiente (nenhuma variável, arquivo ou sessão), e a regra proíbe criar contas, rodar `bootstrap-owner` ou pedir senhas.
- **Escolha**: o roteiro de quickstart.md (17 linhas) e a conferência visual em 320 px ficam pendentes; as evidências do plano registram o bloqueio e as linhas como pendentes. A verificação de 320 px foi coberta apenas por testes (tabelas empilhadas com `data-label`, sem larguras fixas).
- **Justificativa**: regra de autonomia e de credenciais; o lojista ou quem tiver as contas executa o roteiro antes do aceite.

## D15 — Fase 8 (polish): Prettier e arquivos de spec

- **Contexto**: `npm run format:check` (gate da CI) não cobre `specs/`; `npx prettier --check ../specs/005-estoque-variantes` acusa avisos nos Markdown de spec, como já ocorre em `specs/004-precos-variantes` (artefatos gerados pelo speckit).
- **Escolha**: não reformatar os artefatos do speckit; `docs/frontend_admin_plano.md` passa na verificação.
- **Justificativa**: fora do gate e do escopo; reformatar tasks/spec geraria ruído sem valor.

- **Atualização de D14 (18/12/2026)**: a pedido do usuário, o roteiro foi executado com as credenciais locais da etapa 3: 17 de 17 linhas passaram (evidências no plano do Admin). Depois, a pedido do usuário, o backend foi reiniciado com a `main` (`0584e12`) e as migrations 0021–0028 aplicadas em `fdc_admin_stage3`; o roteiro repetido passou 17 de 17 com o custo unitário, confirmado pela valorização da variante.

## D16 — Roteiro manual: saída da página de estoque após trocar para loja sem leitura de estoque

- **Contexto**: a linha 13 do roteiro mostrou "Você não tem permissão" em vez de voltar a `/produtos` quando a nova loja não dá `inventory.stock.read`; o efeito de saída ficava dentro do componente desmontado pela verificação de permissão. O teste existente não pegava o caso porque a identidade falsa voltava sempre à Loja A.
- **Escolha**: mover a saída para `useLeaveAfterTenantSwitch` no componente externo; `twoStores` ganhou `betaPermissions` opcional; teste novo em `VariantStockScreen.tenantSwitch.test.tsx` (falhou antes da correção).
- **Justificativa**: contrato de UI (seção 2: "Troca de loja: volta à lista de produtos") e Princípio III. A página do produto tem o mesmo padrão para lojas sem leitura de catálogo, fora do escopo desta etapa.
