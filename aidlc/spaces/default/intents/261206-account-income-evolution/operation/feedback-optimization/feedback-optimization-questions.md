# Perguntas — Feedback & Optimization (intenção 261206)

**Entradas:**
- `operation/observability-setup/dashboards.md`, `alarms.md` e `slo-config.md`.
- `operation/deployment-execution/deployment-log.md`.
- `operation/performance-validation/test-results.md`.
- `operation/incident-response/incident-plan.md`.
- `operation/environment-provisioning/environment-inventory.md` e `docs/operacao/ambientes.md`, seção 8.
- As execuções do GitHub Actions desde 2026-12-06, lidas em 2026-12-11.
- `melhorias.txt`, na raiz do repositório.

**O que já se sabe e não volta a ser perguntado:**
- **Produção:** ainda não existe, então não há dado de produção para os SLOs. Eles serão medidos pela primeira vez 30 dias depois da promoção (PR #15).
- **Homologação:** 9 de 9 entregas verdes, sem nenhuma volta atrás. As conferências passaram em todas, e `/api/saude` respondeu `200` hoje.
- **Desempenho:** a sondagem não teve erro, com p95 de 81 ms. A menor folga é a do painel, de 594 ms.
- **Revisão das metas:** fica para quando a produção passar de 50 pessoas ativas (Resposta a Incidentes, Q1: A; Validação de Desempenho, Q1: A).

**O que a leitura mostrou:**
- **CI:** desde 2026-12-06, 11 das 24 execuções concluídas falharam (sem contar as 8 canceladas).
  - 4 falhas foram alarmes falsos do gitleaks: as chaves de idempotência fixas dos testes de handlers (`const KEY = "..."`), uma vez em cada fatia. Hoje o `.gitleaksignore` tem 29 linhas.
  - 1 falha foi do ambiente do CI: o Supabase local não subiu por limite de chamadas no registro e por uma porta ocupada.
  - As outras 6 foram falhas reais do `npm run verify`, corrigidas antes do merge.
- **Backup:** fica num disco só. Esta lacuna veio da etapa de Resposta a Incidentes.
- **Plano gratuito:** o Supabase pausa o projeto depois de uma semana sem uso, e o plano gratuito não guarda backups diários que se possam baixar (Resposta a Incidentes, "Modos de falha").
- **Ideia registrada:** `melhorias.txt` traz uma ideia sua: "adicionar a opção de colocar o valor da parcela ou o valor total da compra".

---

## Q1. [Operação] A segunda cópia do backup de produção

Hoje o backup semanal fica só no seu disco. Se ele se perder junto com o banco, o RPO de 7 dias deixa de valer.

A. **Um segundo disco externo, com a cópia criptografada (por exemplo, `age` ou `gpg`), atualizada junto com o backup semanal** (recomendado: não custa nada, os dados continuam no Brasil e só exige 1 passo a mais em `backup.md`)
B. Um serviço de armazenamento com região no Brasil, com a cópia criptografada antes do envio
C. Deixar como está até a produção passar de 50 pessoas ativas
X. Other (please specify)

[Answer]: A

## Q2. [Operação] Quando sair do plano gratuito

As cotas mensais do plano gratuito acabam antes da vazão (Validação de Desempenho). O Supabase gratuito também pausa o projeto parado.

A. **Ficar no gratuito e subir de plano quando um painel de uso passar de 70% em 2 semanas seguidas, ou quando o projeto de produção for pausado uma vez** (recomendado: segue o limite de 70% que já existe, NFR10.4, e o custo continua zero enquanto o produto é validado)
B. Assinar o Supabase Pro na criação da produção (cerca de US$ 25 por mês pelo preço público; confira antes). Ele traz backups diários e acaba com a pausa por inatividade
C. Ficar no gratuito até a produção passar de 50 pessoas ativas, sem gatilho de uso
X. Other (please specify)

[Answer]: A

## Q3. [Desenvolvimento] Os alarmes falsos do gitleaks nos testes

Cada fatia nova travou o CI uma vez com as chaves de idempotência fixas dos testes, e cada vez foi preciso acrescentar uma linha ao `.gitleaksignore`.

A. **Gerar a chave de idempotência dos testes por uma função auxiliar (`testIdempotencyKey()` em `src/testing/`), em vez de um texto fixo, e limpar do `.gitleaksignore` as linhas que ficarem sem uso** (recomendado: resolve na origem, sem relaxar a regra do gitleaks para o resto do código)
B. Uma regra de exceção no `.gitleaks.toml`, só para `const KEY` nos arquivos `*-handlers.test.ts`
C. Continuar acrescentando linhas ao `.gitleaksignore` quando acontecer
X. Other (please specify)

[Answer]: A

## Q4. [Produto] O que vai primeiro para o próximo ciclo

Estes são os candidatos para a próxima ideação:
- a ideia de `melhorias.txt`, de informar o valor da parcela ou o valor total da compra;
- as melhorias de operação (Q1 a Q3);
- o que quem testa em homologação disser depois da demonstração da fatia 4.

A. **Primeiro a promoção para a produção (PR #15) e as melhorias de operação; depois, uma intenção para a ideia da parcela ou do total da compra** (recomendado: as quatro fatias já estão prontas em homologação, e a ideia muda o registro de compras parceladas, que é o caminho mais usado)
B. Primeiro a ideia da parcela ou do total da compra, antes da promoção, para ela já entrar na produção
C. Primeiro juntar o retorno de quem testa em homologação, e só então escolher
X. Other (please specify)

[Answer]: A
