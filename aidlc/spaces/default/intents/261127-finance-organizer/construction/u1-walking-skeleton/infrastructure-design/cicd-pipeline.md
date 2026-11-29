# Pipeline de CI/CD — U1 Fatia fina (`u1-walking-skeleton`)

**Entradas:**
- As decisões de CI, migrações e configuração: Q1–Q3 de `infrastructure-design-questions.md`.
- O `npm run verify` de `construction/u1-walking-skeleton/nfr-design/observability-design.md` (NFR11.2, NFR11.3).
- A segurança e os segredos de `construction/u1-walking-skeleton/nfr-design/security-design.md`.
- A verificação de saúde de `construction/u1-walking-skeleton/nfr-design/reliability-design.md`.
- As metas de `performance-design.md`.
- Os componentes de `logical-components.md` e de `inception/domain-design/components.md`.
- Os fluxos de `construction/u1-walking-skeleton/functional-design/functional-spec.md`.
- O fluxo de branches de `team.md`: feature → `develop` → `main`, as duas protegidas.

## Quem publica

**Publicação automática desligada:** a publicação automática da Vercel a cada push fica desligada para `develop` e `main` (configuração `git.deploymentEnabled` em `vercel.json`, comportamento do produto a conferir no B1).

**Quem publica no lugar dela:** o próprio GitHub Actions, depois da migração, com a CLI da Vercel. Assim, migração, publicação e conferência rodam em sequência, num só fluxo, e uma migração com falha impede a publicação.

**Pull requests:** as prévias da Vercel em pull requests ficam desligadas. O pull request é testado só no CI, contra o Supabase local.

## Fluxo de entrega

```mermaid
flowchart LR
    PR["Pull request<br/>para develop ou main"] --> CI["ci.yml: npm run verify<br/>+ varredura de segredos"]
    CI -->|verde| Merge["Merge permitido"]
    Merge --> Mig["deliver.yml 1: migrar<br/>o banco do ambiente"]
    Mig -->|ok| Pub["deliver.yml 2: publicar<br/>na Vercel pela CLI"]
    Pub --> Check["deliver.yml 3: conferir<br/>saúde, ponta a ponta, Lighthouse"]
    Mig -->|falha| Stop["Para: nada é publicado"]
```

<!-- Text fallback: um pull request para develop ou main roda o npm run verify e a varredura de segredos; com tudo verde, o merge é permitido; depois do merge, o fluxo de entrega migra o banco do ambiente; só se a migração der certo, publica na Vercel pela CLI; depois confere a saúde, o teste ponta a ponta e o Lighthouse; se a migração falhar, nada é publicado. -->

## Etapas e portões

| # | Fluxo e etapa | Quando | O que faz | Se falhar |
|---|---|---|---|---|
| 1 | `ci.yml` — instalar | Todo pull request | `npm ci` com cache; Node.js 24 fixado | Bloqueia o merge |
| 2 | `ci.yml` — Supabase local | Todo pull request | A CLI do Supabase sobe o banco, a autenticação e o capturador de emails no Docker do executor e aplica as migrações do zero | Bloqueia o merge |
| 3 | `ci.yml` — `npm run verify` | Todo pull request | Tipos, lint, formatação, unidade, integração (RLS, não membro, colisões), ponta a ponta com o Playwright contra `next build` + `next start` local (inclusive a confirmação do email pelo capturador), cobertura de pelo menos 80% das linhas | Bloqueia o merge |
| 4 | `ci.yml` — varredura de segredos | Todo pull request | Procura chaves no diff e no histórico novo; procura as variáveis privadas no pacote do navegador | Bloqueia o merge |
| 5 | `deliver.yml` — migrar | Push em `develop` (ambiente `homologacao`) ou em `main` (ambiente `producao`) | Confere se o projeto Supabase está ativo e, se estiver pausado, para com a mensagem "Projeto pausado: reative no painel e rode o fluxo de novo". Aplica as migrações pendentes pela CLI, pelo pooler em modo de sessão (que aceita IPv4, como os executores do GitHub), com a credencial do ambiente. Uma execução por ambiente ao mesmo tempo | Para o fluxo; nada é publicado; a publicação anterior continua no ar |
| 6 | `deliver.yml` — publicar | Depois da etapa 5 com sucesso | `vercel deploy --prod` (para `main`) ou a publicação do ambiente de homologação (para `develop`), com o token da Vercel do ambiente | Para o fluxo; a publicação anterior continua no ar |
| 7 | `deliver.yml` — conferir | Depois da etapa 6 com sucesso | Chama `/api/saude` na URL publicada. Em homologação também roda o teste ponta a ponta da demonstração com a conta de teste fixa e o Lighthouse em modo celular com 4G simulado. Grava o resultado como uma verificação no commit, com o nome `entrega-homologacao` ou `entrega-producao` | Envia email de falha; você decide entre corrigir e voltar atrás |

**Na proteção das branches:**
- **`develop`:** exige `ci` (etapas 3 e 4) e proíbe push direto.
- **`main`:** exige `ci` e `entrega-homologacao` e proíbe push direto. O pull request de `develop` para `main` aponta para o mesmo commit que passou pela homologação. Então `main` só recebe um commit que foi migrado, publicado e conferido em homologação, inclusive com o Lighthouse dentro de NFR1.1: o maior conteúdo visível em até 3,0 s, na mediana de 3 execuções.
- **Aprovação para produção:** o merge de `develop` em `main` continua sendo a sua aprovação deliberada (`team.md`).

