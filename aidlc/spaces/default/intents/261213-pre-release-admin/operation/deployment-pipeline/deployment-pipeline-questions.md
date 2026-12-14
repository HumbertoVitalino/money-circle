# Perguntas: fluxo de publicação dos ajustes antes da primeira subida e do painel administrativo

O fluxo de publicação já existe e está decidido pelas regras do time:

- só o `.github/workflows/deliver.yml` publica, em três partes: migrar (`supabase db push`), publicar e conferir;
- merge em `develop` publica em homologação, e merge de `develop` em `main` publica em produção;
- voltar atrás é feito pela Vercel (Instant Rollback);
- não há flags de funcionalidade.

Esta entrega traz uma migração nova, que só acrescenta (`20261213120000_admin_insights.sql`), e nenhuma variável de ambiente nova. O `deliver.yml` já aplica a migração nos dois ambientes sem mudança.

As perguntas abaixo cobrem só o que esta entrega muda.

## Pergunta 1: como conferir o `/admin` em homologação

A conferência automática do `deliver.yml` usa a conta de teste fixa, que não é administradora. Hoje nada confere o painel no ambiente publicado.

A. Sem passo novo no `deliver.yml`. O 404 para conta comum e o painel para o administrador ficam conferidos pela ponta a ponta local e pelo CI. Em homologação, você confere à mão com a sua conta, pela lista de `docs/operacao/liberacao.md`.
B. Cadastrar a conta de teste fixa como administradora em homologação e acrescentar ao `deliver.yml` uma conferência de que `/admin` abre com as quatro seções.
C. Acrescentar ao `deliver.yml` só a conferência de que `/admin` responde 404 para a conta de teste fixa, sem cadastrar ninguém.
X. Other (please specify)

[Answer]: C

## Pergunta 2: como cadastrar o administrador em cada ambiente

A. À mão, uma vez por ambiente, com o SQL de `docs/operacao/admin.md`, rodado como dono do banco: em homologação depois deste merge, e em produção depois da promoção, quando a sua conta já tiver perfil lá. Nenhum segredo novo.
B. Pelo `deliver.yml`, com um segredo novo por ambiente (`ADMIN_EMAIL`), que cadastra o administrador a cada publicação.
X. Other (please specify)

[Answer]: A

## Pergunta 3: quando esta entrega vai para produção

Você disse que, depois desta entrega, quer subir até produção. Ainda falta criar a infraestrutura de produção: projeto Supabase, Auth, Google, variáveis da Vercel e segredos do GitHub, conforme `docs/operacao/producao.md`.

A. Pull request desta branch para `develop` e conferência em homologação. Depois, a promoção de `develop` para `main` no pull request #15, com a lista de `docs/operacao/liberacao.md`, inclusive o backup do dia, que é obrigatório porque há migração. Antes do merge, a infraestrutura de produção precisa estar pronta.
B. Pull request para `develop` e, logo depois de a homologação ficar verde, a promoção para `main` nesta mesma entrega, sem esperar a conferência à mão.
X. Other (please specify)

[Answer]: A
