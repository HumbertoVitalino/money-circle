# Declaração de Intenção — Organizador Financeiro Pessoal e Compartilhado

## Problema

Controlar gastos em planilhas é trabalhoso: registrar uma despesa exige passos demais, o que faz o controle ser abandonado. O objetivo é substituir as planilhas por algo em que registrar um gasto seja muito simples e rápido. [desc]

O problema também é coletivo: quem organiza dinheiro junto com outras pessoas (casa, viagem) precisa de um lugar comum para registrar e acompanhar entradas e saídas. [desc]

Um caso concreto e prioritário: um casal que vai morar junto precisa de uma estratégia para dividir as despesas da casa de acordo com quanto cada um ganha. [Q10]

A motivação é um problema próprio do idealizador, que já sofre com as planilhas. [Q4]

## Cliente-alvo

- **Primeiros usuários:** a rede próxima do idealizador (amigos, família e conhecidos convidados por ele), cerca de 100 pessoas no lançamento. [Q1] [desc]
- **Quem se beneficia:** pessoas no Brasil que querem controlar despesas e receitas pessoais e também organizar dinheiro junto com outras pessoas em "organizadores" (ex.: "Casa", "Viagem"), convidando membros por email. [desc]
- **Caso de uso de referência:** o idealizador e a esposa, que dividirão as despesas da casa proporcionalmente à renda de cada um. [Q10]
- **Expectativa de acesso:** entrar no produto precisa ser fácil, com a ideia de usar a conta Google/Gmail. [Q2]

## Métricas de sucesso

| Métrica | Como medir | Meta | Fonte |
|---------|-----------|------|-------|
| Rapidez de registro | Tempo entre abrir o produto e salvar um gasto | Menos de 10 segundos | [Q2] |
| Retenção semanal | Parte dos usuários que continua registrando gastos toda semana depois de 30 dias de uso | Ver premissa A1 | [Q2] |
| Uso compartilhado | Parte dos organizadores com 2 ou mais membros ativos | Ver premissa A2 | [Q2] |

## Gatilho da iniciativa

- Problema próprio com o controle de gastos em planilhas. [Q4]
- Mudança próxima para morar junto com a esposa, que exige combinar como dividir as despesas da casa. [Q10]

## Initial Scope Signal

- **Escopo do fluxo de trabalho (workflow-selected):** `mvp`. [scope]
- **Dentro da primeira versão (núcleo):** registro rápido de despesas e receitas (valor, categoria, data, descrição opcional); organizadores com convite por email; visão por organizador de quanto entrou, quanto saiu, gastos por categoria e por mês. [desc]
- **Também no núcleo:** divisão das despesas entre os membros de um organizador proporcionalmente à renda de cada um. [Q10]
- **Restrições de lançamento:** pronto para cerca de 100 usuários reais e para crescer sem reescrever; LGPD, segurança de acesso entre membros de um organizador, moeda em BRL e interface em português. [desc]
- **Fora da primeira versão, por decisão:** app mobile nativo; a primeira versão é web. [Q3]
- **Para depois do primeiro lançamento (não descartados):** orçamentos e metas por categoria; importação de planilhas existentes. [Q9] [Q10]
- **Fora do MVP, já definido na descrição:** recomendações financeiras (quando entrarem, serão conteúdo educativo baseado em regras, não recomendação personalizada de investimento, regulada pela CVM) e integração com bancos/Open Finance. [desc]
- **Sustentação:** gratuito no lançamento, com plano pago (freemium) previsto se der certo. [Q5]

## Assumptions & Open Questions

- [assumption] A1 — Meta de retenção semanal: pelo menos 40% dos usuários que se cadastraram continuam registrando ao menos um gasto por semana depois de 30 dias. O número não foi informado; é uma proposta inicial para tornar a métrica mensurável.
- [assumption] A2 — Meta de uso compartilhado: pelo menos 30% dos organizadores têm 2 ou mais membros ativos no primeiro mês após o lançamento. O número não foi informado; é uma proposta inicial para tornar a métrica mensurável.
