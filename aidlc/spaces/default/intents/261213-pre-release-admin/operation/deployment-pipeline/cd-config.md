# Configuração da publicação: ajustes antes da primeira subida e painel administrativo

O fluxo de publicação já existe e continua o mesmo: `.github/workflows/deliver.yml`, em três partes (migrar, publicar, conferir), e a Vercel não é ligada ao Git. Esta entrega usa a parte **migrar** sem mudança e acrescenta uma conferência à parte **conferir**, em homologação.

## O que muda

| Arquivo | Mudança | Por quê |
| --- | --- | --- |
| `e2e/homologacao/entrega.spec.ts` (rodado pelo passo "Demo end to end with the test account (homologação)" do `conferir`) | Depois do bloco de VR/VA, confere que `/admin` e `/admin?dias=90` respondem 404 para a conta de teste fixa. Ninguém é cadastrado em `private.admin`, e nada é escrito | FR3.1, Q1 (C) |

Não mudam:

- **Migrar:** o `supabase db push` aplica `20261213120000_admin_insights.sql` como qualquer migração. Ela só acrescenta tabelas, funções e o agendamento `record_daily_metrics` (NFR6). O `pg_cron` já está ligado nos dois projetos, porque as tarefas da U7 usam o mesmo mecanismo.
- **Publicar:** nenhuma variável nova. `contato@orcabeto.com.br` não é segredo e fica no código.
- **Semear:** a conta de teste não é administradora e continua assim (Q1 C).
- **Lighthouse:** o painel, a fatura e `/` continuam medidos como antes. `/admin` não é medido: só o administrador o abre, e a NFR3 desta entrega é conferida pela integração (Build and Test).

## Cadastro do administrador (Q2 A)

É manual, uma vez por ambiente, com o SQL de `docs/operacao/admin.md`, rodado como dono do banco no SQL Editor do Supabase. Nenhum segredo novo entra no GitHub nem na Vercel.

| Ambiente | Quando | Pré-requisito |
| --- | --- | --- |
| Homologação | depois do merge desta branch em `develop` e de a `entrega-homologacao` ficar verde | a sua conta já tem perfil em homologação |
| Produção | depois da promoção de `develop` para `main` (PR #15) e da primeira entrada com a sua conta em produção | a infraestrutura de produção pronta (`docs/operacao/producao.md`) |

Depois de restaurar um backup, cadastre de novo (`docs/operacao/backup.md`).

## Conferido antes da publicação

- Prettier, ESLint (`--max-warnings=0`) e `tsc --noEmit` aceitam `e2e/homologacao/entrega.spec.ts`.
- A mesma conferência, 404 para uma conta comum em `/admin` e em `/admin?dias=90`, passou na ponta a ponta local (`e2e/admin/admin.spec.ts`, Build and Test, 131 de 131).
- A conferência em homologação só roda de verdade na primeira publicação (Deployment Execution).

## Ordem dos passos no `conferir` de homologação

1. Saúde (`/api/saude`), email, configuração.
2. Páginas legais e retorno do Google.
3. Ponta a ponta de homologação. **Novo:** inclui o 404 de `/admin` para a conta de teste.
4. Lighthouse do painel e da fatura.
5. Lighthouse de `/` como visitante.
6. Estado `entrega-homologacao` no commit.

Uma falha em qualquer passo deixa `entrega-homologacao` vermelha e bloqueia a promoção para `main`.
