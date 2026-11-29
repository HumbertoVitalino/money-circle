# Perguntas — Infrastructure Design da U1 (fatia fina)

**Entradas:**
- O NFR Design da U1 em `construction/u1-walking-skeleton/nfr-design/`, com a segurança, o desempenho, a escala, a confiabilidade, a observabilidade e os componentes lógicos.
- Os componentes em `inception/domain-design/components.md`.
- O desenho funcional em `construction/u1-walking-skeleton/functional-design/functional-spec.md`.
- Os contratos em `inception/contract-design/contract-summary.md`.

A infraestrutura já está escolhida: Vercel com funções em `gru1`, dois projetos Supabase em `sa-east-1` e o GitHub com `develop` e `main` protegidas. Estas perguntas cobrem como as mudanças chegam a cada ambiente.

---

## Q1. [Operação] Onde roda o CI

O CI precisa rodar o `npm run verify` em todo pull request para `develop` e `main` e bloquear o merge quando falhar (`team.md`). Os testes de integração precisam do Supabase local, que roda no Docker.

A. GitHub Actions, com o Supabase local subindo no próprio job (os executores do GitHub já têm Docker); o resultado é uma verificação obrigatória na proteção de `develop` e `main` (recomendado: o plano gratuito do GitHub cobre o uso de um projeto solo)
B. Só as verificações de build da Vercel, sem os testes de integração e de ponta a ponta no CI
X. Other (please specify)

[Answer]: A

## Q2. [Operação] Como as migrações do banco chegam a homologação e produção

A Vercel publica sozinha a cada merge em `develop` (homologação) e em `main` (produção). As migrações SQL também precisam ser aplicadas no banco de cada ambiente, na ordem certa.

A. Um job do GitHub Actions aplica as migrações no banco do ambiente logo depois do merge, com o token do Supabase guardado como segredo do ambiente no GitHub; as migrações são sempre compatíveis com a versão anterior do código, então tanto faz qual termina primeiro, a migração ou a publicação (recomendado: nada manual e sem janela quebrada)
B. Você aplica as migrações pela CLI antes de cada merge
X. Other (please specify)

[Answer]: A

## Q3. [Operação] Como a configuração da infraestrutura é registrada

O projeto da Vercel (região, variáveis), os projetos Supabase (autenticação, limites, modelo do email, servidor de email) e a proteção das branches precisam ser criados e mantidos iguais entre os ambientes.

A. Arquivos de configuração versionados no repositório (a configuração do Supabase, a da Vercel com a região e os cabeçalhos, e o fluxo do CI), mais um passo a passo em `docs/operacao/` para o que só se faz no painel (criar os projetos, as variáveis e os segredos) (recomendado: proporcional a um projeto solo em planos gratuitos)
B. Toda a infraestrutura descrita em Terraform, com os provedores da Vercel, do Supabase e do GitHub
X. Other (please specify)

[Answer]: A

## Consolidated Summary Confirmation

Does this all look correct before I generate the artifact?

- **CI (Q1):** um fluxo do GitHub Actions roda o `npm run verify` em todo pull request para `develop` e `main`, com o Supabase local subindo no próprio job.
  - Ele é uma verificação obrigatória na proteção das duas branches.
  - Uma varredura de segredos roda no mesmo fluxo.
- **Migrações (Q2):** depois de cada merge, um job do GitHub Actions aplica as migrações no banco do ambiente: `develop` vai para homologação e `main` para produção.
  - O token do Supabase fica guardado como segredo do ambiente no GitHub.
  - Toda migração é compatível com a versão anterior do código, então a ordem entre migração e publicação não quebra nada.
  - Uma migração que remove ou renomeia algo é feita em duas entregas.
- **Configuração (Q3):**
  - **No repositório:** ficam a configuração do Supabase (autenticação, limites, modelo do email, servidor de email), a da Vercel (região `gru1` e cabeçalhos de segurança) e o fluxo do CI.
  - **Passo a passo:** o que só se faz no painel fica em `docs/operacao/`. São os projetos, as variáveis, os segredos e a proteção das branches.
- **O que segue direto do que já foi decidido:**
  - **Volta atrás:** a publicação usa a volta instantânea da Vercel para a publicação anterior.
  - **Migrações sem desfazer:** as migrações não são desfeitas. Uma migração com defeito é corrigida por outra.
  - **Conferência após publicar:** depois de cada publicação em homologação, o CI chama `/api/saude` e roda o teste ponta a ponta da demonstração.

- Looks correct
- Request changes

[Answer]: Looks correct
