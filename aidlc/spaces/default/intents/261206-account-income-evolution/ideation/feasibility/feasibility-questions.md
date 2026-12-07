# Viabilidade e Restrições — Perguntas

Entradas: `ideation/intent-capture/intent-statement.md`, `ideation/market-research/competitive-analysis.md`, `ideation/market-research/market-trends.md`, `ideation/market-research/build-vs-buy.md`.

## O que já se sabe (não é perguntado de novo)

- Sistema existente: Next.js e React em TypeScript estrito, banco e autenticação no Supabase, publicação na Vercel, emails pelo Brevo, login com Google (`team.md`, `docs/operacao/ambientes.md`).
- Planos gratuitos até validar o produto; dois projetos Supabase (homologação e produção) (`team.md` → Deployment).
- Dados dos usuários no Brasil, região de São Paulo; Row Level Security em toda tabela; valores em centavos inteiros; sem ponto flutuante para dinheiro; sem segredos no repositório (`project.md`).
- Testes depois de cada camada, cobertura mínima de 80% no CI (`team.md` → Testing Posture).
- A renda hoje tem consentimento e visibilidade por organizador como base legal do seu uso (primeira entrega, FR8.3).
- Nenhum serviço pago de terceiros nesta frente; VR/VA, investimentos, rendimentos e patrimônio informados à mão (build-vs-buy).
- A produção ainda não existe; só há homologação.

## Q1. [Produto] O que acontece com os dados já lançados em homologação?

Hoje existem, em homologação, rendas do mês informadas por organizador e receitas lançadas dentro dos organizadores. Com a renda passando para o perfil, esses dados não têm mais lugar no novo modelo.

A. Descartar: são dados de teste, e cada pessoa configura o perfil do zero
B. Migrar: as rendas e receitas existentes viram rendimentos no perfil de cada pessoa
C. Migrar só o que for simples e descartar o resto
D. Ainda não definido
X. Other (please specify)

[Answer]: A

## Q2. [Jurídico] Os textos legais precisam mudar?

Patrimônio, investimentos e saldo acumulado são dados financeiros mais sensíveis que os da primeira entrega, e a renda deixa de ser só de um organizador. Publicar uma versão nova dos termos ou da política faz toda conta aceitar de novo.

A. Sim: atualizar a política de privacidade (e os termos, se preciso) nesta frente, antes da produção
B. Não: os textos atuais já cobrem esses dados
C. Decidir depois de revisar os textos atuais
D. Ainda não definido
X. Other (please specify)

[Answer]: A

## Q3. [Operação] O orçamento continua em zero?

A. Sim: tudo continua nos planos gratuitos (Supabase, Vercel, Brevo)
B. Aceito um custo pequeno se algum limite gratuito for atingido
C. Ainda não definido
X. Other (please specify)

[Answer]: A

## Q4. [Produto] Existe prazo para chegar à produção?

A. Não há prazo fixo
B. Há uma data desejada (diga qual)
C. Ainda não definido
X. Other (please specify)

[Answer]: A

## Q5. [Produto] Como as entregas chegam até a produção?

A produção só sai com o VR/VA, que é a última entrega da ordem.

A. Cada entrega vai para homologação assim que fica pronta; a produção recebe tudo junto no fim
B. Nada vai para homologação até a frente inteira ficar pronta
C. Ainda não definido
X. Other (please specify)

[Answer]: A

## Consolidated Summary Confirmation

Does this all look correct before I generate the artifact?

- Os dados de renda e receitas já lançados em homologação são descartados; cada pessoa configura o perfil do zero (Q1).
- A política de privacidade (e os termos, se preciso) é atualizada nesta frente, antes da produção; toda conta aceita de novo (Q2).
- O orçamento continua zero: tudo nos planos gratuitos de Supabase, Vercel e Brevo (Q3).
- Não há prazo fixo para a produção (Q4).
- Cada entrega vai para homologação assim que fica pronta; a produção recebe tudo junto no fim, depois do VR/VA (Q5).

- Looks correct
- Request changes

[Answer]: Looks correct
