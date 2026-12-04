# Avaliação: Histórias de Usuário

**Entradas:** `inception/requirements-analysis/requirements.md`, `inception/practices-discovery/team-practices.md`, `codekb/money-circle/business-overview.md` e `codekb/money-circle/component-inventory.md` (componentes QuickAdd, BalanceCard e TransactionRow do design system, ainda sem código de aplicação).

## Decisão

**Executar.**

## Justificativa

- O produto é voltado ao usuário de ponta a ponta. Cada requisito funcional (FR1–FR10) é uma interação com uma tela.
- Há mais de uma persona com objetivos diferentes: a pessoa que controla sozinha, o casal que divide pela renda e o grupo temporário.
- A lógica de negócio tem pontos delicados que se beneficiam de critérios Dado/Quando/Então por história: mês da fatura, arredondamento das parcelas e das cotas, privacidade da renda e permissões entre membros.
- A fatia fina de ponta a ponta (`team-practices.md`, Walking Skeleton) precisa de histórias pequenas para ser montada: entrar com email, registrar um gasto e vê-lo na lista.

## Fatores considerados

- **Tipo de projeto:** produto novo. O repositório só tem o design system.
- **Escopo voltado ao usuário:** total (web, celular primeiro).
- **Complexidade:** padrão, com riscos concentrados no isolamento de dados e na divisão por renda.

## Onde as histórias agregam mais valor

- Registro rápido (meta de menos de 10 segundos) e seus estados de erro.
- Compras parceladas pelo fechamento do cartão e lançamentos recorrentes.
- Convite, papéis de dono e membro, e saída de membro.
- Divisão proporcional à renda, com a escolha de visibilidade.
- Direitos da LGPD: exportar e excluir.
