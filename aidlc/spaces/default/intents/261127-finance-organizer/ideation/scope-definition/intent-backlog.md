# Backlog da Intenção — Organizador Financeiro Pessoal e Compartilhado

**Entradas:** `scope-document.md`, `ideation/intent-capture/intent-statement.md`, `ideation/feasibility/feasibility-assessment.md`, `ideation/feasibility/constraint-register.md` e as respostas Q1–Q7 em `scope-definition-questions.md`.

Priorização por MoSCoW (todo o MVP é Must; o que não entra é Won't desta vez), com a ordem de entrega definida por "valor pessoal primeiro" (Q3) e pelas dependências.

## Itens do MVP

| ID | Item | MoSCoW | Entrega | Depende de | Origem |
|---|---|---|---|---|---|
| IB-01 | Acesso: entrar com conta Google ou com email e senha, incluindo confirmação de email e recuperação de senha | Must | 1 | — | C-06 |
| IB-02 | Registro rápido de despesas e receitas (valor em BRL, categoria, data, descrição opcional) em menos de 10 segundos | Must | 1 | IB-01 | `intent-statement.md` |
| IB-03 | Categorias: lista padrão e categorias personalizadas por organizador | Must | 1 | IB-02 | Q7 |
| IB-04 | Lançamentos recorrentes (ex.: aluguel, assinaturas) | Must | 1 | IB-02 | Q7 |
| IB-05 | Compras parceladas, com cada parcela aparecendo no seu mês | Must | 1 | IB-02 | Q7 |
| IB-06 | Visão por organizador: entradas, saídas, gastos por categoria e por mês | Must | 1 | IB-02 a IB-05 | `intent-statement.md` |
| IB-07 | Organizadores compartilhados: criar, convidar por email, aceitar convite, sair e remover membro | Must | 2 | IB-01 | `intent-statement.md` |
| IB-08 | Permissões entre membros: cada pessoa só vê e altera organizadores de que é membro, com testes que tentam acessar como não membro | Must | 1 e 2 | IB-01 | C-13, `raid-log.md` R-01 |
| IB-09 | Renda do mês por membro, com escolha de mostrar o valor ou só a proporção e aviso do que os outros conseguem deduzir | Must | 3 | IB-07 | Q5, C-11, R-02 |
| IB-10 | Marcar cada despesa como "dividida" ou "individual" | Must | 3 | IB-07 | Q6 |
| IB-11 | Cálculo da cota de cada membro nas despesas divididas, com arredondamento em centavos que fecha o total | Must | 3 | IB-09, IB-10 | C-07 |
| IB-12 | Exportar os dados em CSV | Must | 4 | IB-06 | Q7 |
| IB-13 | LGPD: política de privacidade, canal para pedidos, exclusão da conta e dos dados | Must | 4 | IB-01 | C-08, C-09 |
| IB-14 | Rotina de backup manual semanal enquanto estiver no plano gratuito | Must | 4 | — | C-16, R-03 |

**Nota sobre IB-08:** as permissões começam na entrega 1, já que os dados pessoais de cada pessoa precisam ser isolados, e se completam na entrega 2, com os organizadores compartilhados.

## Won't (desta vez)

| Item | Quando reavaliar | Origem |
|---|---|---|
| Orçamentos e metas por categoria | Depois do primeiro lançamento | `intent-statement.md` |
| Importação de planilhas existentes | Depois do primeiro lançamento | `intent-statement.md` |
| Saldo do mês e acerto entre membros | Depois do primeiro lançamento | C-07 |
| App mobile nativo | Depois do primeiro lançamento | `intent-statement.md` |
| Recomendações financeiras (educativas, baseadas em regras) | Depois do MVP | C-12 |
| Integração com bancos/Open Finance | Depois do MVP | C-19 |
| Cobrança (freemium) e troca para planos pagos | Se o produto der certo | `intent-statement.md`, C-15 |

## Entregas e critério de pronto

| Entrega | Itens | Pronto quando |
|---|---|---|
| 1. Controle pessoal | IB-01 a IB-06, IB-08 (parte pessoal) | Você registra gastos e receitas, recorrentes e parcelados no seu espaço pessoal e vê o resumo do mês |
| 2. Organizadores compartilhados | IB-07, IB-08 | Sua esposa aceita o convite para o organizador "Casa", e nenhum não membro consegue ver os dados dele |
| 3. Divisão por renda | IB-09 a IB-11 | Com a renda do mês informada, o organizador "Casa" mostra a cota de cada um nas despesas divididas |
| 4. Pronto para a rede próxima | IB-12 a IB-14 | Política publicada, exclusão e exportação funcionando, primeiro backup manual feito |

## Riscos de escopo

| Risco | Mitigação |
|---|---|
| Recorrentes e parcelados (IB-04, IB-05) aumentam o esforço e aproximam o MVP do limite de 3 meses | Manter a ordem das entregas; a entrega 1 já é útil sozinha |
| Itens Won't voltarem ao MVP | Reavaliar só depois do lançamento para a rede próxima |

## Assumptions & Open Questions

- [assumption] A estimativa de que o MVP fica perto dos 3 meses com os itens de Q7 é qualitativa; o tamanho real é confirmado no planejamento de entregas.
