# Problemas — Validação da Parte 2

Campos e regras em [data-model.md](data-model.md). `gravidade`: bloqueante ou não bloqueante.
`causa`: painel, backend ou ambiente. `decisão`: corrigido, pendência ou bloqueio externo.

## Bloqueantes do painel

Nenhum. Nenhuma correção de código foi necessária (T027).

## PB-001 — painel sem favicon

- **passo / papel**: X3; todos os papéis, tela de login.
- **descrição**: o navegador pede `/favicon.ico` e recebe 404, o que gera um erro no console;
  esperado: nenhum erro além das recusas provocadas.
- **evidência**: `GET http://localhost:5173/favicon.ico` → 404; `frontend/src/app/` não tem ícone.
- **gravidade**: não bloqueante.
- **causa**: painel.
- **decisão**: pendência. Proposta: adicionar o ícone da marca (`src/app/icon.*`) quando o lojista
  fornecer a identidade visual.
