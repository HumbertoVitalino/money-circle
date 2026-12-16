# Componentes Lógicos — U4 Registro completo (`u4-ledger`)

**Entradas:** os requisitos não funcionais da U4 (`performance-requirements.md`, `security-requirements.md`, `scalability-requirements.md`, `reliability-requirements.md`, `observability-requirements.md`, `tech-stack-decisions.md`), `functional-spec.md` e `contract-summary`.

| Componente | O que a U4 acrescenta | Requisitos |
|---|---|---|
| SharedKernel | Dia efetivo no mês, mês da parcela, intervalo de meses e divisão exata em centavos | NFR5.2 |
| Ledger, domínio | Regras de registro, desfazer, edição, séries e parcelados | NFR9.16, NFR9.18 |
| Ledger, aplicação | Casos de uso e as portas `ensureMonth`, totais, 6 meses, exportação e despesas divididas; reações a `OrganizerDeleted` e `AccountDeleted` | NFR1.12–NFR1.16 |
| Ledger, infraestrutura | Repositórios e chamadas às funções restritas | NFR3.20, NFR3.21 |
| Account | Cartões: entidade, repositório, `listMyCards` e `getCardClosingDay`; limpeza na exclusão da conta | NFR3.18, NFR3.22 |
| Telas | QuickAdd completo (Entrada, data e organizador, Mais opções, prévia, cartão por cima, Desfazer, Salvando), edição (T6), cartões (T9), recorrentes (T11), marcas na lista, itens do Perfil | NFR8.4, NFR2.4 |
| Banco | Uma migração gerada (colunas, tabelas, índices) e uma escrita à mão (políticas, privilégios por coluna, funções restritas) | NFR3.17, NFR10.9 |

**Falhas e alcance:**
- Uma falha em garantir o mês desfaz só a leitura daquela tela.
- Uma falha numa limpeza desfaz a exclusão do organizador ou da conta inteira.

**Infraestrutura nova:** nenhuma.

**Acessibilidade (NFR8.4):**
- A prévia das parcelas é anunciada como região viva.
- O contador da descrição é anunciado.
- Os diálogos devolvem o foco ao fechar.
