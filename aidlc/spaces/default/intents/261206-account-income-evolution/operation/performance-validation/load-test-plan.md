# Plano do Teste de Carga — Intenção 261206

**Entradas:**
- `performance-validation-questions.md` (Q1: A, Q2: A).
- `construction/<unidade>/nfr-requirements/performance-requirements.md` e `scalability-requirements.md` de U1 a U7.
- `construction/<unidade>/nfr-design/performance-design.md` e `scalability-design.md` de U1 a U7.
- `operation/observability-setup/dashboards.md`.
- `construction/build-and-test/test-results.md`.

## Uso esperado (Q1: A)

| Medida | Valor |
|---|---|
| Pessoas ativas no começo da produção | Até 50 |
| Pico | Até 5 pessoas usando ao mesmo tempo, à noite, ao lançar os gastos do dia |
| Chamadas por pessoa no pico | Uma tela ou uma ação a cada poucos segundos. Cada tela faz de 1 a 4 chamadas ao servidor, porque os blocos do painel carregam em paralelo |
| Carga de pico estimada | Bem abaixo de 10 chamadas por segundo |
| Quando rever | Quando a produção passar de 50 pessoas ativas. É a mesma marca de `incident-response/incident-plan.md` |

## O que já está validado por outros testes

| Camada | Como | Onde |
|---|---|---|
| Tempo no servidor de cada leitura e de cada ação | `tests/integration/u*/performance.test.ts`, com uma pessoa por vez, usando o volume de referência e os 1.000 organizadores de fundo | CI do PR #14 e integração local |
| Uso de índice | `tests/integration/u*/plans.test.ts`: nenhum `Seq Scan` nas tabelas grandes | CI do PR #14 |
| Tela no celular com 4G | Lighthouse do painel e da fatura, com a mediana de 3 medidas | CI e a conferência da entrega em homologação |

## O teste desta etapa: sondagem leve de várias chamadas ao mesmo tempo (Q2: A)

| Item | Valor |
|---|---|
| Alvo | `https://orcabeto-homologacao.vercel.app/api/saude` |
| Por que esse alvo | Ele passa pelo mesmo caminho de toda chamada ao banco: a função da Vercel em `gru1`, o `withServerCall` (`max: 1` conexão por função), o pooler do Supabase em modo de transação e uma função SQL (`private.health`) em `sa-east-1`. Não precisa de sessão nem da senha da conta de teste |
| Forma | 10 clientes ao mesmo tempo, cada um chamando de novo assim que a resposta chega, por 60 s. Antes, 1 chamada de aquecimento, fora da conta |
| Carga | 2 vezes o pico esperado de 5 pessoas. Como cada cliente chama sem pausa, a carga real é muito maior do que a de 10 pessoas usando o app |
| De onde | Desta máquina, no Brasil, com `fetch` do Node e sem cache (`no-store`) |
| Critério de aprovação | 0 erros; p95 ≤ 300 ms, a meta mais comum das ações (NFR1.3, NFR1.11, NFR1.20 e outras); toda resposta vinda de `gru1` |
| Critério de parada | Parar ao primeiro sinal de 503 em sequência, ou se a homologação parar de responder |
| Cota | O plano estimava cerca de 600 chamadas. Com respostas de cerca de 60 ms, foram 10.111 (ver `test-results.md`) |

## O que não é testado aqui, e por quê

| Fora | Motivo | Quando |
|---|---|---|
| Carga com sessão nas telas pesadas (painel, fatura) | Precisa da senha da conta de teste, que só existe no GitHub, e gasta a cota (Q2: A) | Quando a produção passar de 50 pessoas ativas |
| Escala automática | A Vercel abre funções sob demanda; não há nada a configurar nem a validar no plano Hobby | — |
| Teste em produção | A produção ainda não existe (`docs/operacao/producao.md`) | Depois da primeira publicação, o monitor e os indicadores diários acompanham |
