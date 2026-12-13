# Perguntas — Environment Provisioning (intenção 261206)

**Entradas:**
- `construction/<unidade>/infrastructure-design/infrastructure-specification.md` de U1 a U7.
- `operation/deployment-pipeline/cd-config.md` e `deployment-strategy.md`.
- `docs/operacao/ambientes.md` (seções 2 a 8) e o conhecimento do time em `operacao-e-entrega.md`.
- O GitHub e a homologação, conferidos em 2026-12-11.

**O que esta intenção pede da infraestrutura:**
- **Nenhum serviço novo.** As sete unidades usam a mesma Vercel, o mesmo Supabase em `sa-east-1` e o mesmo Brevo (`infrastructure-specification.md` de cada unidade).
- **Tudo o que mudou chega pelas migrações e pelo código, que o `deliver.yml` aplica sozinho:** tabelas novas com RLS, funções restritas, `pg_cron` da U7 e a semente de referência.
- **Nenhuma variável de ambiente nova nesta intenção.**

**O que a conferência mostrou:**
- **Homologação:**
  - está no ar, com `/api/saude` respondendo `{"status":"ok"}`;
  - `entrega-homologacao` está verde no último commit de `develop` (fatia 3, PR #13);
  - o ambiente `homologacao` do GitHub tem 4 variáveis e 7 segredos, como pede `ambientes.md`.
- **Produção não existe:**
  - o ambiente `producao` do GitHub tem 0 variáveis e 0 segredos;
  - ainda faltam o projeto Supabase de produção, o Auth, o cliente Google de produção, as variáveis de Production na Vercel e o domínio (`ambientes.md`, seção 8).
- **Criar a produção exige as suas contas.** São elas: Supabase (o segundo projeto gratuito), Google Cloud (publicar a tela de consentimento), Vercel, Cloudflare e o gerenciador de senhas. Eu não tenho acesso a nenhuma delas.

---

## Q1. [Operação] Quando e como criar a produção

A. Eu escrevo agora o roteiro de criação da produção, passo a passo, com base em `ambientes.md` (seções 2, 3, 4 e 7): o que você faz em cada conta, em que ordem, os valores que eu já sei e como conferir cada passo. Esta etapa registra a homologação validada e a produção "pendente, com roteiro". Você cria a produção depois do merge do PR #14 e da revisão da política 2026-12-v2, antes do pull request de `develop` em `main` (recomendado: a produção só é usada nessa promoção, e criá-la antes não adianta nada)
B. Você conecta aqui o conector do Supabase e eu crio o projeto de produção em `sa-east-1` por ele; o resto (Google, Vercel, Cloudflare) fica com você, pelo mesmo roteiro
C. Esta etapa valida só a homologação, e a criação da produção vira uma intenção futura, própria
X. Other (please specify)

[Answer]: A
