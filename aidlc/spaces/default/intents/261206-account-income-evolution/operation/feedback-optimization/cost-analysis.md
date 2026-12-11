# Análise de Custos — Intenção 261206

**Entradas:**
- `feedback-optimization-questions.md` (Q2: A).
- `operation/observability-setup/dashboards.md` (os painéis de uso), `alarms.md` e `slo-config.md`.
- `operation/deployment-execution/deployment-log.md`.
- `operation/performance-validation/test-results.md` (a sondagem e a capacidade).
- `operation/incident-response/incident-plan.md` (a cota estourada e a pausa por inatividade).
- `operation/environment-provisioning/environment-inventory.md`.
- O GitHub, lido em 2026-12-11: o repositório é público, e as execuções são de 2026-12-01 em diante.

O produto não usa AWS, então não há Cost Explorer nem Trusted Advisor. Os custos são os dos planos gratuitos dos serviços.

## Custo atual

| Serviço | Plano | Custo mensal | Observação |
|---|---|---|---|
| Vercel (projeto `orcabeto`) | Hobby (gratuito) | R$ 0 | Funções em `gru1`, com a cota mensal de funções e banda |
| Supabase (homologação; produção a criar) | Gratuito, 2 projetos ativos | R$ 0 | Limite de 500 MB de banco por projeto; pausa depois de uma semana sem uso |
| Brevo (SMTP) | Gratuito | R$ 0 | Cota diária de emails; convites limitados a 100 por dia |
| GitHub Actions | Gratuito para repositório público | R$ 0 | Desde 2026-12-01: 45 execuções do `ci` (cerca de 960 min) e 14 do `deliver` (cerca de 100 min), contados do início ao fim de cada uma |
| Cloudflare (DNS, Email Routing) | Gratuito | R$ 0 | — |
| Domínio `orcabeto.com.br` | registro.br | Anuidade do domínio | O único custo pago |

**Esta intenção não trouxe custo novo** (NFR1.30 e NFR1.45): nenhum serviço novo, nenhuma variável nova (`environment-inventory.md`).

## O que vai acabar primeiro

A vazão tem folga de mais de 15 vezes o pico esperado (`test-results.md`). O limite real são as **cotas mensais**:

| Cota | Risco | Como se vê | Sinal no consumo desta intenção |
|---|---|---|---|
| Funções e banda da Vercel | Médio: compartilhadas entre homologação e produção, no mesmo projeto | Vercel → Usage (`dashboards.md`), uma vez por semana | A sondagem fez 10.111 chamadas, contra as cerca de 600 previstas. **Confira o uso deste mês** |
| Emails do Brevo | Médio, quando houver convites em massa | Convites com `email_failed` (`incident-plan.md`) | Nenhum sinal |
| Tamanho do banco (500 MB) | Baixo no começo | Supabase → Reports (`dashboards.md`) | Sem dado de produção |
| Pausa por inatividade do Supabase | Baixo com uso diário; alto numa semana parada | `/api/saude` com 503 e o `deliver.yml` com "Projeto pausado" | A homologação não pausou nesta intenção |

## Quando subir de plano (Q2: A)

Ficamos no plano gratuito e subimos quando acontecer o **primeiro** destes gatilhos:

1. Um painel de uso (Vercel ou Supabase) **acima de 70% por 2 semanas seguidas** (o limite de NFR10.4).
2. O projeto de **produção pausado uma vez** por inatividade.

O que fazer em cada caso:

| Gatilho | Mudança | Custo aproximado (preço público; confira na hora) |
|---|---|---|
| Uso do Supabase ou pausa da produção | Supabase Pro só no projeto de produção. Traz backups diários e acaba com a pausa | Cerca de US$ 25 por mês |
| Uso da Vercel | Vercel Pro | Cerca de US$ 20 por mês, por pessoa |
| Cota do Brevo | Plano pago do Brevo, ou um teto de convites por dia | Conforme o volume |

O gatilho vira tarefa: quando um deles acontecer, abra uma issue com a mudança e o custo, e decida antes da virada do mês.

## Oportunidades de economia

| Oportunidade | Ganho | Prioridade |
|---|---|---|
| **Sondagens de carga sempre com o número de chamadas previsto.** A próxima sondagem leva um teto de chamadas, não só de tempo | Protege a cota da homologação, que é compartilhada com a produção no mesmo projeto da Vercel | Alta, antes da próxima sondagem |
| **Menos execuções vermelhas no CI** (`feedback-loop.md`, itens O3 e O4) | Menos minutos e menos espera: 5 das 11 execuções vermelhas não vinham do código | Média; o CI não custa dinheiro porque o repositório é público |
| **A homologação parada não pausa a produção.** Os dois projetos do Supabase são independentes, e só o uso da produção conta para a pausa dela | Nenhuma ação: só deixa claro o que observar | — |
