# Perguntas — Requisitos não funcionais de U1 (fatia fina)

## Já definido (não precisa responder)

- As metas da primeira entrega continuam valendo: a aba Divisão até 400 ms no servidor em 95% das vezes, e salvar até 300 ms (NFR1).
- RLS ligada e forçada nas tabelas de fontes e de valores, com testes por pessoa, por membro e por não membro (NFR2).
- Dinheiro em centavos inteiros e proporção em centésimos de ponto percentual (NFR3).
- Dados em `sa-east-1`, funções em `gru1` e nenhum segredo novo (NFR4, NFR5).
- WCAG 2.1 AA com o axe nos testes ponta a ponta (NFR6).
- Logs e eventos só com identificadores (NFR7).
- `npm run verify` com piso de 80% e testes de equivalência TypeScript/SQL (NFR8).
- PR próprio para a fatia fina e a migração única nos dois ambientes (NFR10).

## Q1. Meta do congelamento

Agora o congelamento olha todos os meses desde a criação do organizador, e não só os meses com renda lançada. Qual é a meta de tempo que ele pode acrescentar a uma saída?

A. Até 1 s a mais, com 10 membros, 36 meses desde a criação e 10.000 lançamentos, medido em teste de integração (a meta de hoje, com mais meses)
B. Até 2 s a mais, com 10 membros e 60 meses
C. Sem meta própria; basta caber nos 3 s da tela
X. Other (please specify)

[Answer]: A
## Q2. Códigos de registro das ações novas

As ações de renda mudam. Como ficam os códigos de registro e de métrica?

A. Códigos novos para as ações novas (`income_source.create`, `income_source.change`, `income_source.end`, `income_source.delete`, `split.consent`), e `income.save` sai
B. Manter `income.save` para tudo o que mexe em fonte, e só acrescentar `split.consent`
X. Other (please specify)

[Answer]: A
## Q3. Backup da homologação antes da migração

A migração de U1 apaga as rendas, as entradas e os consentimentos. A regra do time pede backup só no PR de `develop` em `main`. E na homologação?

A. Fazer um backup da homologação (`scripts/backup.sh`) antes do merge do PR da fatia fina, só por precaução
B. Não fazer; a homologação só tem dados de teste
X. Other (please specify)

[Answer]: A

## Consolidated Summary Confirmation

Com as respostas, os requisitos de U1 ficam assim:
- **Congelamento (Q1 A):** até 1 s a mais na saída, com 10 membros, 36 meses desde a criação do organizador e 10.000 lançamentos, medido em teste de integração.
- **Registros (Q2 A):** códigos novos `income_source.create`, `income_source.change`, `income_source.end`, `income_source.delete` e `split.consent`; `income.save` sai. Nenhum registro leva valor, nome ou identificador de pessoa.
- **Backup (Q3 A):** um backup da homologação com `scripts/backup.sh` antes do merge do PR da fatia fina.
- **O resto segue o que já está definido:** as metas da primeira entrega, RLS, centavos, São Paulo, acessibilidade, `npm run verify` e a migração única.

Does this all look correct before I generate the artifact?

- Looks correct
- Request changes

[Answer]: Looks correct
