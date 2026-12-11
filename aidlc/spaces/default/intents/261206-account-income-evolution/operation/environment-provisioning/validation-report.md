# Relatório de Validação dos Ambientes — Intenção 261206

**Entradas:** `environment-provisioning-questions.md` (Q1: A), `environment-inventory.md`, `operation/deployment-pipeline/cd-config.md` e `construction/<unidade>/infrastructure-design/infrastructure-specification.md` de U1 a U7.

**Resultado:**
- **Homologação:** validada.
- **Produção:** pendente, com roteiro. Foi isso que você escolheu na Q1. A produção é criada antes da promoção para `main`, seguindo `docs/operacao/producao.md`.

## Conferências feitas em 2026-12-11

| # | Conferência | Como | Resultado |
|---|---|---|---|
| 1 | A homologação responde | `curl https://orcabeto-homologacao.vercel.app/api/saude` | `200 {"status":"ok"}` em 1,9 s (primeira chamada, função fria) |
| 2 | Última entrega em homologação | `gh run list --workflow deliver.yml` | O merge do PR #13 (fatia 3) passou nas três partes: migrar, publicar e conferir |
| 3 | O portão da promoção | `gh api .../commits/develop/status` | `entrega-homologacao`: `success` |
| 4 | Segredos e variáveis de homologação | `gh api .../environments/homologacao/{secrets,variables}` | 7 segredos e 4 variáveis, os nomes de `ambientes.md`, seção 4 |
| 5 | Ambiente de produção no GitHub | `gh api .../environments/producao/{secrets,variables}` | Existe, com 0 segredos e 0 variáveis. **Pendente** |
| 6 | Migrações em `develop` | `git ls-tree origin/develop supabase/migrations` | 21. O PR #14 traz a 22ª (`20261211023306_u7_benefits.sql`) |
| 7 | Proteção das branches | `gh api .../branches/{develop,main}/protection` | `develop` exige `ci`; `main` exige `ci` e `entrega-homologacao`; vale para administradores |
| 8 | CI do PR #14 | `gh run list --branch feature/slice-4-benefits` | Verde no commit `c1e81b8`, depois da correção do teste de teclado |

## O que a infraestrutura de cada unidade pede, e se a homologação já tem

| Unidade | Pede de infraestrutura (`infrastructure-specification.md`) | Homologação |
|---|---|---|
| U1 | Migração da renda da pessoa (exceção declarada) | Aplicada |
| U2 | Tabelas de ajustes e avulsas, com RLS | Aplicadas |
| U3 | Colunas de "de quem é", funções restritas | Aplicadas |
| U4 | Resumos guardados; semente da conta de teste | Aplicados; o `semear` roda a cada entrega |
| U5 | Cartões compartilhados; cartão de referência | Aplicados; o `semear` mantém o cartão |
| U6 | Caixinhas; caixinhas de referência | Aplicadas; o `semear` mantém as caixinhas |
| U7 | Benefícios, Pago com, política 2026-12-v2; VR de referência | **Entra com o PR #14.** O `deliver.yml` aplica a migração e semeia o VR e o aceite da conta de teste |

Nenhuma unidade pede variável, serviço, região ou permissão nova. Não falta nada na infraestrutura que o código desta intenção não traga sozinho.

## Riscos e o que fazer

| Risco | Efeito | O que fazer |
|---|---|---|
| A primeira publicação de produção falha em `/api/saude` | O `app_server` só ganha senha depois das migrações | `producao.md`, etapa 7: definir a senha e rodar o `deliver.yml` à mão, ou aplicar as migrações antes do merge |
| A tela de consentimento do Google continua em "Teste" | Só as contas da lista de teste entram em produção | `producao.md`, etapa 2, e a conferência de `liberacao.md` com uma conta fora da lista |
| Um segredo de homologação é reaproveitado em produção | Uma chave vazada valeria nos dois ambientes | `producao.md`, etapas 3 e 5: valores novos para todos |
| O plano gratuito do Supabase só permite dois projetos ativos | Não sobra espaço para um terceiro projeto | Não criar outro projeto; um projeto pausado por inatividade é reativado no painel |

## Segurança

- **Nenhum controle foi removido ou enfraquecido nesta etapa.** Nada foi criado ou mudado nas contas: só leituras pelo `gh` e pelo `curl`.
- **O roteiro mantém os controles que já existem:**
  - RLS e o papel `app_server` restrito;
  - o esquema `app` fora da API de dados;
  - a conferência do Auth antes de cada migração;
  - segredos só nos ambientes do GitHub e na Vercel;
  - nenhum valor em arquivo do repositório.
