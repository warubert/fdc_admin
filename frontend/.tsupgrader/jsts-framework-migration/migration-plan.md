# Plano de migração Vite para Next.js

| Item | Origem e destino | Dependência | Validação | Estado |
| --- | --- | --- | --- | --- |
| 1 | Registrar referência do Vite e contratos | Nenhuma | Build, lint, testes e HTTP | Concluído |
| 2 | Adicionar Next no mesmo pacote, sem remover Vite | Referência | Build e servidor Next | Concluído |
| 3 | Adaptar home, 404, estilos e variável de API | Next instalado | Rotas, testes e integração tipada | Concluído |
| 4 | Comparar comportamento e solicitar revisão da transição | Paridade | Validação de runtime e navegador | Aprovado |
| 5 | Após aprovação, mudar scripts e CI e remover Vite desnecessário | Aprovação | Instalação limpa e validação final | Concluído |

## Alterações de contrato

| Contrato | Origem | Destino | Motivo e alternativa | Validação | Aprovação |
| --- | --- | --- | --- | --- | --- |
| Desenvolvimento | Vite 5173 | Next 5173 | Troca de framework; porta preservada após revisão | Startup, recarga e saída | Mudança aprovada |
| Rotas | React Router; fallback HTML com HTTP 200 | App Router; HTTP 404 real | Rotas nativas Next; manter React Router é alternativa | Home, 404 e navegação | Mudança aprovada |
| URL da API | `VITE_API_BASE_URL` | `NEXT_PUBLIC_API_BASE_URL` | Prefixo público do Next | Testes de cliente | Mudança aprovada |
| Build e CI | Vite | Next | Necessário ao corte; manter scripts conhecidos | Build, lint e testes | Mudança aprovada |
| Node | 24 | 24 | Preservar CI e ambiente | Validar na máquina local | Preservado |