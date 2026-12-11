# Registro de Restrições — Organizador Financeiro Pessoal e Compartilhado

**Entradas:** `ideation/intent-capture/intent-statement.md` e as respostas Q1–Q8 em `ideation/feasibility/feasibility-questions.md`.

## Técnicas

| ID | Restrição | Origem | Impacto |
|---|---|---|---|
| C-01 | Aplicação em Node.js com TypeScript | Descrição inicial (`intent-statement.md`) | Define linguagem e ecossistema de todo o código |
| C-02 | Supabase: Postgres, autenticação e Row Level Security para isolar os dados de cada organizador | Descrição inicial | O isolamento entre organizadores é responsabilidade das regras do banco |
| C-03 | Hospedagem web na Vercel | Descrição inicial | Camada de servidor roda em funções gerenciadas |
| C-04 | Primeira versão só web, funcionando bem no celular; sem app nativo | `intent-statement.md` (Initial Scope Signal) | Interface responsiva é obrigatória |
| C-05 | Pronto para ~100 usuários reais e para crescer sem reescrever | Descrição inicial | Modelo de dados e regras de acesso precisam ser definitivos desde o início |
| C-06 | Login com conta Google ou com email e senha | Q3 | Exige fluxo de confirmação de email e recuperação de senha |
| C-07 | Divisão proporcional limitada ao cálculo da cota de cada membro; saldo e acerto ficam fora do MVP | Q1 | Limita o tamanho do recurso de divisão |

## Regulatórias e de privacidade

| ID | Restrição | Origem | Impacto |
|---|---|---|---|
| C-08 | LGPD: dados financeiros de pessoas no Brasil | Descrição inicial | Política de privacidade, base legal, atendimento a pedidos de acesso, correção, exportação e exclusão |
| C-09 | Controlador dos dados é você, como pessoa física | `intent-statement.md` (stakeholders) | Você responde pessoalmente pelos pedidos e por incidentes |
| C-10 | Dados hospedados no Brasil (região de São Paulo) | Q7 | Escolha de região do banco e, se possível, da camada de servidor |
| C-11 | Cada membro escolhe se mostra o valor da renda ou só a proporção | Q6 | A renda é visível apenas ao próprio membro por padrão; ver R-02 no `raid-log.md` |
| C-12 | Recomendações financeiras futuras serão conteúdo educativo baseado em regras, não recomendação personalizada de investimento (regulada pela CVM) | Descrição inicial | Fora do MVP; impede evoluir para aconselhamento personalizado sem enquadramento regulatório |
| C-13 | Segurança de acesso entre membros de um organizador | Descrição inicial | Cada leitura e escrita verifica se a pessoa é membro daquele organizador |

## Organizacionais, financeiras e de prazo

| ID | Restrição | Origem | Impacto |
|---|---|---|---|
| C-14 | Projeto solo: você decide e desenvolve, com experiência na stack | `intent-statement.md`, Q2 | Sem revisão por pares humana; testes automatizados ganham peso |
| C-15 | Só planos gratuitos até validar o produto | Q5 | Limites de backup, pausa por inatividade, envio de email e uso comercial (abaixo) |
| C-16 | Backup manual periódico (ex.: semanal) enquanto estiver no gratuito | Q8 | Rotina operacional sua; perda possível de até uma semana de dados |
| C-17 | MVP usável entre 1 e 3 meses | Q4 | Escopo precisa ficar no núcleo definido |
| C-18 | Moeda BRL e interface em português | Descrição inicial | Formatação de valores em reais e textos em português |
| C-19 | Sem integração com bancos/Open Finance no MVP | Descrição inicial | Todo lançamento é manual |

## Limites conhecidos dos planos gratuitos (a confirmar)

| Limite | Efeito no MVP |
|---|---|
| Banco gratuito sem backup automático diário | Coberto pela rotina manual (C-16) |
| Projeto gratuito do banco pausa após cerca de uma semana sem uso | Improvável com uso diário; afeta ambientes de teste parados |
| Envio de email embutido com limite baixo por hora | Convites e confirmações podem atrasar; um provedor de email com plano gratuito resolve |
| Plano gratuito de hospedagem web restrito a uso não comercial | Compatível com o MVP gratuito; precisa mudar antes de cobrar no freemium |

## Assumptions & Open Questions

- [assumption] Os limites da tabela "Limites conhecidos dos planos gratuitos" refletem a documentação atual dos fornecedores e precisam ser conferidos antes da Construção.
