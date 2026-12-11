# Decisões de Stack — U5 Resumo do mês e exportação (`u5-monthly-overview`)

**Entradas:** `functional-spec.md` e `rules.md` da U5, NFR8 e NFR11 de `requirements`, `contract-summary` e `technology-stack`. A stack em uso é a que a U1 instalou.

## Decisões

| Assunto | Decisão | Motivo | Alternativa descartada |
|---|---|---|---|
| Gráficos | Barras feitas com componentes próprios e tokens do Orçabeto (`chart-1` a `chart-5`, `income`), em HTML e CSS, com a tabela equivalente | Poucos tipos de gráfico, acessíveis por construção e sem dependência nova | Biblioteca de gráficos (Recharts), mais peso no celular e mais trabalho de acessibilidade |
| CSV | Montado no servidor por função própria, com a regra de BR19.10 e BR19.11 | Formato simples e controlado; a proteção contra fórmula precisa ficar explícita | Biblioteca de CSV, que não resolve o formato pt-BR nem a proteção sozinha |
| Download | Rota do servidor que responde o arquivo com `Content-Disposition: attachment`, chamada a partir do Perfil | O arquivo não fica guardado em lugar nenhum | Gerar no navegador, que exigiria mandar todos os lançamentos ao cliente antes |
| Testes | Vitest e Playwright com axe | Já fazem parte do `npm run verify` | — |

Nenhuma dependência nova.

## Qualidade e acessibilidade

| ID | Requisito | Critério de passa ou falha | Origem |
|---|---|---|---|
| NFR8.5 | O Resumo (T7), o BalanceCard e a navegação de meses atendem WCAG 2.1 AA: cada barra por categoria é lida com nome, valor e percentual; o gráfico dos 6 meses tem a tabela equivalente; entradas e saídas se distinguem por padrão e por sinal, não só pela cor; as setas têm nome acessível e ">" anuncia que está desabilitada no mês atual. | O axe no Playwright não acha violação AA; um teste navega os meses e abre "Ver tabela" só com o teclado. | NFR8, BR19.6, BR19.13, AC3.2.3 |
