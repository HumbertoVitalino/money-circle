# Relatório de Divergências — Intenção 261206

**Entradas:**
- `operation/environment-provisioning/environment-inventory.md` e `docs/operacao/ambientes.md`, seção 8.
- `operation/deployment-execution/deployment-log.md`.
- `operation/observability-setup/alarms.md`, `dashboards.md` e `slo-config.md`.
- `operation/incident-response/incident-plan.md`.
- `operation/performance-validation/test-results.md`.
- O repositório, o GitHub e a homologação, conferidos em 2026-12-11: as branches `main` e `develop`, os fluxos, as migrações e `/api/saude`.

Não há AWS Config: o produto roda na Vercel e no Supabase. As divergências abaixo comparam o que os documentos e os registros dizem com o que está de fato nos ambientes e no repositório.

## Ambientes

| Item | Esperado | Encontrado | Divergência | Ação |
|---|---|---|---|---|
| Migrações em homologação | 22 (`deployment-log.md`) | 22 arquivos em `supabase/migrations/`; a entrega de U7 aplicou a última, `20261211023306_u7_benefits.sql` | Nenhuma | — |
| Auth de homologação | Conferência `ok` | `ok` no `migrar` das 9 entregas | Nenhuma | — |
| Saúde de homologação | `/api/saude` com `200` | `200` em 1,38 s, com partida a frio | Nenhuma | — |
| `orcabeto.vercel.app` | Sem publicação até a primeira de `main` | Ainda aponta para a publicação quebrada de 2026-12-04, e responde `307` | **Conhecida** (`ambientes.md`, seção 3) | É substituída na primeira publicação de `main`. Nada a fazer antes |
| Ambiente `producao` do GitHub | Vazio até `producao.md` | 0 variáveis e 0 segredos | Nenhuma: está no roteiro | `producao.md`, etapa 6 |
| DMARC de `orcabeto.com.br` | `p=quarantine` depois de um email real aprovado | Continua `p=none` | **Pendente** | Conferir um email da homologação no Gmail ("Mostrar original") e endurecer antes da produção (`ambientes.md`, seção 8) |

## Documentos

| Documento | O que diz | Realidade | Ação |
|---|---|---|---|
| `docs/operacao/ambientes.md`, seção 8, tabela | "Atualizado em 2026-12-05"; homologação com "12 migrações aplicadas" | São 22 migrações, e as fatias 1 a 4 estão publicadas | **Atualizar a tabela** com a data e as 22 migrações |
| `docs/operacao/ambientes.md`, seção 8, "Conferido em 2026-12-11" | "A fatia 4 (U7, a 22ª migração) entra com o PR #14" | O PR #14 entrou, e a entrega 48803824985 aplicou a migração | **Trocar para o passado**, com o número da execução |
| `environment-inventory.md` | 21 migrações; a 22ª entra com o PR #14 | Já aplicada | Nenhuma: é um registro datado da etapa. Este relatório traz a correção |

## Fluxos do GitHub

| Item | Esperado | Encontrado | Divergência | Ação |
|---|---|---|---|---|
| `auth-config.yml` toda segunda-feira (`alarms.md`, "Alertas que já existiam") | Conferir o Auth dos dois ambientes toda semana | **Nunca rodou.** Um fluxo agendado só roda na branch padrão, `main`, que só tem os 2 commits iniciais e nenhum fluxo. Nas segundas-feiras desde a criação, nada rodou | **Real, mas coberta**: o `migrar` de cada entrega confere o Auth de homologação, e as 9 deram `ok` | Rodar à mão uma vez em `develop` (o fluxo aceita `workflow_dispatch`). Depois do PR #15, ele passa a rodar sozinho |
| `indicators.yml` todo dia | Alerta diário de erros e p95 em produção | Ainda não está em `develop` (vem no PR #16) nem em `main` | **Conhecida** (`alarms.md`: "só pode ser provado em `main`") | Rodar à mão no dia do merge do PR #15 (`liberacao.md`) |
| Commits fora de `develop` | Os registros da Operação entram por pull request | 10 commits na branch `docs/261206-operation`, no PR #16 aberto | Nenhuma: é o fluxo combinado | Merge do PR #16 antes da promoção |

## Versões no CI

| Item | Em uso | Aviso | Ação |
|---|---|---|---|
| Supabase CLI | v3.4.0 | O CI avisa que a v3.6.0 existe | Atualizar numa branch própria, com o CI verde |
| `actions/checkout@v4`, `actions/setup-node@v4`, `actions/upload-artifact@v4` | Feitas para Node 20 | O GitHub avisa que Node 20 está obsoleto e já roda essas ações em Node 24 | Subir para as versões feitas para Node 24, numa branch própria |
| `.gitleaksignore` | 29 linhas | Cresce uma linha por fatia, pelas chaves fixas dos testes | Feedback, Q3: A (`feedback-loop.md`, item O3) |

## Resumo

- **Nenhuma divergência na homologação**: migrações, Auth, saúde e publicação batem com os registros.
- **Pendentes antes da produção**:
  - o DMARC;
  - a primeira execução dos dois fluxos agendados;
  - a seção 8 de `ambientes.md`, desatualizada.
- **Versões a acompanhar**: Supabase CLI e ações em Node 20. Nenhuma das duas bloqueia hoje.
