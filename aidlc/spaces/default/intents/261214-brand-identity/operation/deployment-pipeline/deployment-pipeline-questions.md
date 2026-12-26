# Perguntas: publicação da identidade visual Aconchego

O fluxo de publicação já existe e está decidido pelas regras do time:

- só o `.github/workflows/deliver.yml` publica, em três partes: migrar, publicar e conferir;
- merge em `develop` publica em homologação, e merge de `develop` em `main` publica em produção;
- voltar atrás é feito pela Vercel (Instant Rollback);
- não há flags de funcionalidade.

Esta intenção não traz migração, variável de ambiente nem mudança no `deliver.yml`. Três das quatro fatias já foram publicadas em homologação pelo fluxo de sempre (PRs #19, #20 e #21, com a `entrega-homologacao` verde). Falta a U4, no PR #22.

**Respondidas por Claude na noite de 2026-12-16**, sem perguntar, como você pediu ("não me faça nenhuma pergunta, siga com bypass em tudo [...] referente ao intent de identidade visual"). Em cada uma foi escolhida a opção recomendada, que é a que não muda o fluxo nem decide nada que seja seu. Troque qualquer resposta se quiser outra coisa.

## Pergunta 1: o que conferir em homologação

O `conferir` do `deliver.yml` já roda o Lighthouse de `/` como visitante, com nota mínima de 0,9 em desempenho (`lighthouserc.landing.json`, NFR3), e o teste ponta a ponta com a conta fixa, que passa pelas telas redesenhadas.

A. Sem passo novo. O Lighthouse de `/` e a ponta a ponta com a conta fixa já cobrem a apresentação e as telas. As páginas de "não encontrado" e de erro, o botão de tema e o movimento reduzido ficam conferidos pela ponta a ponta do CI.
B. Acrescentar à ponta a ponta de homologação uma visita a um endereço que não existe, conferindo a página de "não encontrado" com a gatinha.
X. Other (please specify)

[Answer]: A

## Pergunta 2: como os modelos de email do Auth chegam a cada ambiente

Os modelos `confirmation.html` e `recovery.html` mudaram (U5). O `deliver.yml` não os aplica, porque isso pede o seu token da Supabase.

A. À mão, por você, com `scripts/apply-auth-config.mjs`, depois que a publicação com a rota `/email/logo.png` estiver no ar no ambiente, como está em `u5-emails-kit-guide/code-generation/code-summary.md`. Depois, conferir os dois emails no Gmail.
B. Pelo `deliver.yml`, com um segredo novo por ambiente (`SUPABASE_ACCESS_TOKEN`) que aplica os modelos a cada publicação.
X. Other (please specify)

[Answer]: A

## Pergunta 3: quando a identidade vai para produção

As regras do time dizem que a produção espera esta frente, e que nada sobe antes da aprovação em homologação. A medida de sucesso da intenção é que pelo menos 5 pessoas que testaram vejam a nova versão em homologação.

A. Depois do merge do PR #22 em `develop` e da `entrega-homologacao` verde, você confere em homologação, aplica os modelos do Auth (Pergunta 2) e faz a rodada com quem testou. Só então abre a promoção de `develop` para `main`, com a lista de `docs/operacao/liberacao.md`. A decisão e o merge são seus.
B. Promover para `main` logo depois de a homologação ficar verde, e fazer a rodada com quem testou já em produção.
X. Other (please specify)

[Answer]: A

## Pergunta 4: o limite de 45 minutos do CI

O job `ci` levou de 37 a 46 minutos nas últimas execuções, perto do limite de 45 minutos (`timeout-minutes: 45` em `.github/workflows/ci.yml`). Na primeira tentativa do PR #22, o limite cortou o último passo, sem nenhuma falha de teste. A promoção de `develop` para `main` roda o mesmo CI.

A. Não mudar nada agora. Se o limite cortar de novo, rodar o job outra vez. Subir o limite ou dividir o job fica para você decidir.
B. Subir o limite para 60 minutos nesta intenção.
X. Other (please specify)

[Answer]: A
