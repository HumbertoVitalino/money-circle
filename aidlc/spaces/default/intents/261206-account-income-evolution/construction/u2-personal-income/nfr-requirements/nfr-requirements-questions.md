# Perguntas — Requisitos não funcionais de U2 (ajuste do mês e entrada avulsa)

Respostas: Q1 A, Q2 A, Q3 A. Nenhuma ambiguidade sobrou.

## Já definido (não precisa responder)

- As metas de U1 continuam valendo:
  - a aba Divisão em até 400 ms no servidor em 95% das vezes;
  - ler e salvar a renda em até 300 ms;
  - o congelamento acrescenta até 1 s à saída.

  Agora elas valem também com ajustes.
- RLS ligada e forçada nas duas tabelas novas, com testes por pessoa, por membro e por não membro. A função nova `app.my_month_split_targets` é restrita e nunca devolve renda.
- Dinheiro em centavos inteiros (NFR3).
- Dados em `sa-east-1`, funções em `gru1` e nenhum segredo novo (NFR4, NFR5).
- WCAG 2.1 AA com o axe e tudo só com o teclado (NFR6).
- Os registros levam só o código e o resultado, com os códigos `income_source.adjust`, `income_source.clear_adjustment`, `income_one_off.add` e `income_one_off.remove` (NFR7).
- `npm run verify` com o piso de 80%, os dublês atualizados e o teste de equivalência da soma do mês (NFR8).
- U2 entra em `develop` no segundo PR da fatia 1, junto com U3 e U4.

## Q1. Volume de entradas avulsas

Não há limite de entradas avulsas por pessoa. Com que volume medimos a renda do mês e os totais por mês?

A. Até 50 avulsas por mês durante 10 anos (6.000 por pessoa), sem limite no produto. Nenhuma leitura sequencial, e a meta de 300 ms continua.
B. Um limite no produto de 100 avulsas por mês, recusando a 101ª
C. Sem meta própria; os testes de U1 bastam
X. Other (please specify)

[Answer]: A

## Q2. Backup da homologação antes da migração de U2

A migração de U2 só acrescenta: duas tabelas novas e corpos novos de funções. Nenhum dado é apagado. Fazemos backup da homologação antes do merge?

A. Não; a migração não apaga nada, e a regra do time pede backup só no PR de `develop` em `main`
B. Sim, por precaução, como em U1
X. Other (please specify)

[Answer]: A

## Q3. Código de registro do salvar de R4

O salvar de R4 grava várias linhas numa transação só (BR1.8). Que código ele registra?

A. Um registro `income_source.adjust` por salvar, com o resultado, mesmo quando o salvar também volta linhas ao padrão. `income_source.clear_adjustment` fica para o "Voltar ao padrão" sozinho.
B. Um código novo `income_month.save`, com um prefixo novo no registrador
X. Other (please specify)

[Answer]: A
