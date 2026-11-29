# Visão de Negócio — money-circle

## Propósito

O `money-circle` é o repositório de um organizador financeiro pessoal e compartilhado. O `README.md` da raiz o descreve como "um organizador financeiro simples, que torna o registro de despesas tão fácil quanto uma anotação rápida", com organizadores compartilhados, convites por email e gestão do dinheiro em conjunto. O design system em `design-system/Orçabeto/` dá ao produto o nome de marca **Orçabeto** e o slogan "Seu dinheiro, em ordem. Sozinho ou junto."

## Estado atual do código

Ainda não há código de aplicação. O repositório contém apenas:

- o `README.md` do projeto;
- um manifesto npm mínimo (`package.json` + `package-lock.json`) que instala só o CLI do `shadcn` como dependência de desenvolvimento;
- a configuração do servidor MCP do `shadcn` (`.mcp.json`);
- o design system **Orçabeto** (`design-system/Orçabeto/`) e uma cópia compactada dele (`Orçabeto.zip`).

Explicação dada pela pessoa: o código existente teria sido gerado pelo "graphify" (ferramenta que monta um grafo de conhecimento do projeto para economizar tokens), e `design-system/Orçabeto/` é um design system (identidade visual para shadcn/ui + Tailwind v4: tokens, componentes QuickAdd, BalanceCard, TransactionRow, Button e logos) que o Claude gerou em paralelo a este fluxo. O produto a construir usará Node.js + TypeScript, Supabase e Vercel. A varredura não encontrou nenhuma pasta `graphify-out/` ou outro artefato do graphify na árvore de trabalho, e nenhuma dessas tecnologias de aplicação aparece no código ainda.

O contexto de negócio completo está nos artefatos de Ideação da intenção (`ideation/intent-capture/intent-statement.md` e `ideation/scope-definition/scope-document.md`) e não é repetido aqui.

## Domínio visível no código

O único lugar onde o domínio aparece no repositório é o design system. Os conceitos que ele já nomeia:

| Conceito | Onde aparece | Significado no design system |
|---|---|---|
| Organizador | `README.md` do design system, `BalanceCard`, `QuickAdd` | Espaço de finanças ("Casa", "Viagem", "Reforma") que pode ser pessoal ou compartilhado |
| Membro | `BalanceCard` (avatares, até 3 visíveis e "+N") | Pessoa que participa de um organizador |
| Lançamento | `TransactionRow`, `QuickAdd` | Registro de **saída** (despesa) ou **entrada** (receita) com valor, categoria, data, descrição e autor |
| Autor do lançamento | `TransactionRow` | "Quem registrou", exibido só em organizadores compartilhados |
| Categoria | `QuickAdd`, `TransactionRow` | Classificação do lançamento, com ícone de traço; as 5 mais usadas aparecem primeiro |
| Recorrente | `TransactionRow/preview.html` ("01/11 · recorrente") | Lançamento que se repete (ex.: aluguel) |
| Saldo do mês | `BalanceCard` | Entradas menos saídas do mês, já calculadas pelo consumidor |
| Meta | `BalanceCard` | Barra de progresso dourada opcional (ex.: "Reserva de emergência · 72% da meta") |
| Plano premium | `Button` (variante `gold`, "Orçabeto Plus") | Plano pago previsto (freemium) |

## Funcionalidades-chave sugeridas pelo design system

1. **Registro em dois toques** (`QuickAdd`): digitar o valor e escolher a categoria; data padrão hoje, organizador padrão o último usado; toast "Gasto registrado." com "Desfazer".
2. **Resumo do organizador** (`BalanceCard`): nome, membros, saldo do mês, entradas e saídas, meta opcional.
3. **Lista de lançamentos** (`TransactionRow`): ícone, descrição, quando e quem registrou, valor com sinal explícito; toque abre edição.
4. **Convidar alguém** (rótulo de `Button`): convite de membros para um organizador.

## Regras de comunicação do produto

- Português do Brasil, segunda pessoa ("você"), frases curtas e calmas.
- Valores sempre em BRL no formato `R$ 1.234,56`, com `Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })`.
- Despesa não é alarme: saídas usam a tinta normal com o sinal −; vermelho fica para erro e exclusão.