## Teste ponta a ponta em homologação

**Por que não há email no teste:** em homologação o email sai pelo provedor real, e não há capturador de emails. Por isso, o teste ponta a ponta de homologação não cria conta nem confirma email.

**Conta de teste:**
- Usa uma conta de teste fixa, criada uma única vez por você, já confirmada.
- A criação está no passo a passo `docs/operacao/ambientes.md`, pelo painel do Supabase.
- A senha dela fica como segredo do ambiente `homologacao` no GitHub.

**O que o teste faz:**
1. Entra com a conta de teste.
2. Registra um gasto de R$ 50,00 em Alimentação com uma descrição que traz o identificador da execução.
3. Confere que o gasto aparece no topo da lista.

**O que fica de fora do email real:**
- **Testes locais:** o cadastro e a confirmação por email são cobertos pelo ponta a ponta local da etapa 3, com o capturador.
- **Teste uma vez no B1:** a confirmação com o provedor real é feita por você na demonstração da fatia fina.

**Dados de teste:**
- O teste acumula um lançamento por publicação na conta de teste. É pouco, e fica só em homologação, sem dados reais.
- A limpeza é recriar a conta de teste pelo passo a passo, quando quiser.
- Não há envio de email, então o teste não gasta a cota diária do provedor.

## Migrações compatíveis

**Migração com publicação anterior:** como a migração roda antes da publicação, a publicação anterior fica alguns minutos no ar com o esquema novo. Também é a publicação anterior que volta no caso de uma volta atrás.

**Regra:** toda migração precisa funcionar também com o código da publicação anterior.

| Mudança | Como fazer |
|---|---|
| Tabela ou coluna nova | Uma migração; a coluna nova é opcional ou tem valor padrão |
| Coluna removida ou renomeada | Duas entregas: a primeira deixa de usar a coluna, a segunda a remove |
| Política de RLS ou função nova | Uma migração; a política antiga só sai numa entrega seguinte |
| Restrição nova sobre dados existentes | Primeiro corrigir os dados, depois criar a restrição |

**Revisão no pull request:** cada migração responde a duas perguntas.
- Ela funciona com o código da publicação anterior?
- Cada tabela nova tem RLS?

**Teste do catálogo:** falha se uma tabela nova vier sem RLS (`security-design.md`, seção 3).

## Backup antes de migrar em produção

O backup semanal não cobre a migração do dia. Por isso, o modelo do pull request de `develop` para `main` tem uma caixa obrigatória:

> [ ] Este pull request não traz migração, ou rodei `scripts/backup.sh` contra a produção hoje.

**Quem roda o backup:** você, na sua máquina. O backup nunca roda no CI, porque o arquivo iria para fora do Brasil, para os artefatos do GitHub.

## Volta atrás

| Problema | Como voltar |
|---|---|
| Publicação com defeito no código | Volta instantânea da Vercel para a publicação anterior, pelo painel; depois, um pull request de correção pelo fluxo normal |
| Migração com defeito | As migrações não são desfeitas; uma migração nova corrige o problema pelo fluxo normal. Como toda migração funciona com o código anterior, a volta instantânea da Vercel continua possível |
| Dados perdidos ou corrompidos em produção | Restauração do backup mais recente (`docs/operacao/backup.md`) |

**Passo a passo:** fica em `docs/operacao/volta-atras.md`.

## Segredos no CI/CD

| Segredo | Onde fica | Quem lê |
|---|---|---|
| Token do Supabase e credencial do dono do banco de homologação | Ambiente `homologacao` do GitHub | Só `deliver.yml` em `develop` |
| Os mesmos de produção | Ambiente `producao` do GitHub | Só `deliver.yml` em `main` |
| Token da Vercel e identificador do projeto | Ambientes `homologacao` e `producao` do GitHub | Só `deliver.yml` |
| Senha da conta de teste de homologação | Ambiente `homologacao` do GitHub | Só `deliver.yml` em `develop` |
| Variáveis da aplicação | Ambientes da Vercel | As funções do ambiente |
| Credenciais do Supabase local | Geradas pela CLI a cada execução | `ci.yml` |

**Pull requests sem segredos:** `ci.yml` não recebe nenhum segredo de homologação ou de produção.

**Credencial do dono do banco:** ela fica também nos segredos do GitHub. O motivo e os limites estão em `infrastructure-specification.md`.

## Arquivos que a U1 cria para isto

- **Fluxos do GitHub Actions:** `.github/workflows/ci.yml` (etapas 1–4) e `.github/workflows/deliver.yml` (etapas 5–7).
- **Modelo de pull request:** `.github/pull_request_template.md`, com a caixa do backup.
- **Configuração do Supabase:** `supabase/config.toml` e `supabase/templates/confirmation.html`.
- **Configuração da Vercel:** `vercel.json`, com a região, os cabeçalhos e a publicação automática desligada.
- **Passo a passo de operação:** `ambientes.md`, `segredos.md`, `volta-atras.md`, `backup.md` e `observabilidade.md`, em `docs/operacao/`.
