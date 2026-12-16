# Avaliação de Viabilidade — Organizador Financeiro Pessoal e Compartilhado

**Entradas:** `ideation/intent-capture/intent-statement.md` (declaração de intenção aprovada) e `ideation/feasibility/feasibility-questions.md` (respostas Q1–Q8 confirmadas). A pesquisa de mercado não fez parte deste plano.

## Veredito

**Viável, com riscos moderados e gerenciáveis.** O núcleo do MVP descrito em `intent-statement.md` (registro rápido, organizadores com convite, visão por organizador e divisão proporcional à renda limitada ao cálculo da cota) cabe em 1 a 3 meses para um desenvolvedor solo que já domina a stack (Q2, Q4). Os maiores riscos não são técnicos de construção. São: (1) o isolamento de dados entre organizadores depender de regras de acesso escritas corretamente; (2) a privacidade da renda na divisão proporcional; (3) operar dados financeiros reais apenas em planos gratuitos, sem backups automáticos (Q5, Q8).

## Viabilidade por capacidade

| Capacidade (de `intent-statement.md`) | Viabilidade | Risco | Por quê |
|---|---|---|---|
| Registro rápido de despesas e receitas (meta: menos de 10 s) | Alta | Baixo | É um formulário curto com poucos campos; a meta depende mais do desenho da tela do que da tecnologia. |
| Organizadores e convite de membros por email | Alta | Médio | Convite exige envio de email confiável; o envio de email embutido nos planos gratuitos tem limites baixos por hora (ver R-04 no `raid-log.md`). |
| Isolamento dos dados de cada organizador | Alta | Médio | O isolamento por regras no banco (Row Level Security) é adequado, mas um erro em uma única regra expõe dados financeiros de terceiros. Exige testes específicos das regras de acesso. |
| Visão por organizador (entradas, saídas, por categoria e por mês) | Alta | Baixo | Somas e agrupamentos simples sobre poucos milhares de registros por organizador. |
| Divisão proporcional à renda (só cálculo da cota, Q1) | Alta | Médio | O cálculo é simples, mas exige regra de arredondamento em centavos (as partes precisam somar o total) e cuidado com a privacidade da renda (Q6). Com 2 membros, mostrar só a proporção permite deduzir a renda do outro (ver R-02). |
| Login com Google ou email e senha (Q3) | Alta | Baixo | Os dois métodos são suportados nativamente pelo serviço de autenticação já escolhido. Email e senha exige fluxo de confirmação e de recuperação de senha. |
| Pronto para ~100 usuários e para crescer sem reescrever | Alta | Baixo | Postgres gerenciado suporta esse volume com folga; crescer exige trocar de plano, não reescrever. |

## Restrições que mais pesam

- **Só planos gratuitos (Q5).** Viável para o MVP, com três limites a acompanhar (detalhes no `constraint-register.md`): sem backups automáticos no banco gratuito, pausa do projeto após uma semana sem uso e proibição de uso comercial no plano gratuito de hospedagem web. O último deixa de ser compatível quando o freemium (`intent-statement.md`, Sustentação) começar a cobrar.
- **Dados hospedados no Brasil (Q7).** Viável: o banco oferece região em São Paulo. É preciso confirmar que a camada de servidor também pode rodar no Brasil no plano gratuito, para os dados não trafegarem por outra região a cada requisição (premissa A-03 no `raid-log.md`).
- **LGPD com controlador pessoa física (`intent-statement.md`, Q8 da etapa anterior).** Viável, mas exige política de privacidade, base legal para tratar a renda, canal para pedidos de acesso, correção e exclusão, e a capacidade de exportar e apagar os dados de uma pessoa.
- **Prazo de 1 a 3 meses (Q4).** Folgado para o núcleo com a divisão limitada à cota (Q1). Fica apertado se itens adiados (orçamentos, importação de planilhas, saldo e acerto) voltarem para o MVP.

## Riscos principais (resumo)

| ID | Risco | Severidade |
|---|---|---|
| R-01 | Regra de acesso errada expõe dados de um organizador a quem não é membro | Alta |
| R-02 | Mostrar só a proporção (ex.: 60% / 40%) permite que um membro deduza a renda do outro | Média |
| R-03 | Perda de dados por falta de backup automático no plano gratuito | Alta |
| R-04 | Convites por email não chegam por limite de envio do plano gratuito | Média |

A lista completa, com mitigação, está em `raid-log.md`.

## Alternativas consideradas para os pontos críticos

- **Backups (Q8).** Escolhido: backup manual periódico no plano gratuito. Alternativa rejeitada por agora: plano pago do banco (~US$ 25/mês) com backup diário automático. Gatilho para rever: qualquer usuário além de você e sua esposa começar a depender do histórico, ou o primeiro backup manual ser esquecido.
- **Isolamento entre organizadores.** Escolhido pela descrição: regras de acesso no próprio banco. Alternativa: checagens só na camada de aplicação. Rejeitada porque um único endpoint esquecido vazaria dados; as regras no banco protegem também consultas futuras.

## Assumptions & Open Questions

- [assumption] Os limites dos planos gratuitos citados (sem backup automático diário, pausa após uma semana sem uso, envio de email limitado, uso não comercial na hospedagem web) refletem a documentação atual dos fornecedores e precisam ser conferidos antes da Construção.
- [assumption] A camada de servidor pode ser configurada para rodar na região de São Paulo no plano gratuito de hospedagem web.
