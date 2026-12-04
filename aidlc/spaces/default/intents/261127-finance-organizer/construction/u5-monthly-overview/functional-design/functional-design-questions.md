# Perguntas do Desenho Funcional — U5 Resumo do mês e exportação (`u5-monthly-overview`)

**Entradas:** a U5 em `unit-of-work.md`, as histórias US3.1–US3.3, US6.1 e a parte da U5 em US4.4, os requisitos FR6.7, FR7.1–FR7.6 e FR9.1, o MonthlyOverview em `components.md`, `LedgerPortV1` em `contract-summary.md`, a tela T7 de `refined-mockups/mockups.md` e o que a U4 já construiu (totais, 6 meses e leitura para exportação, com o mês atual garantido antes).

## Q1. [Produto] Quantas categorias o Resumo mostra no gráfico de gastos

A tela T7 usa cinco cores de gráfico (`chart-1` a `chart-5`), mas nem os requisitos nem a tela dizem quantas categorias aparecem quando o mês tem muitas. "Outras" já existe como categoria padrão de despesa.

A. Todas as categorias com gasto, uma barra cada, as cores se repetindo depois da quinta
B. As 4 maiores e uma barra "Outras" que soma as demais (inclusive a própria categoria "Outras")
C. As 5 maiores e o restante numa linha "Demais categorias", separada da categoria "Outras"
X. Other (please specify)

[Answer]: A

## Q2. [Produto] Precisão dos percentuais por categoria

FR7.2 pede que os percentuais somem 100% e que a diferença de arredondamento vá para "Outras". Falta decidir a precisão e o que acontece quando o mês não tem gasto em "Outras".

A. Percentuais inteiros (37%); a sobra do arredondamento vai para a barra "Outras", que aparece mesmo com R$ 0,00 quando precisa receber a sobra
B. Percentuais inteiros; a sobra vai para "Outras" quando ela aparece, senão para a maior categoria
C. Uma casa decimal (37,4%), com a mesma regra da opção B
X. Other (please specify)

[Answer]: A

## Q3. [Produto] Lançamentos com data futura na exportação

A exportação garante os recorrentes só até o mês atual (decisão Q2 da U4). As parcelas, porém, já estão todas gravadas, inclusive as dos meses seguintes, e uma data também pode ser digitada até 12 meses à frente.

A. Exportar tudo o que está gravado, inclusive parcelas e lançamentos de meses futuros
B. Exportar só até o fim do mês atual; o que tem data futura fica de fora
X. Other (please specify)

[Answer]: A

## Q4. [Desenvolvedor] Formato do arquivo CSV

O arquivo vai ser aberto sobretudo no Excel ou no Google Planilhas em português. O Excel em pt-BR espera ponto e vírgula entre colunas e vírgula nos decimais.

A. Ponto e vírgula entre colunas, valor como `1234,56` (com sinal − nas saídas), data `dd/mm/aaaa` e UTF-8 com BOM, para abrir certo no Excel em português
B. Vírgula entre colunas, valor como `1234.56`, data `aaaa-mm-dd` e UTF-8 sem BOM, o formato mais portável
C. Como a opção A, mas o valor sempre positivo, com o tipo (Entrada ou Saída) numa coluna própria
X. Other (please specify)

[Answer]: A
