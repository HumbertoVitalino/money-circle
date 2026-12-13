# Perguntas: fluxo de publicação da página de apresentação

O fluxo de publicação já existe e está decidido pelas regras do time:

- só o `.github/workflows/deliver.yml` publica, em três partes: migrar, publicar e conferir;
- merge em `develop` publica em homologação, e merge de `develop` em `main` publica em produção;
- voltar atrás é feito pela Vercel (Instant Rollback);
- não há flags de funcionalidade.

Esta entrega não traz migração nem variável de ambiente nova. As perguntas abaixo cobrem só o que ela muda.

## Pergunta 1: como medir o Lighthouse da página (NFR3)

Hoje o passo de Lighthouse mede só `/painel` e a fatura, com a sessão da conta de teste, e só desempenho com LCP. A página `/` precisa ser medida sem sessão, nas quatro categorias, com nota mínima de 90.

Em homologação, porém, o `robots.txt` bloqueia tudo de propósito (FR4.4), e por isso o SEO reprova a auditoria `is-crawlable`.

A. Passo novo em homologação, para `/` sem sessão: desempenho, acessibilidade, boas práticas e SEO com nota mínima de 0,9, ignorando só a auditoria `is-crawlable`, que o bloqueio de propósito reprova. O SEO de verdade, com indexação liberada, fica conferido em produção pela checagem do `robots.txt`.
B. Passo novo em homologação só com desempenho, acessibilidade e boas práticas (mínimo 0,9), e um segundo passo de Lighthouse com SEO no fluxo de produção, depois de cada promoção para `main`.
C. Passo novo em homologação com as três categorias, sem medir SEO em nenhum ambiente.
X. Other (please specify)

[Answer]: A

## Pergunta 2: o aviso de cookies nas medições que já existem

As medições de `/painel` e da fatura chegam sem o cookie de consentimento, então a faixa de cookies aparece nelas e pode mexer um pouco no LCP e no CLS.

A. Mandar `cookie_consent` no cabeçalho `Cookie` dessas medições, junto com o cookie de sessão, para medir as telas como quem já aceitou.
B. Deixar como está: medir com a faixa aberta, como na primeira visita.
X. Other (please specify)

[Answer]: A

## Pergunta 3: quando a página vai para produção

A branch `feature/sales-landing-page` saiu da `docs/261206-operation`, então o pull request para `develop` leva também os registros de Operação da intenção 261206.

A. Pull request para `develop` e conferência em homologação. A promoção de `develop` para `main` é feita num pull request separado, quando você decidir, com a lista de `docs/operacao/liberacao.md`, que inclui revisar o texto da política v3.
B. Pull request para `develop` e, logo depois de a homologação ficar verde, o pull request de `develop` para `main` nesta mesma entrega.
X. Other (please specify)

[Answer]: A
