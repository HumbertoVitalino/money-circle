# Componentes Lógicos — U5 Resumo do mês e exportação (`u5-monthly-overview`)

**Entradas:** os requisitos não funcionais da U5 (`performance-requirements.md`, `security-requirements.md`, `scalability-requirements.md`, `reliability-requirements.md`, `observability-requirements.md`, `tech-stack-decisions.md`), `functional-spec.md` e `contract-summary`.

| Componente | O que a U5 acrescenta | Requisitos |
|---|---|---|
| MonthlyOverview, domínio (`src/monthly-overview/domain/`) | Percentuais inteiros com a sobra (BR19.4), janela de 6 meses, formatação do CSV e proteção contra fórmula | NFR5.3, NFR3.25 |
| MonthlyOverview, aplicação | Resumo do mês, saldos do seletor (`MonthlyOverviewPortV1`), exportação | NFR1.17–NFR1.20, NFR3.23, NFR3.24 |
| Ledger, contrato e porta | Duas operações novas, que acrescentam (permitidas pelas regras de mudança do contrato): `getTransactionMonthRange(organizerIds)` devolve o primeiro e o último mês com lançamento, ou nada; `getMonthTotalsByOrganizer(organizerIds, month)` devolve os totais de cada organizador numa consulta agrupada. As duas conferem membro ativo de cada id | NFR1.19, NFR1.20, NFR10.12, NFR10.13 |
| Plataforma | Prefixo `overview` no registrador | NFR13.12 |
| Telas | BalanceCard no início e no Resumo, aba Resumo (T7) com barras por categoria e dos 6 meses, "Ver tabela", MonthNav compartilhada com a lista, slot de saldo no seletor, item "Exportar meus dados (CSV)" no Perfil | NFR8.5, NFR9.22, NFR9.23 |
| Servidor | Rota `POST /perfil/exportar` e o carregamento do Resumo | NFR14.6, NFR9.24 |

**Dono das operações novas do Ledger:** o Ledger continua dono do contrato. A U5 acrescenta as duas operações porque é quem precisa delas e a U4 já terminou. A mudança entra no mesmo pull request, com testes de não membro, como manda "Mudança que acrescenta" no `contract-summary`.

**Falhas e alcance:**
- Uma falha no Resumo afeta só aquela tela.
- Uma falha nos saldos não afeta o seletor.
- Uma falha na exportação não entrega arquivo.

**Infraestrutura nova:** nenhuma.

**Acessibilidade (NFR8.5):**
- Cada barra por categoria tem o texto "Moradia, R$ 2.000,00, 53%" visível e lido.
- "Ver tabela" é um botão de expandir com `aria-expanded`.
- ">" desabilitada usa `aria-disabled` e diz "Próximo mês, indisponível".
