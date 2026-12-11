# Roteiros — Intenção 261206

**Entradas:**
- `incident-response-questions.md` (Q1: A) e `incident-plan.md`.
- `operation/observability-setup/alarms.md` e `dashboards.md`.
- `construction/<unidade>/nfr-design/reliability-design.md` de U1 a U7.
- `construction/<unidade>/infrastructure-design/infrastructure-specification.md` de U1 a U7.

Os roteiros ficam em `docs/operacao/`. Cada um foi escrito pela unidade que criou o risco. A coluna "Testado" diz o que tem teste automático. Esta tabela é o índice.

## Por situação

| Situação | Roteiro | Escrito em | Testado |
|---|---|---|---|
| Ordem de resposta, severidade, comunicação, LGPD e revisão | `incidentes.md` | Esta etapa | Não; é um procedimento humano |
| Voltar o código | `volta-atras.md`, "Voltar o código (Vercel)" | Intenção 261127 | Não verificado nesta etapa |
| Primeira publicação de produção | `volta-atras.md`, "Primeira publicação de produção" | Deployment Pipeline desta intenção | Não; só na primeira promoção |
| Corrigir uma migração | `volta-atras.md`, "Corrigir uma migração" | Intenção 261127 | Pelo fluxo normal |
| Conferência da entrega falhou | `volta-atras.md`, "Quando a conferência falha" | Intenção 261127 | Não verificado nesta etapa |
| Configuração do Auth divergente e saída de emergência | `volta-atras.md`, "Conferência do Auth divergente (U7)" | Intenção 261127, U7 | A conferência roda a cada entrega |
| Desligar uma tarefa agendada | `volta-atras.md`, "Desligar as tarefas agendadas da U7" | Intenção 261127, U7 | Não |
| Renda do perfil (U1) | `volta-atras.md`, "Migração da renda (U1)" | U1 desta intenção | `tests/integration/u1-income/migration.test.ts` |
| Ajustes e avulsas (U2) | `volta-atras.md`, "Migração dos ajustes e avulsas (U2)" | U2 | `tests/integration/u2-income/migration.test.ts` |
| "De quem é" e confirmação (U3) | `volta-atras.md`, "De quem é e confirmação (U3)" | U3 | `tests/integration/u3-ownership/migration.test.ts` |
| Saldo, painel e resumo guardado (U4) | `volta-atras.md`, "Saldo e painel (U4)" | U4 | `tests/integration/u4-balance/migration.test.ts` e `summary.test.ts` |
| Cartões compartilhados (U5) | `volta-atras.md`, "Cartões compartilhados (U5)" | U5 | `tests/integration/u5-cards/migration.test.ts`; a conferência em homologação é um item de `liberacao.md` |
| Caixinhas (U6) | `volta-atras.md`, "Caixinhas (U6)" | U6 | `tests/integration/u6-savings/migration.test.ts` |
| VR/VA e a política 2026-12-v2 (U7) | `volta-atras.md`, "Intenção 261206, U7: VR/VA" | U7 | `tests/integration/u7-benefits/migration.test.ts`; o SQL de contorno não foi testado |
| Restaurar o backup | `backup.md`, "Restaurar em produção" e `ops:redelete` | Intenção 261127 | A restauração no Supabase local está na lista de `liberacao.md` |
| Trocar um segredo | `segredos.md`, "Trocar um segredo" | Intenção 261127 | Não |
| Criar a produção de novo, depois de perder o banco | `producao.md` | Environment Provisioning desta intenção | Na primeira criação |

## O que pode ser automatizado depois

Nenhum roteiro roda sozinho hoje, e isso foi decidido em `incident-plan.md`. Dois candidatos para a etapa de Feedback:
- **Teste de restauração:** um job que restaure o backup mais novo num Supabase local e confira as contagens. Ele precisaria rodar na sua máquina, por causa da regra de dados no Brasil.
- **A conferência dos compartilhamentos de U5:** pode ir para o job diário de indicadores, porque é só uma contagem.
