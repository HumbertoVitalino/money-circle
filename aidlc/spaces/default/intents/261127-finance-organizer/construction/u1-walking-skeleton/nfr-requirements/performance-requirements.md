# Requisitos de Desempenho — U1 Fatia fina (`u1-walking-skeleton`)

**Entradas:**
- Requisitos de origem: NFR1, NFR2, NFR5 e NFR8 de `inception/requirements-analysis/requirements.md`.
- Desenho funcional da U1: os fluxos F4 e F5 de `construction/u1-walking-skeleton/functional-design/functional-spec.md` e as regras BR4.x de `rules.md`.
- Contrato da lista do mês: `listMonthTransactions`, 50 por página, em `inception/contract-design/contract-summary.md`.
- Respostas: Q1 e Q4 de `nfr-requirements-questions.md`, mais as premissas confirmadas no resumo.

| ID | Requisito | Meta e medição | Origem |
|---|---|---|---|
| NFR1.1 | O início (espaço pessoal com a lista do mês) fica utilizável rápido no celular. | O maior conteúdo visível aparece em até 3,0 s, com a rede 4G e o celular simulados pelo Lighthouse, medido em homologação. Vale a mediana de 3 execuções. | NFR1 |
| NFR1.2 | O registro rápido abre rápido. | Do toque em (+) ao campo de valor com foco: até 300 ms no celular simulado, porque a janela já vem com a página. | NFR1, NFR2 |
| NFR1.3 | Registrar um gasto responde rápido. | Duas medidas, ambas em homologação com o banco em São Paulo:<br>• **No servidor:** o caso de uso "registrar lançamento" termina em até 700 ms em 95% das vezes, pela duração nas linhas de registro (NFR13.6).<br>• **Vista do navegador:** do toque em "Registrar" ao aviso "Gasto registrado." leva até 1 s, medido pelo teste ponta a ponta com a rede 4G simulada, na mediana de 5 execuções. | NFR1 (premissa do resumo) |
| NFR1.4 | A lista do mês não cresce sem limite. | Cada leitura traz no máximo 50 lançamentos (BR4.8). A consulta usa índice por organizador e data, e responde em até 300 ms com 1.000 lançamentos no mês. | NFR1, NFR10 |
| NFR2.1 | O caminho mínimo de registro tem três ações: digitar o valor, tocar na categoria e tocar em Registrar. | Teste ponta a ponta que registra com exatamente essas três ações. A medida com pessoas (menos de 10 s) é feita no teste de uso depois da abertura do produto. | NFR2, FR2.2 |

## Orçamento de tempo do registro (NFR1.3)

| Trecho | Orçamento |
|---|---|
| Rede do celular até a Vercel em São Paulo | até 300 ms |
| Caso de uso no servidor: participação, categoria e gravação numa transação | até 400 ms |
| Ida e volta ao Postgres em São Paulo, a partir de funções em `gru1` | até 50 ms por consulta |
| Folga | 250 ms |

Se as funções não puderem ficar em São Paulo (NFR6.2), cada consulta passa a ir e voltar aos Estados Unidos. Nesse caso, NFR1.3 é medido de novo antes de seguir.

## Fora da U1

As medidas do Resumo e da Divisão (NFR1) ficam com a U5 e a U6.
