# Registro RAID — Organizador Financeiro Pessoal e Compartilhado

**Entradas:** `ideation/intent-capture/intent-statement.md`, `feasibility-assessment.md`, `constraint-register.md` e as respostas Q1–Q8 em `feasibility-questions.md`.

## Riscos

| ID | Risco | Probabilidade | Impacto | Mitigação | Dono |
|---|---|---|---|---|---|
| R-01 | Uma regra de acesso errada deixa alguém ver ou alterar dados de um organizador do qual não é membro | Média | Alto | Regras de acesso no banco para toda tabela com dados de organizador; testes automatizados que tentam ler e escrever como não membro; revisar cada regra nova | Você |
| R-02 | Com 2 membros, mostrar só a proporção (ex.: 60% / 40%) permite que um deduza a renda do outro a partir da própria renda | Alta (sempre que houver 2 membros) | Médio | Avisar na tela, antes de informar a renda, o que os outros membros conseguem ver ou deduzir; deixar claro que a escolha de Q6 controla o valor, não a proporção | Você |
| R-03 | Perda de dados (falha, exclusão acidental, migração errada) sem backup automático no plano gratuito | Baixa | Alto | Rotina de backup manual semanal com lembrete; guardar a cópia fora do fornecedor; rever a decisão quando houver usuários além de você e sua esposa | Você |
| R-04 | Convites e confirmações de email não chegam ou atrasam por limite de envio do plano gratuito | Média | Médio | Usar um provedor de email com plano gratuito adequado para convites e confirmações | Você |
| R-05 | Escopo cresce (orçamentos, importação, saldo e acerto) e estoura o prazo de 1 a 3 meses | Média | Médio | Manter o núcleo definido em `intent-statement.md` e Q1; itens adiados só entram após o lançamento | Você |
| R-06 | Incidente de dados ou pedido de titular sem processo definido, com você respondendo como pessoa física | Baixa | Alto | Política de privacidade publicada antes de abrir para a rede próxima; canal de contato; exportação e exclusão de conta disponíveis no produto | Você |
| R-07 | Sem revisão humana de código por ser projeto solo, falhas de segurança passam despercebidas | Média | Médio | Testes automatizados das regras de acesso e revisão automatizada antes de cada entrega | Você |

## Premissas

| ID | Premissa | Como validar |
|---|---|---|
| A-01 | Os limites dos planos gratuitos (sem backup automático, pausa por inatividade, envio de email limitado, uso não comercial na hospedagem web) são os citados em `constraint-register.md` | Conferir a documentação oficial antes da Construção |
| A-02 | O volume de ~100 usuários cabe nos limites de armazenamento e tráfego dos planos gratuitos | Medir uso do banco no primeiro mês |
| A-03 | A camada de servidor pode rodar na região de São Paulo no plano gratuito de hospedagem web | Conferir a configuração de região do fornecedor |
| A-04 | As metas de retenção (≥ 40%) e uso compartilhado (≥ 30%) aceitas em `intent-statement.md` continuam valendo como referência | Revisar após o primeiro mês de uso |

## Problemas (Issues)

| ID | Problema | Próximo passo |
|---|---|---|
| I-01 | Ainda não há métrica de sucesso para a divisão proporcional à renda, apontada na revisão da etapa anterior | Definir na Definição de Escopo |
| I-02 | Ainda não está definido o que conta como "membro ativo" e qual a base de cálculo das metas de retenção e uso compartilhado | Definir na Definição de Escopo ou nos Requisitos |

## Dependências

| ID | Dependência | Tipo | Observação |
|---|---|---|---|
| D-01 | Supabase (banco, autenticação, regras de acesso), região São Paulo | Fornecedor externo | Plano gratuito (C-15) |
| D-02 | Vercel (hospedagem web e camada de servidor) | Fornecedor externo | Plano gratuito; uso não comercial |
| D-03 | Login com Google (cadastro do aplicativo junto ao Google) | Fornecedor externo | Necessário para a opção de login de Q3 |
| D-04 | Provedor de envio de email | Fornecedor externo | Para convites e confirmações (R-04) |
| D-05 | Política de privacidade e termos de uso | Documento a produzir | Necessário antes de abrir para a rede próxima (R-06) |

## Assumptions & Open Questions

- [assumption] As premissas A-01 a A-04 acima continuam premissas até serem validadas como indicado.
