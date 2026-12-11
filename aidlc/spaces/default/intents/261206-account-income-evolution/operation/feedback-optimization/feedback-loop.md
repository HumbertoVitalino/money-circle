# Ciclo de Feedback — Intenção 261206

**Entradas:**
- `feedback-optimization-questions.md` (Q1 a Q4: A).
- `slo-report.md`, `cost-analysis.md` e `drift-report.md` desta etapa.
- `operation/observability-setup/dashboards.md`, `alarms.md` e `slo-config.md`.
- `operation/deployment-execution/deployment-log.md`.
- `operation/performance-validation/test-results.md`.
- `operation/incident-response/incident-plan.md`.
- `melhorias.txt`, na raiz do repositório.

Este documento é a entrada da próxima ideação. Ele junta o que a operação desta intenção ensinou e o que fica decidido.

## Decisões desta etapa

| ID | Decisão | Origem |
|---|---|---|
| D-FB1 | A segunda cópia do backup de produção vai para um **segundo disco externo**, criptografada (`age` ou `gpg`) e atualizada junto com o backup semanal | Q1: A |
| D-FB2 | Ficamos no **plano gratuito** e subimos de plano no primeiro gatilho: um painel de uso acima de 70% por 2 semanas seguidas, ou a produção pausada uma vez | Q2: A |
| D-FB3 | A chave de idempotência dos testes passa a vir de uma **função auxiliar**, `testIdempotencyKey()` em `src/testing/`, e as linhas sem uso saem do `.gitleaksignore` | Q3: A |
| D-FB4 | A ordem é: primeiro a **promoção para a produção** (PR #15) e as melhorias de operação; depois, a **intenção da parcela ou do total da compra** | Q4: A |

## O que a operação ensinou

1. **O caminho de publicação é confiável.**
   - 9 de 9 entregas verdes em homologação, sem nenhuma volta atrás, com 11 min por entrega (`deployment-log.md`).
   - As fatias entraram por pull request, como combinado em `team.md`.
2. **O CI é a parte mais cara do ciclo.**
   - 11 de 24 execuções concluídas ficaram vermelhas, e 5 delas não vinham do código do produto: 4 do gitleaks e 1 do ambiente (`slo-report.md`).
3. **Alguns testes precisam ser mexidos a cada migração nova.**
   - Das 6 vermelhas reais, uma foi o teste de catálogo de RLS, que conta as tabelas (o CI esperava 27 e havia 29).
   - Duas foram testes de plano de consulta, que esperam um índice pelo nome.
   - São proteções úteis, mas quebram de propósito quando o schema muda. *Hipótese:* gerar a lista esperada a partir das migrações reduziria esse trabalho, sem perder a proteção.
4. **Pode haver instabilidade nos testes de teclado de ponta a ponta.**
   - `e2e/u2/a11y-keyboard.spec.ts` falhou na branch da fatia 4, que não mexia em U2, e passou na execução seguinte.
   - *Hipótese:* o teste depende do tempo do foco. Precisa ser confirmado antes de mudar.
5. **O desempenho não preocupa, mas a folga do painel sim.**
   - O caminho até o banco aguentou 168 chamadas por segundo sem erro.
   - O painel tem 594 ms de folga em homologação (`test-results.md`), e cada bloco novo no painel come parte dela.
6. **Os fluxos agendados só rodam a partir de `main`.**
   - O alerta semanal do Auth nunca rodou, e o alerta diário de indicadores ainda não existe em `develop` (`drift-report.md`).
   - A vigilância de produção só começa de fato no merge do PR #15.
7. **Ainda não há comportamento de usuário para analisar.**
   - Só há a conta de teste e quem testa em homologação.
   - O único pedido registrado é o de `melhorias.txt`: "adicionar a opção de colocar o valor da parcela ou o valor total da compra".

## Lista para o próximo ciclo, em ordem (D-FB4)

### 1. Liberação para produção

Fica fora do AI-DLC; é o roteiro que já existe.

| ID | Item | Onde |
|---|---|---|
| L1 | Merge do PR #16, com os registros da Operação, em `develop` | GitHub |
| L2 | Demonstração da fatia 4 em homologação e revisão da política 2026-12-v2, que traz o Brevo como operador na União Europeia | `deployment-log.md`, "Produção" |
| L3 | Criar a produção | `docs/operacao/producao.md` |
| L4 | Tela de consentimento do Google publicada | `producao.md`, etapa 2 |
| L5 | DMARC de `p=none` para `p=quarantine`, depois de conferir um email real | `drift-report.md` |
| L6 | Merge do PR #15, depois rodar à mão o `indicators.yml` e o `auth-config.yml` em `main` | `liberacao.md` |
| L7 | Apontar o domínio e criar o monitor externo, para o SLO de disponibilidade ter dado | `alarms.md`, `liberacao.md` |

### 2. Melhorias de operação

Uma intenção pequena, ou branches `fix/` e `docs/` avulsas.

| ID | Item | Decisão | Tamanho |
|---|---|---|---|
| O1 | Segunda cópia criptografada do backup num segundo disco, com o passo novo em `docs/operacao/backup.md` | D-FB1 | Pequeno |
| O2 | Atualizar a seção 8 de `docs/operacao/ambientes.md`: data, 22 migrações e fatia 4 publicada | `drift-report.md` | Pequeno |
| O3 | `testIdempotencyKey()` em `src/testing/`, usada nos `*-handlers.test.ts`, e limpar o `.gitleaksignore` | D-FB3 | Pequeno |
| O4 | Deixar a subida do Supabase local no CI mais robusta diante do limite de chamadas do registro (uma nova tentativa, ou as imagens guardadas em cache) | Esta etapa | Pequeno |
| O5 | Rodar o `auth-config.yml` à mão em `develop` uma vez | `drift-report.md` | Mínimo |
| O6 | Atualizar o Supabase CLI (de v3.4.0 para v3.6.0) e as ações do GitHub para as versões feitas para Node 24 | `drift-report.md` | Pequeno |
| O7 | Pôr um teto de chamadas nas próximas sondagens de carga | `cost-analysis.md` | Mínimo |
| O8 | Investigar a possível instabilidade de `e2e/u2/a11y-keyboard.spec.ts` (hipótese 4) | Esta etapa | A medir |

### 3. Próxima funcionalidade

| ID | Item | Origem |
|---|---|---|
| F1 | Ao registrar uma compra parcelada, poder informar **o valor da parcela ou o valor total**, e o app calcula o outro | `melhorias.txt` |

**O que a ideação de F1 precisa levar:**
- a regra de parcelas existe em TypeScript e em SQL, com testes de equivalência (`team.md`, Testing Posture);
- os valores ficam em centavos inteiros, e o arredondamento da divisão precisa de uma regra explícita (`project.md`);
- o registro rápido não pode ganhar passos novos (NFR1.5);
- o retorno de quem testar a fatia 4 em homologação entra nessa mesma ideação.

## Gatilhos que reabrem decisões

| Gatilho | O que fazer | Origem |
|---|---|---|
| A produção passa de 50 pessoas ativas | Rever os SLOs, o RPO de 7 dias e o RTO de 4 horas; medir de novo com carga e sessão no painel e na fatura | `incident-plan.md`; Validação de Desempenho, Q2 |
| Um painel de uso acima de 70% por 2 semanas, ou a produção pausada | Subir de plano conforme `cost-analysis.md` | D-FB2 |
| Os erros de 30 dias acima de 1% | A próxima entrega é de correção | `slo-config.md` |
| 30 dias depois da promoção | Primeiro relatório de SLO com dados de produção | `slo-report.md` |
| Um bloco novo no painel | Confirmar que ele entra no seu `Suspense` e que o LCP em homologação continua abaixo de 3 s | `test-results.md` |
