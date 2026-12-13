# Inventário dos Ambientes — Intenção 261206

**Entradas:**
- `environment-provisioning-questions.md` (Q1: A).
- `construction/<unidade>/infrastructure-design/infrastructure-specification.md` de U1 a U7.
- `operation/deployment-pipeline/cd-config.md`.
- `docs/operacao/ambientes.md`, o GitHub e a homologação, conferidos em 2026-12-11.

Esta intenção não pede serviço novo nem variável de ambiente nova. Tudo o que ela mudou chega pelas migrações e pelo código, que o `deliver.yml` aplica a cada merge. Por isso a homologação não precisou de nenhuma criação nesta etapa. A produção ainda não existe: o roteiro para criá-la está em `docs/operacao/producao.md` (Q1: A).

## Recursos por ambiente

| Recurso | Homologação | Produção |
|---|---|---|
| Supabase, em `sa-east-1` | Ativo. 21 migrações aplicadas (fatias 1 a 3); a 22ª, de U7, entra com o PR #14 | **Pendente**: `producao.md`, etapa 1 |
| Supabase Auth | Conferência `ok` (SMTP do Brevo, Google, token de 900 s, os quatro endereços de volta) | **Pendente**: `producao.md`, etapa 4 |
| Papel `app_server` | Com senha; `/api/saude` responde `ok` | **Pendente**: `producao.md`, etapa 7, depois das migrações |
| `pg_cron` (tarefas agendadas) | Criado pelas migrações | Virá com as migrações |
| Cliente Google OAuth | Cliente de homologação, com a tela de consentimento em modo de teste | **Pendente**: segundo cliente e tela publicada (`producao.md`, etapa 2) |
| Vercel, projeto `orcabeto` | 13 variáveis em Preview; funções em `gru1`; endereço fixo `orcabeto-homologacao.vercel.app` | **Pendente**: 13 variáveis em Production (`producao.md`, etapa 5); `orcabeto.vercel.app` ainda tem a publicação quebrada de 2026-12-04 |
| Ambiente do GitHub | `homologacao`: 4 variáveis, 7 segredos, só a branch `develop` | `producao`: criado, com 0 variáveis e 0 segredos (`producao.md`, etapa 6) |
| Brevo (SMTP) | Duas chaves: uma do Auth, outra dos convites | **Pendente**: duas chaves novas (`producao.md`, etapa 3) |
| Domínio | Não se aplica | `orcabeto.com.br`, depois da primeira publicação (`liberacao.md`, "Apontar o domínio") |
| Conta de teste | `E2E_TEST_EMAIL`; aceite da política 2026-12-v2 pela semente de U7 | Não se aplica |

## Segredos e parâmetros

| Onde | Homologação | Produção |
|---|---|---|
| Segredos do GitHub | `E2E_TEST_PASSWORD`, `HEALTH_CHECK_TOKEN`, `SUPABASE_ACCESS_TOKEN`, `SUPABASE_DB_PASSWORD`, `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID`, `VERCEL_TOKEN` | Os mesmos seis nomes, menos `E2E_TEST_PASSWORD`, com valores próprios |
| Variáveis do GitHub | `APP_ORIGIN`, `E2E_TEST_EMAIL`, `SUPABASE_POOLER_HOST`, `SUPABASE_PROJECT_REF` | Os mesmos nomes, menos `E2E_TEST_EMAIL` |
| Variáveis da Vercel | As 13 de `ambientes.md`, seção 3, em Preview | As mesmas 13, em Production, com valores novos (nenhum segredo de homologação reaproveitado) |

- Os nomes acima foram lidos pela API do GitHub. Os valores nunca são lidos nem escritos aqui.
- Nenhum segredo está no repositório: o gitleaks confere cada pull request (`quality-gates.md`, portão 10).

## Dados de pessoas

- **Homologação:** só dados de teste.
- **Produção:** ainda sem nenhum dado.
- Os dois bancos ficam em `sa-east-1`, como mandam as regras do projeto.
- O único serviço fora do Brasil é o Brevo, na União Europeia. Ele está declarado na política 2026-12-v2, que ainda espera a sua revisão.
